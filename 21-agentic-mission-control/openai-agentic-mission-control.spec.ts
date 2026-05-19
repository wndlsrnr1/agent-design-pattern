/**
 * 21장 capstone Mission Control 예제를 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델 품질이 아니라 goal contract, task planning, priority/risk policy,
 * human review signal, dependency-aware next action, fake runner seam, empty output 방어를 확인합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  MissionGoalContractFactory,
  MissionProgressAssessor,
  MissionTaskPlanner,
  formatMissionControlReport,
  runOpenAiAgenticMissionControl,
} from "./openai-agentic-mission-control.ts";
import type {
  AgentRunner,
  CodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("MissionGoalContractFactory normalizes a user objective into a measurable contract", (): void => {
  const factory = new MissionGoalContractFactory();
  const contract = factory.create(
    "  Build an urgent secure login rollout blocked on approval  ",
  );

  assert.equal(
    contract.objective,
    "Build an urgent secure login rollout blocked on approval",
  );
  assert.match(contract.successCriteria.join("\n"), /observable mission report/);
  assert.match(contract.monitoringSignals.join("\n"), /urgent_request/);
  assert.match(contract.monitoringSignals.join("\n"), /security_sensitive/);
  assert.match(contract.constraints.join("\n"), /human review/i);
});

test("MissionGoalContractFactory rejects an empty objective", (): void => {
  const factory = new MissionGoalContractFactory();

  assert.throws(
    () => factory.create("   "),
    /Mission objective is required\./,
  );
});

test("MissionTaskPlanner maps urgent security and blocker signals into priority and reviewable tasks", (): void => {
  const contract = new MissionGoalContractFactory().create(
    "Build an urgent secure login rollout blocked on approval",
  );
  const tasks = new MissionTaskPlanner().plan(contract);

  assert.equal(tasks[0]?.id, "TASK-001");
  assert.equal(tasks[0]?.priority, "P0");
  assert.equal(tasks[1]?.dependencies.includes("TASK-001"), true);
  assert.equal(tasks[1]?.riskLevel, "high");
  assert.equal(tasks[1]?.status, "blocked");
  assert.equal(tasks[2]?.assignedRole, "Reviewer");
});

test("MissionProgressAssessor creates human review requests and dependency-aware next actions", (): void => {
  const contract = new MissionGoalContractFactory().create(
    "Build an urgent secure login rollout blocked on approval",
  );
  const tasks = new MissionTaskPlanner().plan(contract);
  const assessment = new MissionProgressAssessor().assess(tasks);

  assert.equal(assessment.status, "needs_human_review");
  assert.deepEqual(assessment.blockedTaskIds, ["TASK-002"]);
  assert.equal(assessment.humanReviewRequests[0]?.taskId, "TASK-002");
  assert.match(assessment.humanReviewRequests[0]?.reason ?? "", /blocked/);
  assert.match(assessment.nextActions[0] ?? "", /TASK-001/);
  assert.match(assessment.nextActions.join("\n"), /TASK-002/);
});

test("runOpenAiAgenticMissionControl returns a mission report through an injected runner", async (): Promise<void> => {
  const runnerInputs: Array<string> = [];
  const runner: AgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "AgenticMissionControlAgent");
      assert.match(input, /MissionGoalContract/);
      assert.match(input, /TASK-002/);
      runnerInputs.push(input);
      return {
        finalOutput:
          "Mission control report is ready with P0 security review before build execution.",
      };
    },
  };

  const report = await runOpenAiAgenticMissionControl({
    objective: "Build an urgent secure login rollout blocked on approval",
    runtimeConfig: TEST_CONFIG,
    runner,
  });

  assert.equal(report.modelName, "test-model");
  assert.equal(report.goalContract.objective, "Build an urgent secure login rollout blocked on approval");
  assert.equal(report.tasks[1]?.priority, "P0");
  assert.equal(report.humanReviewRequests.length, 1);
  assert.match(report.finalMessage, /P0 security review/);
  assert.equal(runnerInputs.length, 1);
});

test("runOpenAiAgenticMissionControl rejects empty model output", async (): Promise<void> => {
  const runner: AgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "   " }),
  };

  await assert.rejects(
    () =>
      runOpenAiAgenticMissionControl({
        objective: "Build a mission control capstone",
        runtimeConfig: TEST_CONFIG,
        runner,
      }),
    /AgenticMissionControlAgent returned empty output\./,
  );
});

test("formatMissionControlReport includes contract, task snapshot, review requests, and next actions", (): void => {
  const contract = new MissionGoalContractFactory().create(
    "Build an urgent secure login rollout blocked on approval",
  );
  const tasks = new MissionTaskPlanner().plan(contract);
  const assessment = new MissionProgressAssessor().assess(tasks);
  const formatted = formatMissionControlReport({
    goalContract: contract,
    tasks,
    progressAssessment: assessment,
    humanReviewRequests: assessment.humanReviewRequests,
    nextActions: assessment.nextActions,
    finalMessage: "Ready for human-reviewed execution.",
    modelName: "test-model",
  });

  assert.match(formatted, /Goal Contract/);
  assert.match(formatted, /TASK-001/);
  assert.match(formatted, /Human Review Requests/);
  assert.match(formatted, /Next Actions/);
  assert.match(formatted, /Ready for human-reviewed execution/);
});
