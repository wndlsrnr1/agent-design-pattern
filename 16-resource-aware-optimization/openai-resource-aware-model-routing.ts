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

/**
 * 이 파일을 읽는 법: 16장 Resource-Aware Optimization의 "prompt 분류와 resource-aware model routing"을
 * OpenAI Agents SDK의 `Agent`, `Runner.run()`, 검색 provider seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 특정 역할과 instructions를 가진 실행 단위이고, `Runner.run()`은
 * 그 agent에게 입력을 전달해 최종 출력을 받는 실행 루프입니다. 이 예제에서는 실제 모델 호출을
 * `AgentRunner` interface로 얇게 감싸서 테스트가 fake runner를 주입할 수 있게 합니다. 중요한 점은
 * resource-aware routing 결정이 모델 안에 숨어 있지 않고 TypeScript workflow의 typed state로 남는다는 것입니다.
 *
 * 이해 확인 문제:
 * 문제: routing 결정을 `Runner.run()` 출력 문자열에만 맡기면 어떤 정보를 테스트하기 어려워지나요?
 * 풀이: 어떤 classification이 나왔는지, 어떤 budget 때문에 어떤 model path를 골랐는지 구조적으로 확인하기 어렵습니다.
 * 정답: classification, selected path, model name, degraded 여부 같은 routing state입니다.
 * 왜 이 문제가 필요한가: 16장의 핵심은 좋은 답변 자체보다 resource decision을 관찰 가능한 workflow로 만드는 것이기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 16은 simple prompt는 더 빠르고 저렴한 모델로, reasoning prompt는 더 강한 모델로,
 * current information prompt는 검색 context를 붙인 경로로 보내라고 설명합니다. 이 파일은
 * `classifyPrompt()`로 세 분류를 만들고, `decideRoutingPath()`가 budget과 latency 여유를 함께 보게 합니다.
 * 모델 실행 자체는 공유 Codex OAuth runner를 통해 ChatGPT 로그인 기반으로 수행합니다.
 *
 * 이해 확인 문제:
 * 문제: internet_search prompt에서 검색 결과를 agent input에 명시적으로 넣는 이유는 무엇인가요?
 * 풀이: 모델은 TypeScript local variable을 자동으로 보지 못합니다. workflow가 검색 결과를 문자열 context로 만들어야 합니다.
 * 정답: 검색 결과를 model-visible input으로 연결하기 위해서입니다.
 * 왜 이 문제가 필요한가: OpenAI SDK workflow에서 local state와 모델 입력의 경계를 이해해야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiResourceAwareModelRouting()`은 prompt와 budget을 받아 먼저 `simple`, `reasoning`,
 * `internet_search` 중 하나로 분류합니다. 그런 다음 fast, strong, search-grounded, degraded-fast 중
 * 하나의 path를 고릅니다. 검색이 필요한 path라면 `SearchProvider.search()` 결과를 prompt에 붙인 뒤
 * `SearchGroundedAnswerAgent`를 실행합니다. runner의 finalOutput이 비어 있으면 성공으로 보지 않습니다.
 *
 * 이해 확인 문제:
 * 문제: reasoning prompt라도 remaining budget이 부족하면 왜 strong model 대신 degraded fast model로 갈 수 있나요?
 * 풀이: Resource-Aware Optimization은 품질만 최대로 하는 것이 아니라 비용과 지연시간 제약 안에서 실행 경로를 고릅니다.
 * 정답: budget/latency constraint가 strong model 실행 가능성을 제한하기 때문입니다.
 * 왜 이 문제가 필요한가: 16장의 설계 기준이 "항상 가장 좋은 모델"이 아니라 "제약 안의 최적 경로"임을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 파일은 router agent의 생각을 한 번의 거대한 프롬프트로 숨기지 않고, 분류, 예산 검사, 검색 context 구성,
 * agent 실행, 결과 검증을 분리합니다. OpenAI Agents SDK는 각 answer path의 agent 실행을 담당하고,
 * TypeScript workflow는 어떤 path가 허용되는지 결정합니다. 그래서 학습자는 resource-aware pattern을
 * 모델 선택, 검색 사용, graceful degradation이 결합된 실행 배선으로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 `RoutingDecision`이 별도 타입으로 존재하는 이유는 무엇인가요?
 * 풀이: 선택된 path와 model, 선택 이유, 예상 비용/지연시간을 최종 결과와 테스트에서 함께 추적하기 위해서입니다.
 * 정답: resource decision을 관찰 가능하고 검증 가능한 계약으로 만들기 위해서입니다.
 * 왜 이 문제가 필요한가: agentic workflow는 결과뿐 아니라 실행 경로가 학습 대상이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent`와 `Runner.run()`은 실행을 맡고, routing state는 workflow가 보존합니다.
 * - 2단계에서 알아야 할 핵심: 검색 결과와 budget은 모델이 자동으로 아는 값이 아니므로 입력과 결정 타입으로 연결해야 합니다.
 * - 원문이 말하는 핵심: prompt 난이도와 resource 제약에 따라 fast, strong, search, degraded path를 선택합니다.
 * - 문제를 통해 확인해야 할 핵심: resource-aware routing은 classification, budget check, final output 검증이 함께 있어야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./16-resource-aware-optimization/openai-resource-aware-model-routing.ts
 */

export type PromptClassification = "simple" | "reasoning" | "internet_search";

export type ResourceBudget = {
  maxCostUnits: number;
  maxLatencyMs: number;
  remainingCostUnits: number;
  remainingLatencyMs: number;
};

export type RoutingPath =
  | "fast_model"
  | "strong_model"
  | "search_grounded_model"
  | "degraded_fast_model";

export type RoutingDecision = {
  path: RoutingPath;
  modelName: string;
  reason: string;
  estimatedCostUnits: number;
  estimatedLatencyMs: number;
};

export type SearchResult = {
  title: string;
  snippet: string;
  link: string;
};

export type SearchProvider = {
  search: (query: string) => Promise<Array<SearchResult>>;
};

export type ResourceAwareRoutingResult = {
  prompt: string;
  classification: PromptClassification;
  decision: RoutingDecision;
  finalAnswer: string;
  searchResults: Array<SearchResult>;
  degraded: boolean;
  modelName: string;
};

export type RunResourceAwareModelRoutingOptions = {
  prompt?: string;
  budget?: ResourceBudget;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  searchProvider?: SearchProvider;
  fastModelName?: string;
  strongModelName?: string;
  searchModelName?: string;
};

const DEFAULT_PROMPT: string = "What is resource-aware optimization?";

const DEFAULT_BUDGET: ResourceBudget = {
  maxCostUnits: 10,
  maxLatencyMs: 6000,
  remainingCostUnits: 8,
  remainingLatencyMs: 5000,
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

export const defaultSearchProvider: SearchProvider = {
  async search(query: string): Promise<Array<SearchResult>> {
    return [
      {
        title: "Local teaching search result",
        snippet: `No external search was called. Query placeholder: ${query}`,
        link: "https://example.com/local-search-placeholder",
      },
    ];
  },
};

export function classifyPrompt(prompt: string): PromptClassification {
  const lowerPrompt: string = prompt.toLowerCase();
  const currentInfoTerms: Array<string> = [
    "today",
    "current",
    "recent",
    "latest",
    "2026",
    "when does",
    "start",
  ];
  if (currentInfoTerms.some((term: string): boolean => lowerPrompt.includes(term))) {
    return "internet_search";
  }

  const reasoningTerms: Array<string> = [
    "explain",
    "multi-step",
    "tradeoff",
    "tradeoffs",
    "reasoning",
    "why",
    "analyze",
    "impact",
  ];
  if (
    prompt.split(/\s+/).filter(Boolean).length > 12 ||
    reasoningTerms.some((term: string): boolean => lowerPrompt.includes(term))
  ) {
    return "reasoning";
  }

  return "simple";
}

export function decideRoutingPath(input: {
  classification: PromptClassification;
  budget: ResourceBudget;
  fastModelName: string;
  strongModelName: string;
  searchModelName: string;
}): RoutingDecision {
  const strongCostUnits = 5;
  const strongLatencyMs = 3000;
  const searchCostUnits = 4;
  const searchLatencyMs = 2500;
  const fastCostUnits = 1;
  const fastLatencyMs = 700;

  if (
    input.classification === "reasoning" &&
    (input.budget.remainingCostUnits < strongCostUnits ||
      input.budget.remainingLatencyMs < strongLatencyMs)
  ) {
    return {
      path: "degraded_fast_model",
      modelName: input.fastModelName,
      reason:
        "Reasoning prompt detected, but budget or latency constraints require a cheaper fast-model path.",
      estimatedCostUnits: fastCostUnits,
      estimatedLatencyMs: fastLatencyMs,
    };
  }

  if (input.classification === "reasoning") {
    return {
      path: "strong_model",
      modelName: input.strongModelName,
      reason: "Reasoning prompt has enough budget for the stronger model path.",
      estimatedCostUnits: strongCostUnits,
      estimatedLatencyMs: strongLatencyMs,
    };
  }

  if (input.classification === "internet_search") {
    if (
      input.budget.remainingCostUnits < searchCostUnits ||
      input.budget.remainingLatencyMs < searchLatencyMs
    ) {
      return {
        path: "degraded_fast_model",
        modelName: input.fastModelName,
        reason:
          "Current-information prompt detected, but budget or latency constraints prevent the search-grounded path.",
        estimatedCostUnits: fastCostUnits,
        estimatedLatencyMs: fastLatencyMs,
      };
    }

    return {
      path: "search_grounded_model",
      modelName: input.searchModelName,
      reason: "Current-information prompt should be grounded with search context.",
      estimatedCostUnits: searchCostUnits,
      estimatedLatencyMs: searchLatencyMs,
    };
  }

  return {
    path: "fast_model",
    modelName: input.fastModelName,
    reason: "Simple prompt can use the fast low-cost model path.",
    estimatedCostUnits: fastCostUnits,
    estimatedLatencyMs: fastLatencyMs,
  };
}

export function createAnswerAgent(
  decision: RoutingDecision,
  executableModelName: string = decision.modelName,
): Agent {
  if (decision.path === "strong_model") {
    return new Agent({
      name: "StrongReasoningAgent",
      model: executableModelName,
      instructions:
        "Answer with careful multi-step reasoning while staying concise.",
    });
  }

  if (decision.path === "search_grounded_model") {
    return new Agent({
      name: "SearchGroundedAnswerAgent",
      model: executableModelName,
      instructions:
        "Answer using only the provided search context and mention uncertainty when context is thin.",
    });
  }

  return new Agent({
    name: "FastAnswerAgent",
    model: executableModelName,
    instructions:
      "Answer directly and briefly, optimized for low cost and low latency.",
  });
}

export function formatSearchContext(results: Array<SearchResult>): string {
  if (results.length === 0) {
    return "No search results found.";
  }

  return results
    .map(
      (result: SearchResult): string =>
        `Title: ${result.title}\nSnippet: ${result.snippet}\nLink: ${result.link}`,
    )
    .join("\n\n");
}

export async function runOpenAiResourceAwareModelRouting(
  options: RunResourceAwareModelRoutingOptions = {},
): Promise<ResourceAwareRoutingResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const prompt: string = options.prompt ?? DEFAULT_PROMPT;
  const budget: ResourceBudget = options.budget ?? DEFAULT_BUDGET;
  const fastModelName: string =
    options.fastModelName ?? `${runtimeConfig.backendModel}-fast`;
  const strongModelName: string =
    options.strongModelName ?? `${runtimeConfig.backendModel}-strong`;
  const searchModelName: string =
    options.searchModelName ?? `${runtimeConfig.backendModel}-search`;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const searchProvider: SearchProvider =
    options.searchProvider ?? defaultSearchProvider;

  const classification: PromptClassification = classifyPrompt(prompt);
  const decision: RoutingDecision = decideRoutingPath({
    classification,
    budget,
    fastModelName,
    strongModelName,
    searchModelName,
  });

  let searchResults: Array<SearchResult> = [];
  let modelInput: string = prompt;
  if (decision.path === "search_grounded_model") {
    searchResults = await searchProvider.search(prompt);
    modelInput = `Search context:\n${formatSearchContext(
      searchResults,
    )}\n\nUser query:\n${prompt}`;
  }

  const agent: Agent = createAnswerAgent(
    decision,
    options.runner === undefined ? runtimeConfig.backendModel : decision.modelName,
  );
  const runResult: AgentRunResult = await runner.run(agent, modelInput, {
    maxTurns: 1,
  });
  const finalAnswer: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalAnswer) {
    throw new Error(`${agent.name} returned empty output.`);
  }

  return {
    prompt,
    classification,
    decision,
    finalAnswer,
    searchResults,
    degraded: decision.path === "degraded_fast_model",
    modelName: decision.modelName,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiResourceAwareModelRouting()
    .then((result: ResourceAwareRoutingResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
