import { Agent } from "@openai/agents";
import {
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunResult,
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 후반부 agentic pattern을 하나의 Mission Control 흐름으로 묶은 capstone 예제입니다.
 *
 * 목표 계약은 Chapter 11, 사람 검토 신호는 Chapter 13, 위험/자원 판단은 Chapter 16,
 * 평가 리포트는 Chapter 19, 작업 우선순위는 Chapter 20의 학습 내용을 한 파일에서 이어 읽게 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./21-agentic-mission-control/openai-agentic-mission-control.ts
 */

export type MissionPriority = "P0" | "P1" | "P2";
export type MissionAssignedRole = "Planner" | "Builder" | "Reviewer";
export type MissionRiskLevel = "low" | "medium" | "high";
export type MissionTaskStatus = "ready" | "waiting_for_dependency" | "blocked";
export type MissionProgressStatus = "ready" | "needs_human_review";
export type HumanReviewSeverity = "medium" | "high";

export type MissionGoalContract = {
  objective: string;
  successCriteria: Array<string>;
  monitoringSignals: Array<string>;
  constraints: Array<string>;
};

export type MissionTask = {
  id: string;
  title: string;
  description: string;
  priority: MissionPriority;
  assignedRole: MissionAssignedRole;
  dependencies: Array<string>;
  riskLevel: MissionRiskLevel;
  status: MissionTaskStatus;
  riskDrivers: Array<string>;
};

export type HumanReviewRequest = {
  taskId: string;
  requestedReviewer: MissionAssignedRole;
  severity: HumanReviewSeverity;
  reason: string;
};

export type ProgressAssessment = {
  status: MissionProgressStatus;
  blockedTaskIds: Array<string>;
  highRiskTaskIds: Array<string>;
  humanReviewRequests: Array<HumanReviewRequest>;
  nextActions: Array<string>;
  riskSummary: string;
};

export type MissionControlReport = {
  goalContract: MissionGoalContract;
  tasks: Array<MissionTask>;
  progressAssessment: ProgressAssessment;
  humanReviewRequests: Array<HumanReviewRequest>;
  nextActions: Array<string>;
  finalMessage: string;
  modelName: string;
};

export type RunAgenticMissionControlOptions = {
  objective?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_OBJECTIVE: string =
  "Build an urgent secure login rollout blocked on approval";

/** 사용자 자연어 목표를 deterministic goal contract로 바꾸는 domain factory입니다. */
export class MissionGoalContractFactory {
  create(objective: string): MissionGoalContract {
    const normalizedObjective: string = objective.trim().replace(/\s+/g, " ");
    if (!normalizedObjective) {
      throw new Error("Mission objective is required.");
    }

    const lowerObjective: string = normalizedObjective.toLowerCase();
    const monitoringSignals: Array<string> = [
      "mission_report_ready",
      "task_snapshot_updated",
    ];
    if (
      lowerObjective.includes("urgent") ||
      lowerObjective.includes("asap") ||
      lowerObjective.includes("critical") ||
      lowerObjective.includes("outage")
    ) {
      monitoringSignals.push("urgent_request");
    }

    if (
      lowerObjective.includes("secure") ||
      lowerObjective.includes("security") ||
      lowerObjective.includes("login") ||
      lowerObjective.includes("auth")
    ) {
      monitoringSignals.push("security_sensitive");
    }

    if (
      lowerObjective.includes("blocked") ||
      lowerObjective.includes("approval") ||
      lowerObjective.includes("waiting")
    ) {
      monitoringSignals.push("blocked_dependency");
    }

    return {
      objective: normalizedObjective,
      successCriteria: [
        "An observable mission report is produced.",
        "Every mission task has priority, role, dependency, and risk metadata.",
        "Human review requests are explicit when risk or blockers appear.",
      ],
      monitoringSignals,
      constraints: [
        "The capstone workflow must not mutate files or execute project changes.",
        "High-risk or blocked work requires human review before execution.",
      ],
    };
  }
}

/** MissionGoalContract를 실행 가능한 세 단계 task board로 나누는 domain planner입니다. */
export class MissionTaskPlanner {
  plan(contract: MissionGoalContract): Array<MissionTask> {
    const signals: Set<string> = new Set(contract.monitoringSignals);
    const priority: MissionPriority = signals.has("urgent_request") ? "P0" : "P1";
    const implementationRisk: MissionRiskLevel = signals.has("security_sensitive")
      ? "high"
      : "medium";
    const implementationStatus: MissionTaskStatus = signals.has("blocked_dependency")
      ? "blocked"
      : "waiting_for_dependency";
    const reviewPriority: MissionPriority =
      implementationRisk === "high" ? "P0" : "P1";

    return [
      {
        id: "TASK-001",
        title: "Define mission contract",
        description: `Normalize the objective into success criteria for: ${contract.objective}`,
        priority,
        assignedRole: "Planner",
        dependencies: [],
        riskLevel: signals.has("urgent_request") ? "medium" : "low",
        status: "ready",
        riskDrivers: contract.monitoringSignals,
      },
      {
        id: "TASK-002",
        title: "Build mission execution slice",
        description:
          "Create the smallest verifiable implementation path for the mission.",
        priority,
        assignedRole: "Builder",
        dependencies: ["TASK-001"],
        riskLevel: implementationRisk,
        status: implementationStatus,
        riskDrivers: contract.monitoringSignals.filter(
          (signal: string): boolean => signal !== "task_snapshot_updated",
        ),
      },
      {
        id: "TASK-003",
        title: "Review mission outcome",
        description:
          "Check the report against success criteria, risk signals, and review gates.",
        priority: reviewPriority,
        assignedRole: "Reviewer",
        dependencies: ["TASK-002"],
        riskLevel: "low",
        status: "waiting_for_dependency",
        riskDrivers: implementationRisk === "high" ? ["security_sensitive"] : [],
      },
    ];
  }
}

/** Task board를 사람이 검토해야 하는 진행 상태와 다음 행동으로 평가합니다. */
export class MissionProgressAssessor {
  assess(tasks: Array<MissionTask>): ProgressAssessment {
    const blockedTaskIds: Array<string> = tasks
      .filter((task: MissionTask): boolean => task.status === "blocked")
      .map((task: MissionTask): string => task.id);
    const highRiskTaskIds: Array<string> = tasks
      .filter((task: MissionTask): boolean => task.riskLevel === "high")
      .map((task: MissionTask): string => task.id);
    const reviewTasks: Array<MissionTask> = tasks.filter(
      (task: MissionTask): boolean =>
        task.status === "blocked" || task.riskLevel === "high",
    );
    const humanReviewRequests: Array<HumanReviewRequest> = reviewTasks.map(
      (task: MissionTask): HumanReviewRequest => ({
        taskId: task.id,
        requestedReviewer: "Reviewer",
        severity: task.riskLevel === "high" ? "high" : "medium",
        reason:
          task.status === "blocked"
            ? `${task.id} is blocked and needs human review before execution.`
            : `${task.id} is high risk and needs human review before execution.`,
      }),
    );
    const readyActions: Array<string> = tasks
      .filter(
        (task: MissionTask): boolean =>
          task.status === "ready" && task.dependencies.length === 0,
      )
      .map((task: MissionTask): string => `Start ${task.id}: ${task.title}.`);
    const reviewActions: Array<string> = humanReviewRequests.map(
      (request: HumanReviewRequest): string =>
        `Request human review for ${request.taskId}: ${request.reason}`,
    );

    return {
      status:
        humanReviewRequests.length > 0 ? "needs_human_review" : "ready",
      blockedTaskIds,
      highRiskTaskIds,
      humanReviewRequests,
      nextActions: [...readyActions, ...reviewActions],
      riskSummary:
        humanReviewRequests.length > 0
          ? `Human review required for ${humanReviewRequests
              .map((request: HumanReviewRequest): string => request.taskId)
              .join(", ")}.`
          : "No human review required.",
    };
  }
}

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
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

  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function createAgenticMissionControlAgent(
  config: CodexOAuthRuntimeConfig,
): Agent {
  return new Agent({
    name: "AgenticMissionControlAgent",
    model: config.backendModel,
    instructions: [
      "You are an Agentic Mission Control agent.",
      "Use the provided typed mission state as the source of truth.",
      "Explain the final mission report, risks, review gates, and next actions.",
      "Do not invent hidden tasks or claim execution has already happened.",
    ].join("\n"),
  });
}

export async function runOpenAiAgenticMissionControl(
  options: RunAgenticMissionControlOptions = {},
): Promise<MissionControlReport> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const objective: string = options.objective ?? DEFAULT_OBJECTIVE;
  const goalContract: MissionGoalContract =
    new MissionGoalContractFactory().create(objective);
  const tasks: Array<MissionTask> = new MissionTaskPlanner().plan(goalContract);
  const progressAssessment: ProgressAssessment =
    new MissionProgressAssessor().assess(tasks);
  const agent: Agent = createAgenticMissionControlAgent(runtimeConfig);
  const runResult: AgentRunResult = await runner.run(
    agent,
    [
      "Create the final mission control report from this typed state.",
      JSON.stringify(
        {
          MissionGoalContract: goalContract,
          MissionTasks: tasks,
          ProgressAssessment: progressAssessment,
        },
        null,
        2,
      ),
    ].join("\n\n"),
    { maxTurns: 1 },
  );
  const finalMessage: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("AgenticMissionControlAgent returned empty output.");
  }

  return {
    goalContract,
    tasks,
    progressAssessment,
    humanReviewRequests: progressAssessment.humanReviewRequests,
    nextActions: progressAssessment.nextActions,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

export function formatMissionControlReport(report: MissionControlReport): string {
  const taskLines: Array<string> = report.tasks.map(
    (task: MissionTask): string =>
      [
        `${task.id}: ${task.title}`,
        `priority=${task.priority}`,
        `role=${task.assignedRole}`,
        `risk=${task.riskLevel}`,
        `status=${task.status}`,
        `dependencies=${task.dependencies.join(", ") || "none"}`,
      ].join(", "),
  );
  const reviewLines: Array<string> =
    report.humanReviewRequests.length > 0
      ? report.humanReviewRequests.map(
          (request: HumanReviewRequest): string =>
            `${request.taskId}: ${request.reason}`,
        )
      : ["No human review requests."];

  return [
    "Goal Contract",
    `Objective: ${report.goalContract.objective}`,
    `Success Criteria: ${report.goalContract.successCriteria.join("; ")}`,
    `Monitoring Signals: ${report.goalContract.monitoringSignals.join(", ")}`,
    "",
    "Task Snapshot",
    ...taskLines,
    "",
    "Progress Assessment",
    `Status: ${report.progressAssessment.status}`,
    `Risk Summary: ${report.progressAssessment.riskSummary}`,
    "",
    "Human Review Requests",
    ...reviewLines,
    "",
    "Next Actions",
    ...report.nextActions,
    "",
    "Final Message",
    report.finalMessage,
  ].join("\n");
}

if (isDirectModule(import.meta.url)) {
  runOpenAiAgenticMissionControl()
    .then((report: MissionControlReport): void => {
      console.log(formatMissionControlReport(report));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
