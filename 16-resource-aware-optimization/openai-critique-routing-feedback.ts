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
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";
import {
  type PromptClassification,
  type ResourceBudget,
  type RoutingPath,
} from "./openai-resource-aware-model-routing.ts";

/**
 * 이 파일을 읽는 법: 16장 Resource-Aware Optimization의 "Critique Agent가 routing 정책을 개선하는 feedback"을
 * OpenAI Agents SDK의 `Agent`, `Runner.run()`, typed policy revision으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 critique용 `Agent`는 정답을 새로 만드는 agent가 아니라, 이미 실행된 결과와
 * 실행 경로를 평가하는 agent로 둘 수 있습니다. `Runner.run()`은 critique prompt를 받아 finalOutput을
 * 돌려주지만, 그 출력이 곧바로 시스템 정책을 바꾸지는 않습니다. TypeScript workflow가 critique 결과를
 * `CritiqueSignal`로 해석하고 `RoutingPolicyRevision`으로 저장 가능한 결정을 만들어야 합니다.
 *
 * 이해 확인 문제:
 * 문제: critique agent의 답변을 저장하지 않고 출력만 하면 resource-aware optimization에서 무엇이 빠지나요?
 * 풀이: 다음 routing 결정에 반영할 품질 점수, 잘못된 routing 여부, 정책 수정 이유가 남지 않습니다.
 * 정답: feedback을 policy revision signal로 바꾸는 단계입니다.
 * 왜 이 문제가 필요한가: 16장은 단발성 답변보다 resource allocation을 점진적으로 개선하는 구조를 다루기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 16은 Critique Agent가 답변 품질뿐 아니라 router의 선택이 비용과 품질 균형에 맞았는지도 평가할 수
 * 있다고 설명합니다. 이 파일은 routing record를 critique prompt로 만들고, JSON critique를 파싱해
 * `qualityScore`, `routingWasAppropriate`, `suggestedPolicyChange`를 얻습니다. 빈 출력이나 잘못된 점수는
 * workflow 오류로 처리합니다.
 *
 * 이해 확인 문제:
 * 문제: critique 결과에 `routingWasAppropriate`가 필요한 이유는 무엇인가요?
 * 풀이: 답변이 나빴다는 사실만으로는 모델 품질 문제인지 routing 선택 문제인지 구분하기 어렵습니다.
 * 정답: routing policy를 고칠지 판단하기 위해서입니다.
 * 왜 이 문제가 필요한가: resource-aware optimization은 답변 평가와 경로 평가를 함께 봐야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiCritiqueRoutingFeedback()`은 prompt, classification, selected path, selected model,
 * final answer, budget을 하나의 `RoutingRecord`로 받습니다. `ResourceRoutingCritiqueAgent`가 이 기록을
 * 평가하면 `parseCritiqueSignal()`이 JSON을 구조화합니다. 점수가 낮거나 routing이 부적절하면
 * `buildRoutingPolicyRevision()`은 다음 실행에서 policy를 바꾸라는 signal을 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: quality score가 낮아도 routing이 적절했다면 policy revision 이유는 어떻게 달라져야 하나요?
 * 풀이: route 자체보다 답변 생성 품질이나 prompt/instruction 개선을 의심해야 합니다.
 * 정답: routing 선택 오류가 아니라 품질 개선 신호로 기록해야 합니다.
 * 왜 이 문제가 필요한가: critique feedback을 무조건 router 탓으로 돌리지 않는 경계를 배우기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제는 Critique Agent를 resource-aware loop의 사후 평가자로 배치합니다. Answer Agent가 어떤 모델로
 * 답했는지, 예산은 충분했는지, classification과 path가 맞았는지를 critique prompt에 넣고,
 * 결과를 typed revision signal로 바꿉니다. OpenAI SDK는 평가 agent 실행을 맡고, workflow는 그 평가가
 * 다음 routing policy에 어떤 의미인지 결정합니다.
 *
 * 이해 확인 문제:
 * 문제: `RoutingPolicyRevision`을 별도로 두면 학습자가 무엇을 확인할 수 있나요?
 * 풀이: critique text가 실제 정책 변경 후보로 연결되는지, 변경해야 하는 이유가 무엇인지 볼 수 있습니다.
 * 정답: critique 결과와 다음 routing policy 사이의 연결입니다.
 * 왜 이 문제가 필요한가: resource-aware agent는 feedback을 운영 가능한 decision record로 바꿔야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: critique agent 출력은 workflow가 해석해야 policy signal이 됩니다.
 * - 2단계에서 알아야 할 핵심: 답변 품질과 routing 적절성은 분리해서 기록해야 합니다.
 * - 원문이 말하는 핵심: Critique Agent는 suboptimal routing을 찾아 resource allocation을 개선하는 신호를 줍니다.
 * - 문제를 통해 확인해야 할 핵심: feedback은 점수, routing 판단, policy revision으로 구조화되어야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./16-resource-aware-optimization/openai-critique-routing-feedback.ts
 */

export type RoutingRecord = {
  prompt: string;
  classification: PromptClassification;
  selectedPath: RoutingPath;
  selectedModelName: string;
  finalAnswer: string;
  budget: ResourceBudget;
};

export type CritiqueSignal = {
  qualityScore: number;
  routingWasAppropriate: boolean;
  suggestedPolicyChange: string;
};

export type RoutingPolicyRevision = {
  shouldRevise: boolean;
  reason: string;
  nextPolicyHint: string;
};

export type CritiqueRoutingFeedbackResult = {
  routingRecord: RoutingRecord;
  signal: CritiqueSignal;
  policyRevision: RoutingPolicyRevision;
  modelName: string;
};

export type RunCritiqueRoutingFeedbackOptions = {
  routingRecord?: RoutingRecord;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_ROUTING_RECORD: RoutingRecord = {
  prompt: "Explain the multi-step costs of running large models.",
  classification: "reasoning",
  selectedPath: "strong_model",
  selectedModelName: "codex-reasoning-strong",
  finalAnswer: "Large models usually cost more but can solve harder tasks.",
  budget: {
    maxCostUnits: 10,
    maxLatencyMs: 6000,
    remainingCostUnits: 8,
    remainingLatencyMs: 5000,
  },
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

export function createCritiqueAgent(modelName: string): Agent {
  return new Agent({
    name: "ResourceRoutingCritiqueAgent",
    model: modelName,
    instructions:
      "Evaluate whether the answer quality and routing choice match the prompt classification and resource budget. Return JSON only.",
  });
}

export function buildCritiquePrompt(record: RoutingRecord): string {
  return [
    "Review this resource-aware routing record.",
    `Prompt: ${record.prompt}`,
    `Classification: ${record.classification}`,
    `Selected path: ${record.selectedPath}`,
    `Selected model: ${record.selectedModelName}`,
    `Budget: ${JSON.stringify(record.budget)}`,
    `Final answer: ${record.finalAnswer}`,
    'Return JSON: {"qualityScore":0.0,"routingWasAppropriate":true,"suggestedPolicyChange":"..."}',
  ].join("\n");
}

export function parseCritiqueSignal(output: string): CritiqueSignal {
  let parsed: unknown;
  try {
    parsed = JSON.parse(output);
  } catch (error) {
    throw new Error(
      `ResourceRoutingCritiqueAgent returned invalid JSON: ${
        error instanceof Error ? error.message : String(error)
      }`,
    );
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("qualityScore" in parsed) ||
    !("routingWasAppropriate" in parsed) ||
    !("suggestedPolicyChange" in parsed)
  ) {
    throw new Error("ResourceRoutingCritiqueAgent returned incomplete critique.");
  }

  const signal = parsed as {
    qualityScore: unknown;
    routingWasAppropriate: unknown;
    suggestedPolicyChange: unknown;
  };

  if (
    typeof signal.qualityScore !== "number" ||
    signal.qualityScore < 0 ||
    signal.qualityScore > 1
  ) {
    throw new Error("Critique qualityScore must be a number between 0 and 1.");
  }

  if (typeof signal.routingWasAppropriate !== "boolean") {
    throw new Error("Critique routingWasAppropriate must be boolean.");
  }

  if (typeof signal.suggestedPolicyChange !== "string") {
    throw new Error("Critique suggestedPolicyChange must be a string.");
  }

  return {
    qualityScore: signal.qualityScore,
    routingWasAppropriate: signal.routingWasAppropriate,
    suggestedPolicyChange: signal.suggestedPolicyChange,
  };
}

export function buildRoutingPolicyRevision(
  signal: CritiqueSignal,
): RoutingPolicyRevision {
  if (!signal.routingWasAppropriate) {
    return {
      shouldRevise: true,
      reason: signal.suggestedPolicyChange,
      nextPolicyHint: signal.suggestedPolicyChange,
    };
  }

  if (signal.qualityScore < 0.6) {
    return {
      shouldRevise: true,
      reason:
        "Answer quality was low even though routing was marked appropriate.",
      nextPolicyHint:
        "Keep routing policy stable, but improve answer instructions or context packaging.",
    };
  }

  return {
    shouldRevise: false,
    reason: "Critique did not find a resource-routing policy issue.",
    nextPolicyHint: "Keep the current routing policy.",
  };
}

export async function runOpenAiCritiqueRoutingFeedback(
  options: RunCritiqueRoutingFeedbackOptions = {},
): Promise<CritiqueRoutingFeedbackResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const routingRecord: RoutingRecord =
    options.routingRecord ?? DEFAULT_ROUTING_RECORD;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const agent: Agent = createCritiqueAgent(runtimeConfig.backendModel);
  const runResult: AgentRunResult = await runner.run(
    agent,
    buildCritiquePrompt(routingRecord),
    { maxTurns: 1 },
  );
  const critiqueText: string = toTextOutput(runResult.finalOutput).trim();
  if (!critiqueText) {
    throw new Error("ResourceRoutingCritiqueAgent returned empty output.");
  }

  const signal: CritiqueSignal = parseCritiqueSignal(critiqueText);
  const policyRevision: RoutingPolicyRevision =
    buildRoutingPolicyRevision(signal);

  return {
    routingRecord,
    signal,
    policyRevision,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiCritiqueRoutingFeedback()
    .then((result: CritiqueRoutingFeedbackResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
