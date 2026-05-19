import {
  Agent,
  type FunctionTool,
  tool,
} from "@openai/agents";
import { z } from "zod";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 20장 Prioritization의 Project Manager agent 예제를
 * OpenAI Agents SDK의 `Agent`, `Runner.run()`, `tool()`, zod parameters, local state로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 역할, 지시문, model, tool 목록을 담는 실행 설정입니다. `Runner.run()`은
 * 그 agent를 실제 model provider와 연결해 한 번 실행합니다. `tool()`은 모델이 실행 중 호출할 수 있는
 * TypeScript 함수이며, zod parameters는 모델이 tool에 넘겨야 하는 입력 모양을 제한합니다. 중요한 점은
 * task 목록 같은 애플리케이션 상태가 모델 안에 자동 저장되지 않는다는 점입니다. 상태는 `ProjectTaskManager`
 * 같은 TypeScript 객체가 보관하고, agent는 tool 호출을 통해 그 상태를 바꿉니다.
 *
 * 이해 확인 문제:
 * 문제: `Agent`에 tools를 넣으면 task 목록이 모델 내부 memory에 자동 저장되나요?
 * 풀이: 아닙니다. tool의 execute 함수가 TypeScript 상태를 바꿀 때만 task 목록이 바뀝니다.
 * 정답: 자동 저장되지 않습니다. local state와 tool 실행을 분리해서 봐야 합니다.
 * 왜 이 문제가 필요한가: Prioritization 예제의 핵심이 모델 텍스트가 아니라 tool 호출로 관리 상태를 갱신하는 흐름이기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 이 파일은 공유 Codex OAuth runner로 ChatGPT 로그인 기반 backend 실행을 연결합니다. `resolveCodexOAuthRuntime()`는
 * Codex backend `/codex/responses`의 SSE output text를 받아 기존 `AgentRunner` 실행 결과로 전달합니다.
 * Project Manager agent는 `create_project_task`, `assign_task_priority`, `assign_task_worker`,
 * `list_project_tasks` tool을 갖습니다. tool schema는 zod로 고정되어 priority는 P0/P1/P2 중 하나만,
 * worker는 Worker A/Worker B/Review Team 중 하나만 받습니다. 테스트는 실제 API 대신 `AgentRunner`
 * seam을 주입해 prompt, state, final output 계약을 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: fake runner 테스트에서도 zod tool parameters가 필요한 이유는 무엇인가요?
 * 풀이: 실제 실행 시 모델이 호출할 tool 입력 계약을 코드에 고정하고, 테스트는 그 계약을 가진 agent 구성을 검증할 수 있습니다.
 * 정답: tool 입력 계약을 학습 코드와 실제 실행 경로 모두에 남기기 위해서입니다.
 * 왜 이 문제가 필요한가: OpenAI SDK 예제는 네트워크 없이도 workflow wiring을 읽고 검증할 수 있어야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `ProjectTaskManager`는 task를 만들고 우선순위와 담당자를 갱신하는 local state입니다.
 * `buildPrioritizationGuidance()`는 사용자 요청에서 urgent/ASAP/critical 같은 힌트를 P0로, 정보가 없으면
 * P1과 Worker A로 처리하라는 agent 지시를 만듭니다. `buildProjectManagerAgent()`는 이 manager를
 * 바꾸는 네 개의 tool을 가진 OpenAI agent를 만들고, `runOpenAiProjectTaskPrioritization()`은 runner를
 * 실행해 최종 설명과 task snapshot을 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: 사용자가 담당자를 말하지 않으면 이 파일은 어떤 기본 담당자를 agent 지시에 넣나요?
 * 풀이: 원문 LangChain 예제처럼 누락된 담당자는 Worker A로 기본 배정하라고 지시합니다.
 * 정답: Worker A입니다.
 * 왜 이 문제가 필요한가: prioritization은 명시 정보뿐 아니라 누락 정보를 처리하는 default policy도 포함하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Chapter 20의 Prioritization은 여러 task 후보 중 무엇을 먼저 처리할지 정하는 패턴입니다. OpenAI SDK로
 * 옮기면 agent는 판단과 sequencing을 맡고, tool은 판단 결과를 안전한 TypeScript 상태 변경으로 실행합니다.
 * 그래서 이 파일은 local task manager, zod tool contract, Codex OAuth runner setup, fake runner seam, final result
 * type을 분리합니다. 이 구조 덕분에 학습자는 "모델이 우선순위를 판단한다"와 "애플리케이션 상태가 실제로
 * 바뀐다"를 한 파일에서 함께 보되, 테스트는 모델 품질에 의존하지 않고 상태 계약을 검증할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: final result에 taskSnapshot을 포함하면 어떤 학습 이점이 있나요?
 * 풀이: agent의 final text뿐 아니라 tool 호출로 local state가 어떻게 남았는지 확인할 수 있습니다.
 * 정답: 우선순위 판단의 실행 결과를 상태로 검증할 수 있습니다.
 * 왜 이 문제가 필요한가: Prioritization pattern은 말로만 순서를 정하는 것이 아니라 다음 행동과 상태를 바꾸는 패턴이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent`는 실행 설정이고 task state는 TypeScript manager가 보관합니다.
 * - 2단계에서 알아야 할 핵심: `tool()`과 zod parameters가 모델 판단을 안전한 상태 변경 함수에 연결합니다.
 * - 원문이 말하는 핵심: Project Manager agent는 task를 만들고, 우선순위와 담당자를 정하고, 최종 목록을 보여줍니다.
 * - 문제를 통해 확인해야 할 핵심: default P1/Worker A와 urgent P0 policy가 tool/state 흐름으로 드러나야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./20-prioritization/openai-project-task_priority.ts
 */

export const PRIORITY_VALUES = ["P0", "P1", "P2"] as const;
export const WORKER_VALUES = ["Worker A", "Worker B", "Review Team"] as const;

export type ProjectPriority = (typeof PRIORITY_VALUES)[number];
export type ProjectWorker = (typeof WORKER_VALUES)[number];

export type ProjectTask = {
  id: string;
  description: string;
  priority?: ProjectPriority;
  assignedTo?: ProjectWorker;
};

export type ProjectTaskSnapshot = {
  tasks: Array<ProjectTask>;
  nextTaskNumber: number;
};

export type TaskCreationResult = {
  task: ProjectTask;
  message: string;
};

export type TaskUpdateResult = {
  task?: ProjectTask;
  message: string;
};

export type PrioritizationGuidance = {
  inferredPriority: ProjectPriority;
  defaultWorker: ProjectWorker;
  mentionedWorker?: ProjectWorker;
  reason: string;
};

export type ProjectManagerAgentSystem = {
  agent: Agent;
  taskManager: ProjectTaskManager;
  toolNames: Array<string>;
};

export type ProjectTaskPrioritizationResult = {
  request: string;
  guidance: PrioritizationGuidance;
  finalMessage: string;
  taskSnapshot: ProjectTaskSnapshot;
  modelName: string;
};

export type RunProjectTaskPrioritizationOptions = {
  request?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  taskManager?: ProjectTaskManager;
};

const DEFAULT_REQUEST: string =
  "Create a task to implement a new login system. It is urgent and should be assigned to Worker B.";

const CreateProjectTaskParameters = z.object({
  description: z.string(),
});

const AssignTaskPriorityParameters = z.object({
  taskId: z.string(),
  priority: z.enum(PRIORITY_VALUES),
});

const AssignTaskWorkerParameters = z.object({
  taskId: z.string(),
  workerName: z.enum(WORKER_VALUES),
});

const ListProjectTasksParameters = z.object({});

type CreateProjectTaskInput = z.infer<typeof CreateProjectTaskParameters>;
type AssignTaskPriorityInput = z.infer<typeof AssignTaskPriorityParameters>;
type AssignTaskWorkerInput = z.infer<typeof AssignTaskWorkerParameters>;

export type CreateProjectTaskTool = FunctionTool<
  unknown,
  typeof CreateProjectTaskParameters,
  TaskCreationResult
>;
export type AssignTaskPriorityTool = FunctionTool<
  unknown,
  typeof AssignTaskPriorityParameters,
  TaskUpdateResult
>;
export type AssignTaskWorkerTool = FunctionTool<
  unknown,
  typeof AssignTaskWorkerParameters,
  TaskUpdateResult
>;
export type ListProjectTasksTool = FunctionTool<
  unknown,
  typeof ListProjectTasksParameters,
  string
>;

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

export function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_TEST_CONTEXT !== undefined) {
    return false;
  }

  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }

  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function isProjectPriority(value: string): value is ProjectPriority {
  return PRIORITY_VALUES.includes(value as ProjectPriority);
}

export function isProjectWorker(value: string): value is ProjectWorker {
  return WORKER_VALUES.includes(value as ProjectWorker);
}

/** Project Manager tool들이 공유하는 in-memory task state입니다. */
export class ProjectTaskManager {
  private readonly tasks: Map<string, ProjectTask>;
  private nextTaskNumber: number;

  constructor(initialTasks: Array<ProjectTask> = []) {
    this.tasks = new Map<string, ProjectTask>();
    this.nextTaskNumber = 1;

    for (const task of initialTasks) {
      this.tasks.set(task.id, { ...task });
      const numberPart: number = Number(task.id.replace("TASK-", ""));
      if (Number.isFinite(numberPart)) {
        this.nextTaskNumber = Math.max(this.nextTaskNumber, numberPart + 1);
      }
    }
  }

  createTask(description: string): TaskCreationResult {
    const trimmedDescription: string = description.trim();
    if (!trimmedDescription) {
      throw new Error("Task description is required.");
    }

    const task: ProjectTask = {
      id: `TASK-${String(this.nextTaskNumber).padStart(3, "0")}`,
      description: trimmedDescription,
    };
    this.tasks.set(task.id, task);
    this.nextTaskNumber += 1;

    return {
      task: { ...task },
      message: `Created task ${task.id}: ${task.description}`,
    };
  }

  assignPriority(taskId: string, priority: ProjectPriority): TaskUpdateResult {
    const task: ProjectTask | undefined = this.tasks.get(taskId);
    if (!task) {
      return { message: `Task ${taskId} not found.` };
    }

    const updatedTask: ProjectTask = { ...task, priority };
    this.tasks.set(taskId, updatedTask);
    return {
      task: { ...updatedTask },
      message: `Assigned priority ${priority} to ${taskId}.`,
    };
  }

  assignWorker(taskId: string, workerName: ProjectWorker): TaskUpdateResult {
    const task: ProjectTask | undefined = this.tasks.get(taskId);
    if (!task) {
      return { message: `Task ${taskId} not found.` };
    }

    const updatedTask: ProjectTask = { ...task, assignedTo: workerName };
    this.tasks.set(taskId, updatedTask);
    return {
      task: { ...updatedTask },
      message: `Assigned ${taskId} to ${workerName}.`,
    };
  }

  listTasks(): Array<ProjectTask> {
    return Array.from(this.tasks.values()).map(
      (task: ProjectTask): ProjectTask => ({ ...task }),
    );
  }

  formatTaskList(): string {
    const tasks: Array<ProjectTask> = this.listTasks();
    if (tasks.length === 0) {
      return "No tasks in the system.";
    }

    return [
      "Current Tasks:",
      ...tasks.map(
        (task: ProjectTask): string =>
          [
            `ID: ${task.id}`,
            `Desc: '${task.description}'`,
            `Priority: ${task.priority ?? "N/A"}`,
            `Assigned To: ${task.assignedTo ?? "N/A"}`,
          ].join(", "),
      ),
    ].join("\n");
  }

  snapshot(): ProjectTaskSnapshot {
    return {
      tasks: this.listTasks(),
      nextTaskNumber: this.nextTaskNumber,
    };
  }
}

export function buildPrioritizationGuidance(
  request: string,
): PrioritizationGuidance {
  const normalizedRequest: string = request.toLowerCase();
  const inferredPriority: ProjectPriority =
    normalizedRequest.includes("urgent") ||
    normalizedRequest.includes("asap") ||
    normalizedRequest.includes("critical") ||
    normalizedRequest.includes("outage")
      ? "P0"
      : "P1";

  const mentionedWorker: ProjectWorker | undefined = WORKER_VALUES.find(
    (worker: ProjectWorker): boolean =>
      normalizedRequest.includes(worker.toLowerCase()),
  );

  return {
    inferredPriority,
    defaultWorker: "Worker A",
    mentionedWorker,
    reason:
      inferredPriority === "P0"
        ? "The request contains urgent language, so the next action should be treated as highest priority."
        : "The request does not include urgent language, so the example uses the chapter default priority.",
  };
}

export function buildProjectManagerPrompt(
  request: string,
  guidance: PrioritizationGuidance,
): string {
  return [
    "Manage this project task request using the available tools.",
    `User request: ${request}`,
    "Required tool order:",
    "1. Call create_project_task first and use the returned task id.",
    `2. Assign priority ${guidance.inferredPriority}.`,
    `3. Assign worker ${guidance.mentionedWorker ?? guidance.defaultWorker}.`,
    "4. Call list_project_tasks and summarize the final task board.",
    "Priority policy: urgent, ASAP, critical, or outage maps to P0; missing priority maps to P1.",
    "Worker policy: if no worker is mentioned, assign Worker A.",
    `Guidance reason: ${guidance.reason}`,
  ].join("\n");
}

export function createProjectTaskTools(taskManager: ProjectTaskManager): [
  CreateProjectTaskTool,
  AssignTaskPriorityTool,
  AssignTaskWorkerTool,
  ListProjectTasksTool,
] {
  const createProjectTaskTool: CreateProjectTaskTool = tool({
    name: "create_project_task",
    description: "Create a project task and return its generated task id.",
    parameters: CreateProjectTaskParameters,
    execute: async (
      input: CreateProjectTaskInput,
    ): Promise<TaskCreationResult> => taskManager.createTask(input.description),
  });

  const assignTaskPriorityTool: AssignTaskPriorityTool = tool({
    name: "assign_task_priority",
    description: "Assign P0, P1, or P2 priority to an existing project task.",
    parameters: AssignTaskPriorityParameters,
    execute: async (
      input: AssignTaskPriorityInput,
    ): Promise<TaskUpdateResult> =>
      taskManager.assignPriority(input.taskId, input.priority),
  });

  const assignTaskWorkerTool: AssignTaskWorkerTool = tool({
    name: "assign_task_worker",
    description: "Assign an existing project task to an available worker.",
    parameters: AssignTaskWorkerParameters,
    execute: async (input: AssignTaskWorkerInput): Promise<TaskUpdateResult> =>
      taskManager.assignWorker(input.taskId, input.workerName),
  });

  const listProjectTasksTool: ListProjectTasksTool = tool({
    name: "list_project_tasks",
    description: "List every project task with priority and assignee.",
    parameters: ListProjectTasksParameters,
    execute: async (): Promise<string> => taskManager.formatTaskList(),
  });

  return [
    createProjectTaskTool,
    assignTaskPriorityTool,
    assignTaskWorkerTool,
    listProjectTasksTool,
  ];
}

export function buildProjectManagerAgentSystem(
  config: CodexOAuthRuntimeConfig,
  taskManager: ProjectTaskManager = new ProjectTaskManager(),
): ProjectManagerAgentSystem {
  const taskTools = createProjectTaskTools(taskManager);
  const agent: Agent = new Agent({
    name: "ProjectTaskPrioritizationAgent",
    model: config.backendModel,
    instructions: [
      "You are a focused Project Manager agent.",
      "Always create the task before assigning priority or worker.",
      "Use the generated task id for all updates.",
      "Prioritize with P0 for urgent, ASAP, critical, or outage work.",
      "Use P1 and Worker A when the request omits priority or assignee.",
      "Finish by listing the task board and explaining the prioritization decision.",
    ].join("\n"),
    tools: taskTools,
  });

  return {
    agent,
    taskManager,
    toolNames: taskTools.map((projectTool): string => projectTool.name),
  };
}

export async function runOpenAiProjectTaskPrioritization(
  options: RunProjectTaskPrioritizationOptions = {},
): Promise<ProjectTaskPrioritizationResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const request: string = options.request?.trim() || DEFAULT_REQUEST;
  const guidance: PrioritizationGuidance = buildPrioritizationGuidance(request);
  const taskManager: ProjectTaskManager =
    options.taskManager ?? new ProjectTaskManager();
  const system: ProjectManagerAgentSystem = buildProjectManagerAgentSystem(
    runtimeConfig,
    taskManager,
  );

  const runResult: AgentRunResult = await runner.run(
    system.agent,
    buildProjectManagerPrompt(request, guidance),
    { maxTurns: 8 },
  );
  const finalMessage: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("ProjectTaskPrioritizationAgent returned empty output.");
  }

  return {
    request,
    guidance,
    finalMessage,
    taskSnapshot: taskManager.snapshot(),
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiProjectTaskPrioritization()
    .then((result: ProjectTaskPrioritizationResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
