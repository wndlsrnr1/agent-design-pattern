/**
 * 이 파일을 읽는 법: 20장 Prioritization OpenAI 예제를 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델 품질이 아니라 Codex OAuth runtime config, ProjectTaskManager state, priority/worker policy,
 * tool wiring, fake runner seam, empty final output 방어를 확인합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ProjectTaskManager,
  buildPrioritizationGuidance,
  buildProjectManagerAgentSystem,
  buildProjectManagerPrompt,
  runOpenAiProjectTaskPrioritization,
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
} from "./openai-project-task_priority.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("ProjectTaskManager creates, prioritizes, assigns, and lists tasks", (): void => {
  const manager = new ProjectTaskManager();
  const created = manager.createTask("Implement login system");

  assert.equal(created.task.id, "TASK-001");
  assert.equal(manager.assignPriority(created.task.id, "P0").task?.priority, "P0");
  assert.equal(
    manager.assignWorker(created.task.id, "Worker B").task?.assignedTo,
    "Worker B",
  );
  assert.match(manager.formatTaskList(), /Priority: P0/);
  assert.match(manager.formatTaskList(), /Assigned To: Worker B/);
});

test("ProjectTaskManager reports missing task updates without mutating state", (): void => {
  const manager = new ProjectTaskManager();
  const result = manager.assignPriority("TASK-404", "P1");

  assert.equal(result.task, undefined);
  assert.equal(result.message, "Task TASK-404 not found.");
  assert.deepEqual(manager.snapshot().tasks, []);
});

test("buildPrioritizationGuidance maps urgent work to P0 and mentioned worker", (): void => {
  const guidance = buildPrioritizationGuidance(
    "Create a task for an urgent outage and assign it to Worker B.",
  );

  assert.equal(guidance.inferredPriority, "P0");
  assert.equal(guidance.mentionedWorker, "Worker B");
  assert.equal(guidance.defaultWorker, "Worker A");
});

test("buildPrioritizationGuidance uses default P1 and Worker A when details are missing", (): void => {
  const guidance = buildPrioritizationGuidance(
    "Manage a new task: Review marketing website content.",
  );

  assert.equal(guidance.inferredPriority, "P1");
  assert.equal(guidance.mentionedWorker, undefined);
  assert.equal(guidance.defaultWorker, "Worker A");
});

test("buildProjectManagerAgentSystem exposes the expected OpenAI tool names", (): void => {
  const system = buildProjectManagerAgentSystem(TEST_CONFIG);

  assert.equal(system.agent.name, "ProjectTaskPrioritizationAgent");
  assert.deepEqual(system.toolNames, [
    "create_project_task",
    "assign_task_priority",
    "assign_task_worker",
    "list_project_tasks",
  ]);
});

test("buildProjectManagerPrompt includes default priority and worker policy", (): void => {
  const request = "Manage a new task: Review marketing website content.";
  const prompt = buildProjectManagerPrompt(
    request,
    buildPrioritizationGuidance(request),
  );

  assert.match(prompt, /Assign priority P1/);
  assert.match(prompt, /Assign worker Worker A/);
  assert.match(prompt, /missing priority maps to P1/);
});

test("runOpenAiProjectTaskPrioritization returns final output and task snapshot through fake runner", async (): Promise<void> => {
  const manager = new ProjectTaskManager();
  const runner: AgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "ProjectTaskPrioritizationAgent");
      assert.match(input, /Assign priority P0/);
      const created = manager.createTask("Implement a new login system");
      manager.assignPriority(created.task.id, "P0");
      manager.assignWorker(created.task.id, "Worker B");
      return {
        finalOutput:
          "TASK-001 is P0 because the request is urgent and assigned to Worker B.",
      };
    },
  };

  const result = await runOpenAiProjectTaskPrioritization({
    runtimeConfig: TEST_CONFIG,
    runner,
    taskManager: manager,
    request:
      "Create a task to implement a new login system. It's urgent and should be assigned to Worker B.",
  });

  assert.equal(result.guidance.inferredPriority, "P0");
  assert.equal(result.taskSnapshot.tasks[0]?.id, "TASK-001");
  assert.equal(result.taskSnapshot.tasks[0]?.priority, "P0");
  assert.equal(result.taskSnapshot.tasks[0]?.assignedTo, "Worker B");
  assert.match(result.finalMessage, /TASK-001/);
});

test("runOpenAiProjectTaskPrioritization rejects empty model output", async (): Promise<void> => {
  const runner: AgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "   " }),
  };

  await assert.rejects(
    () =>
      runOpenAiProjectTaskPrioritization({
        runtimeConfig: TEST_CONFIG,
        runner,
        request: "Manage a new task.",
      }),
    /ProjectTaskPrioritizationAgent returned empty output\./,
  );
});
