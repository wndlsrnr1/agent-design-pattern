import { Agent } from "@openai/agents";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";
import {
  type GoalMonitoringLogger,
  toGoalMonitoringLogPreview,
} from "./openai-goal-monitoring-log.ts";

export type GoalProgressSnapshot = {
  step: number;
  score: number;
  failedCriteria: Array<string>;
  outputText: string;
};

export type GoalRiskSignal = {
  type: "stagnation" | "failed_criteria" | "empty_output";
  severity: "medium" | "high";
  message: string;
};

export type GoalRiskEvaluation = {
  shouldEscalate: boolean;
  signals: Array<GoalRiskSignal>;
};

export type GoalRiskEvaluator = {
  evaluate: (snapshots: Array<GoalProgressSnapshot>) => GoalRiskEvaluation;
};

export type GoalRiskEscalationResult = {
  status: "continue" | "escalate";
  signals: Array<GoalRiskSignal>;
  recommendation?: string;
  snapshots: Array<GoalProgressSnapshot>;
  modelName: string;
};

export type RunGoalRiskEscalationOptions = {
  snapshots?: Array<GoalProgressSnapshot>;
  evaluator?: GoalRiskEvaluator;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: GoalMonitoringLogger;
};

const DEFAULT_SNAPSHOTS: Array<GoalProgressSnapshot> = [
  {
    step: 1,
    score: 0.42,
    failedCriteria: ["next action is unclear"],
    outputText: "Initial response drafts a broad apology.",
  },
  {
    step: 2,
    score: 0.42,
    failedCriteria: ["next action is unclear"],
    outputText: "Second response still lacks the account evidence step.",
  },
];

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
  const message: string =
    error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export class ThresholdGoalRiskEvaluator implements GoalRiskEvaluator {
  private readonly minimumScore: number;
  private readonly stagnationWindow: number;

  constructor(minimumScore: number = 0.8, stagnationWindow: number = 2) {
    this.minimumScore = minimumScore;
    this.stagnationWindow = stagnationWindow;
  }

  evaluate(snapshots: Array<GoalProgressSnapshot>): GoalRiskEvaluation {
    const signals: Array<GoalRiskSignal> = [];
    const latest: GoalProgressSnapshot | undefined =
      snapshots[snapshots.length - 1];

    for (const snapshot of snapshots) {
      if (snapshot.outputText.trim().length === 0) {
        signals.push({
          type: "empty_output",
          severity: "high",
          message: `Step ${snapshot.step} produced no observable output.`,
        });
      }
    }

    if (latest && latest.failedCriteria.length > 0) {
      signals.push({
        type: "failed_criteria",
        severity: latest.score < this.minimumScore ? "high" : "medium",
        message: `Latest step still fails: ${latest.failedCriteria.join("; ")}.`,
      });
    }

    const window: Array<GoalProgressSnapshot> = snapshots.slice(
      -this.stagnationWindow,
    );
    if (
      window.length === this.stagnationWindow &&
      window.every(
        (snapshot: GoalProgressSnapshot): boolean =>
          snapshot.score === window[0]?.score,
      )
    ) {
      signals.push({
        type: "stagnation",
        severity: "high",
        message: `Score stayed at ${window[0]?.score} for ${window.length} steps.`,
      });
    }

    return {
      shouldEscalate: signals.some(
        (signal: GoalRiskSignal): boolean => signal.severity === "high",
      ),
      signals,
    };
  }
}

export function buildEscalationPrompt(
  snapshots: Array<GoalProgressSnapshot>,
  signals: Array<GoalRiskSignal>,
): string {
  return [
    "Write a safe escalation recommendation for a goal-monitoring workflow.",
    "Progress snapshots:",
    JSON.stringify(snapshots, null, 2),
    "Risk signals:",
    JSON.stringify(signals, null, 2),
    "Do not execute changes. Recommend the next human-readable action only.",
  ].join("\n");
}

export async function runOpenAiGoalRiskEscalation(
  options: RunGoalRiskEscalationOptions = {},
): Promise<GoalRiskEscalationResult> {
  const { runtimeConfig, runner }: {
    runtimeConfig: CodexOAuthRuntimeConfig;
    runner: AgentRunner;
  } = resolveCodexOAuthRuntime(options);
  const snapshots: Array<GoalProgressSnapshot> =
    options.snapshots ?? DEFAULT_SNAPSHOTS;
  const evaluator: GoalRiskEvaluator =
    options.evaluator ?? new ThresholdGoalRiskEvaluator();
  const logger: GoalMonitoringLogger | undefined = options.logger;

  logger?.(
    `[risk_escalation] state:${toGoalMonitoringLogPreview({ snapshots })}`,
  );
  logger?.("[risk_escalation] request:evaluator");
  const evaluation: GoalRiskEvaluation = evaluator.evaluate(snapshots);
  logger?.(
    `[risk_escalation] response:evaluator:${toGoalMonitoringLogPreview(
      evaluation,
    )}`,
  );

  if (!evaluation.shouldEscalate) {
    logger?.("[risk_escalation] state:status:continue");
    return {
      status: "continue",
      signals: evaluation.signals,
      snapshots,
      modelName: runtimeConfig.backendModel,
    };
  }

  const agent: Agent = new Agent({
    name: "GoalEscalationAgent",
    instructions:
      "Explain why the goal is at risk and recommend a bounded next action. Do not claim to execute changes.",
    model: runtimeConfig.backendModel,
  });
  const prompt: string = buildEscalationPrompt(snapshots, evaluation.signals);
  logger?.(
    `[risk_escalation] request:escalation:${toGoalMonitoringLogPreview(
      prompt,
    )}`,
  );
  const result: AgentRunResult = await runner.run(agent, prompt, {
    maxTurns: 2,
  });
  const recommendation: string = toTextOutput(result.finalOutput).trim();
  logger?.(
    `[risk_escalation] response:escalation:${toGoalMonitoringLogPreview(
      recommendation,
    )}`,
  );
  if (!recommendation) {
    throw new Error("Goal escalation agent returned empty output.");
  }

  logger?.("[risk_escalation] state:status:escalate");
  return {
    status: "escalate",
    signals: evaluation.signals,
    recommendation,
    snapshots,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiGoalRiskEscalation({ logger: console.log })
    .then((result: GoalRiskEscalationResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type { AgentRunner, AgentRunResult, CodexOAuthRuntimeConfig };
