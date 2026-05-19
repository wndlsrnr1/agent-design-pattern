import { Agent } from "@openai/agents";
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
 * 이 파일을 읽는 법: 19장 Evaluation and Monitoring의 "agent trajectory와 tool use 평가"를
 * OpenAI Agents SDK 보고서 agent와 deterministic trajectory scorecard로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`은 agent 실행 결과를 만들 수 있지만, 어떤 tool을 어떤 순서로 썼는지 평가하려면
 * 실행 궤적을 별도 evidence로 남겨야 합니다. 이 파일은 expected action과 actual action을 local state로 비교하고,
 * `TrajectoryEvaluationReportAgent`는 scorecard를 운영자가 읽기 쉬운 문장으로 요약합니다.
 *
 * 이해 확인 문제:
 * 문제: 최종 답변만 맞으면 trajectory 평가는 항상 통과로 봐도 되나요?
 * 풀이: 19장은 agent가 목표에 도달한 과정도 평가해야 한다고 봅니다. 잘못된 tool이나 불필요한 step이 위험 신호일 수 있습니다.
 * 정답: 아닙니다. 최종 답변과 별도로 action sequence를 평가해야 합니다.
 * 왜 이 문제가 필요한가: agentic system은 결과뿐 아니라 reasoning/tool path가 운영 안정성에 영향을 주기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 19는 exact match, in-order match, any-order match, precision, recall, single-tool use 같은 비교 방식을 제시합니다.
 * 이 파일은 각 방식을 `evaluateTrajectory()`의 mode로 고정해, 같은 expected/actual action 배열을 여러 관점에서 채점합니다.
 *
 * 이해 확인 문제:
 * 문제: in-order match가 exact match보다 느슨한 이유는 무엇인가요?
 * 풀이: 필요한 action이 순서대로 등장하면 중간에 추가 step이 있어도 통과로 볼 수 있기 때문입니다.
 * 정답: extra step을 허용하기 때문입니다.
 * 왜 이 문제가 필요한가: 평가 metric 선택이 agent 요구사항의 엄격도에 따라 달라진다는 점을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `evaluateTrajectory()`는 mode에 따라 expected action과 actual action의 toolName을 비교합니다.
 * `runOpenAiTrajectoryEvaluation()`은 exact, in-order, any-order, precision/recall 결과를 한 `TrajectoryScorecard`에 담고,
 * 그 scorecard JSON을 agent에게 전달해 최종 monitoring summary를 받습니다.
 *
 * 이해 확인 문제:
 * 문제: precision과 recall을 함께 보는 이유는 무엇인가요?
 * 풀이: precision은 실제 action 중 관련 있는 비율을 보고, recall은 필요한 action을 얼마나 빠뜨리지 않았는지 봅니다.
 * 정답: extra action과 missing action을 서로 다른 방향에서 확인하기 위해서입니다.
 * 왜 이 문제가 필요한가: multi-agent나 tool-heavy workflow에서는 불필요한 호출과 누락이 모두 문제가 될 수 있습니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Trajectory evaluation을 OpenAI Agents SDK 예제로 만들면, agent의 자연어 설명과 deterministic scorecard를 분리하게 됩니다.
 * 이 구조는 CI에서 action path를 빠르게 검증하고, 운영 화면에서는 agent가 생성한 설명을 함께 보여 주는 방식으로 확장할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: scorecard를 agent 실행 전에 계산하면 어떤 장점이 있나요?
 * 풀이: agent summary가 흔들려도 핵심 pass/fail과 precision/recall은 테스트 가능한 값으로 남습니다.
 * 정답: 평가 근거와 설명 생성을 분리할 수 있습니다.
 * 왜 이 문제가 필요한가: 19장의 monitoring은 비결정적 모델 설명 위에 deterministic evidence를 얹어야 안정적입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: trajectory는 최종 답변과 별도로 남겨야 하는 실행 evidence다.
 * - 2단계에서 알아야 할 핵심: exact, in-order, any-order, precision/recall은 서로 다른 엄격도를 가진다.
 * - 원문이 말하는 핵심: agent의 tool selection과 action sequence도 평가 대상이다.
 * - 문제를 통해 확인해야 할 핵심: scorecard는 agent 설명 전에 deterministic하게 계산되어야 한다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./19-evaluation-and-monitoring/openai-trajectory-evaluation.ts
 */

const DEFAULT_EXPECTED_ACTIONS: Array<AgentAction> = [
  { step: 1, toolName: "determine_intent" },
  { step: 2, toolName: "search_database" },
  { step: 3, toolName: "write_report" },
];

const DEFAULT_ACTUAL_ACTIONS: Array<AgentAction> = [
  { step: 1, toolName: "determine_intent" },
  { step: 2, toolName: "search_database" },
  { step: 3, toolName: "write_report" },
];

/** trajectory 비교에 쓰는 agent action 한 단계입니다. */
export type AgentAction = {
  step: number;
  toolName: string;
  inputSummary?: string;
};

export type TrajectoryComparisonMode =
  | "exact"
  | "in_order"
  | "any_order"
  | "precision_recall"
  | "single_tool";

export type TrajectoryEvaluation = {
  mode: TrajectoryComparisonMode;
  passed: boolean;
  precision: number;
  recall: number;
  missingTools: Array<string>;
  extraTools: Array<string>;
};

export type TrajectoryScorecard = {
  exact: TrajectoryEvaluation;
  inOrder: TrajectoryEvaluation;
  anyOrder: TrajectoryEvaluation;
  precisionRecall: TrajectoryEvaluation;
};

export type TrajectoryEvaluationResult = {
  scorecard: TrajectoryScorecard;
  finalMessage: string;
  modelName: string;
};

export type RunTrajectoryEvaluationOptions = {
  expectedActions?: Array<AgentAction>;
  actualActions?: Array<AgentAction>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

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

export function evaluateTrajectory(
  expectedActions: Array<AgentAction>,
  actualActions: Array<AgentAction>,
  mode: TrajectoryComparisonMode,
  requiredToolName?: string,
): TrajectoryEvaluation {
  const expectedTools: Array<string> = expectedActions.map(
    (action): string => action.toolName,
  );
  const actualTools: Array<string> = actualActions.map(
    (action): string => action.toolName,
  );
  const missingTools: Array<string> = expectedTools.filter(
    (toolName): boolean => !actualTools.includes(toolName),
  );
  const extraTools: Array<string> = actualTools.filter(
    (toolName): boolean => !expectedTools.includes(toolName),
  );
  const relevantActualCount: number = actualTools.filter(
    (toolName): boolean => expectedTools.includes(toolName),
  ).length;
  const precision: number =
    actualTools.length === 0 ? 0 : relevantActualCount / actualTools.length;
  const recall: number =
    expectedTools.length === 0 ? 0 : relevantActualCount / expectedTools.length;

  if (mode === "exact") {
    return {
      mode,
      passed:
        expectedTools.length === actualTools.length &&
        expectedTools.every(
          (toolName, index): boolean => toolName === actualTools[index],
        ),
      precision,
      recall,
      missingTools,
      extraTools,
    };
  }

  if (mode === "in_order") {
    let cursor = 0;
    for (const actualTool of actualTools) {
      if (actualTool === expectedTools[cursor]) {
        cursor += 1;
      }
    }

    return {
      mode,
      passed: cursor === expectedTools.length,
      precision,
      recall,
      missingTools,
      extraTools,
    };
  }

  if (mode === "any_order") {
    return {
      mode,
      passed: missingTools.length === 0,
      precision,
      recall,
      missingTools,
      extraTools,
    };
  }

  if (mode === "single_tool") {
    return {
      mode,
      passed:
        requiredToolName !== undefined && actualTools.includes(requiredToolName),
      precision,
      recall,
      missingTools,
      extraTools,
    };
  }

  return {
    mode,
    passed: missingTools.length === 0 && extraTools.length === 0,
    precision,
    recall,
    missingTools,
    extraTools,
  };
}

export function buildTrajectoryScorecard(
  expectedActions: Array<AgentAction>,
  actualActions: Array<AgentAction>,
): TrajectoryScorecard {
  return {
    exact: evaluateTrajectory(expectedActions, actualActions, "exact"),
    inOrder: evaluateTrajectory(expectedActions, actualActions, "in_order"),
    anyOrder: evaluateTrajectory(expectedActions, actualActions, "any_order"),
    precisionRecall: evaluateTrajectory(
      expectedActions,
      actualActions,
      "precision_recall",
    ),
  };
}

export function buildTrajectoryReportPrompt(
  scorecard: TrajectoryScorecard,
): string {
  return [
    "Summarize this trajectory evaluation scorecard.",
    "Mention exact match, in-order match, extra steps, precision, and recall.",
    JSON.stringify(scorecard, null, 2),
  ].join("\n\n");
}

export async function runOpenAiTrajectoryEvaluation(
  options: RunTrajectoryEvaluationOptions = {},
): Promise<TrajectoryEvaluationResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const expectedActions: Array<AgentAction> =
    options.expectedActions ?? DEFAULT_EXPECTED_ACTIONS;
  const actualActions: Array<AgentAction> =
    options.actualActions ?? DEFAULT_ACTUAL_ACTIONS;
  const scorecard: TrajectoryScorecard = buildTrajectoryScorecard(
    expectedActions,
    actualActions,
  );

  const agent: Agent = new Agent({
    name: "TrajectoryEvaluationReportAgent",
    instructions:
      "Explain trajectory evaluation evidence for an agent monitoring report.",
    model: runtimeConfig.backendModel,
  });
  const result: AgentRunResult = await runner.run(
    agent,
    buildTrajectoryReportPrompt(scorecard),
    { maxTurns: 2 },
  );
  const finalMessage: string = toTextOutput(result.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("TrajectoryEvaluationReportAgent returned empty output.");
  }

  return {
    scorecard,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiTrajectoryEvaluation()
    .then((result: TrajectoryEvaluationResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
