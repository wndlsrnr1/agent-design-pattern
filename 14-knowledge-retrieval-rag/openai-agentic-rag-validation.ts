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
 * 이 파일을 읽는 법: 14장 Knowledge Retrieval (RAG)의 Agentic RAG를 OpenAI Agents SDK의
 * `Agent`, `Runner.run()`, source validation과 fallback search seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Agent`는 주어진 evidence를 바탕으로 최종 답변을 만들 수 있지만, 어떤 source가
 * 최신인지, 어떤 source를 버렸는지, fallback search가 필요했는지는 workflow가 typed state로 보존해야 합니다.
 * `Runner.run()`은 그 state를 문자열 context로 받은 뒤 답변을 생성합니다.
 *
 * 이해 확인 문제:
 * 문제: agent에게 "알아서 최신 근거를 골라"라고만 하면 테스트에서 어떤 점이 어려워지나요?
 * 풀이: 어떤 source가 왜 선택되거나 버려졌는지 구조적으로 확인하기 어렵습니다.
 * 정답: source assessment와 conflict resolution을 검증하기 어렵습니다.
 * 왜 이 문제가 필요한가: Agentic RAG는 reasoning layer의 판단 근거를 관찰 가능하게 만들어야 하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 14의 Agentic RAG는 검색 결과를 그대로 받아들이지 않고 source validation, conflict reconciliation,
 * knowledge gap detection, external tool fallback을 수행합니다. 이 파일은 그 판단을 `SourceAssessment`,
 * `ConflictResolution`, `KnowledgeGapDecision` 타입으로 나누고, 실제 웹 검색 대신 `SearchProvider` seam을 둡니다.
 *
 * 이해 확인 문제:
 * 문제: 오래된 blog와 최신 official policy가 충돌할 때 둘 다 같은 weight로 넣으면 어떤 문제가 생기나요?
 * 풀이: 모델이 오래된 근거와 최신 근거를 같은 수준으로 보아 잘못된 답변을 만들 수 있습니다.
 * 정답: authoritative/current source 우선순위가 사라집니다.
 * 왜 이 문제가 필요한가: Agentic RAG의 핵심은 retrieval 결과를 능동적으로 평가하는 것입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiAgenticRagValidation()`은 retrieved source가 비어 있으면 fallback search를 사용합니다.
 * source가 있으면 `assessSources()`가 최신성, 권위, 선택/폐기 결정을 만들고, `resolveConflicts()`가 선택된
 * source와 충돌 source id를 남깁니다. 마지막으로 `AgenticRagValidationAgent`가 assessment context를 읽고 답합니다.
 *
 * 이해 확인 문제:
 * 문제: fallback search가 사용되었는지 `knowledgeGap`에 남기는 이유는 무엇인가요?
 * 풀이: 내부 knowledge base만으로 답했는지, 외부 검색으로 gap을 보완했는지 구분해야 하기 때문입니다.
 * 정답: knowledge gap 처리 경로를 검증하기 위해서입니다.
 * 왜 이 문제가 필요한가: Agentic RAG는 부족한 정보에 대해 추가 도구를 쓸 수 있어야 합니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 retrieval 결과를 prompt에 그대로 붙이지 않고, 먼저 source를 평가하고 충돌을 정리합니다.
 * TypeScript는 어떤 근거가 선택되었는지와 fallback 사용 여부를 남기고, OpenAI agent는 그 검증된 context만
 * 보고 최종 답변을 생성합니다. 그래서 Chapter 14의 Agentic RAG를 신뢰성 중심의 retrieval workflow로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `selectedSource`와 `conflictResolution`을 result에 같이 두면 무엇을 확인할 수 있나요?
 * 풀이: 최종 답변이 어떤 source를 우선했고 어떤 source를 충돌 근거로 처리했는지 확인할 수 있습니다.
 * 정답: source validation 판단과 최종 답변 근거를 함께 추적할 수 있습니다.
 * 왜 이 문제가 필요한가: Agentic RAG는 단순 검색보다 근거 검증과 조정이 핵심이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: agent 실행 전에 source 판단 state를 명시적으로 만들어야 합니다.
 * - 2단계에서 알아야 할 핵심: Agentic RAG는 validation, conflict resolution, gap fallback을 포함합니다.
 * - 원문이 말하는 핵심: agent가 검색 결과의 품질과 완전성을 능동적으로 평가합니다.
 * - 문제를 통해 확인해야 할 핵심: 선택된 source, 버린 source, fallback 사용 여부가 구조적으로 남아야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./14-knowledge-retrieval-rag/openai-agentic-rag-validation.ts
 */

export type RetrievedSource = {
  id: string;
  title: string;
  text: string;
  url: string;
  publishedYear: number;
  authority: string;
};

export type SearchResult = {
  title: string;
  snippet: string;
  link: string;
};

export type SearchProvider = {
  search: (query: string) => Promise<Array<SearchResult>>;
};

export type SourceAssessmentDecision =
  | "selected_authoritative"
  | "discarded_outdated"
  | "supporting_context"
  | "fallback_search_used";

export type SourceAssessment = {
  sourceId: string;
  authority: string;
  publishedYear: number;
  decision: SourceAssessmentDecision;
  reason: string;
};

export type ConflictResolution = {
  selectedSourceId: string;
  conflictingSourceIds: Array<string>;
  reason: string;
};

export type KnowledgeGapDecision = {
  gapDetected: boolean;
  usedFallbackSearch: boolean;
  reason: string;
};

export type AgenticRagResult = {
  question: string;
  answer: string;
  sourceAssessments: Array<SourceAssessment>;
  selectedSource: RetrievedSource;
  conflictResolution: ConflictResolution;
  knowledgeGap: KnowledgeGapDecision;
  fallbackCitations: Array<string>;
  modelName: string;
};

export type RunAgenticRagValidationOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  fallbackSearchProvider?: SearchProvider;
  question?: string;
  retrievedSources?: Array<RetrievedSource>;
};

const DEFAULT_QUESTION: string = "What is our company's remote work policy?";
const DEFAULT_RETRIEVED_SOURCES: Array<RetrievedSource> = [
  {
    id: "policy-2025",
    title: "Official 2025 Remote Work Policy",
    text: "Remote work is allowed up to three days per week.",
    url: "https://example.com/policy-2025",
    publishedYear: 2025,
    authority: "official_policy",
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
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export const defaultFallbackSearchProvider: SearchProvider = {
  async search(query: string): Promise<Array<SearchResult>> {
    return [
      {
        title: "Local fallback search result",
        snippet: `No external fallback search was called. Query placeholder: ${query}`,
        link: "https://example.com/local-fallback-placeholder",
      },
    ];
  },
};

export function authorityRank(authority: string): number {
  if (authority === "official_policy" || authority === "financial_report") {
    return 3;
  }
  if (authority === "live_search" || authority === "support_ticket") {
    return 2;
  }
  return 1;
}

export function selectBestSource(
  sources: Array<RetrievedSource>,
): RetrievedSource {
  const sortedSources: Array<RetrievedSource> = [...sources].sort(
    (left: RetrievedSource, right: RetrievedSource): number => {
      const authorityDelta: number =
        authorityRank(right.authority) - authorityRank(left.authority);
      if (authorityDelta !== 0) {
        return authorityDelta;
      }
      return right.publishedYear - left.publishedYear;
    },
  );

  const selectedSource: RetrievedSource | undefined = sortedSources[0];
  if (!selectedSource) {
    throw new Error("No retrieved source is available.");
  }
  return selectedSource;
}

export function assessSources(
  sources: Array<RetrievedSource>,
  selectedSource: RetrievedSource,
): Array<SourceAssessment> {
  return sources.map((source: RetrievedSource): SourceAssessment => {
    if (source.id === selectedSource.id) {
      return {
        sourceId: source.id,
        authority: source.authority,
        publishedYear: source.publishedYear,
        decision: "selected_authoritative",
        reason: "This source has the best authority and freshness combination.",
      };
    }

    if (source.publishedYear < selectedSource.publishedYear) {
      return {
        sourceId: source.id,
        authority: source.authority,
        publishedYear: source.publishedYear,
        decision: "discarded_outdated",
        reason: "This source is older than the selected authoritative source.",
      };
    }

    return {
      sourceId: source.id,
      authority: source.authority,
      publishedYear: source.publishedYear,
      decision: "supporting_context",
      reason: "This source can support the answer but is not the primary source.",
    };
  });
}

export function resolveConflicts(input: {
  sources: Array<RetrievedSource>;
  selectedSource: RetrievedSource;
}): ConflictResolution {
  const conflictingSourceIds: Array<string> = input.sources
    .filter(
      (source: RetrievedSource): boolean =>
        source.id !== input.selectedSource.id &&
        source.text.trim() !== input.selectedSource.text.trim(),
    )
    .map((source: RetrievedSource): string => source.id);

  return {
    selectedSourceId: input.selectedSource.id,
    conflictingSourceIds,
    reason:
      conflictingSourceIds.length > 0
        ? "Conflicting sources were reconciled by preferring authority and freshness."
        : "No conflicting sources were found.",
  };
}

export function createAgenticRagValidationAgent(config: CodexOAuthRuntimeConfig): Agent {
  return new Agent({
    name: "AgenticRagValidationAgent",
    model: config.backendModel,
    instructions:
      "Answer using the selected source and source assessments. Mention uncertainty when fallback evidence is thin.",
  });
}

export function fallbackResultsToSources(
  results: Array<SearchResult>,
): Array<RetrievedSource> {
  return results.map(
    (result: SearchResult, index: number): RetrievedSource => ({
      id: `fallback-${index + 1}`,
      title: result.title,
      text: result.snippet,
      url: result.link,
      publishedYear: 2026,
      authority: "live_search",
    }),
  );
}

export function formatAgenticRagContext(input: {
  selectedSource: RetrievedSource;
  sourceAssessments: Array<SourceAssessment>;
  conflictResolution: ConflictResolution;
  knowledgeGap: KnowledgeGapDecision;
  fallbackCitations: Array<string>;
}): string {
  return [
    `Selected source: ${input.selectedSource.id} (${input.selectedSource.authority})`,
    `Selected title: ${input.selectedSource.title}`,
    `Selected text: ${input.selectedSource.text}`,
    `Assessments: ${JSON.stringify(input.sourceAssessments, null, 2)}`,
    `Conflict resolution: ${JSON.stringify(input.conflictResolution, null, 2)}`,
    `Knowledge gap: ${JSON.stringify(input.knowledgeGap, null, 2)}`,
    `Fallback citations: ${input.fallbackCitations.join(", ") || "none"}`,
  ].join("\n\n");
}

export async function runOpenAiAgenticRagValidation(
  options: RunAgenticRagValidationOptions = {},
): Promise<AgenticRagResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const question: string = options.question ?? DEFAULT_QUESTION;
  const fallbackSearchProvider: SearchProvider =
    options.fallbackSearchProvider ?? defaultFallbackSearchProvider;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;

  let retrievedSources: Array<RetrievedSource> =
    options.retrievedSources ?? DEFAULT_RETRIEVED_SOURCES;
  let fallbackCitations: Array<string> = [];
  let knowledgeGap: KnowledgeGapDecision = {
    gapDetected: retrievedSources.length === 0,
    usedFallbackSearch: false,
    reason: "Retrieved sources were available.",
  };

  if (retrievedSources.length === 0) {
    const fallbackResults: Array<SearchResult> =
      await fallbackSearchProvider.search(question);
    retrievedSources = fallbackResultsToSources(fallbackResults);
    fallbackCitations = fallbackResults.map(
      (result: SearchResult): string => result.link,
    );
    knowledgeGap = {
      gapDetected: true,
      usedFallbackSearch: true,
      reason: "fallback_search_used because the initial knowledge base returned no sources.",
    };
  }

  const selectedSource: RetrievedSource = selectBestSource(retrievedSources);
  let sourceAssessments: Array<SourceAssessment> = assessSources(
    retrievedSources,
    selectedSource,
  );
  if (knowledgeGap.usedFallbackSearch) {
    sourceAssessments = sourceAssessments.map(
      (assessment: SourceAssessment): SourceAssessment => ({
        ...assessment,
        decision: "fallback_search_used",
        reason: "fallback_search_used to close an initial knowledge gap.",
      }),
    );
  }

  const conflictResolution: ConflictResolution = resolveConflicts({
    sources: retrievedSources,
    selectedSource,
  });
  const agent: Agent = createAgenticRagValidationAgent(runtimeConfig);
  const input: string = `Question:\n${question}\n\n${formatAgenticRagContext({
    selectedSource,
    sourceAssessments,
    conflictResolution,
    knowledgeGap,
    fallbackCitations,
  })}`;
  const runResult: AgentRunResult = await runner.run(agent, input, {
    maxTurns: 1,
  });
  const answer: string = toTextOutput(runResult.finalOutput).trim();
  if (!answer) {
    throw new Error(`${agent.name} returned empty output.`);
  }

  return {
    question,
    answer,
    sourceAssessments,
    selectedSource,
    conflictResolution,
    knowledgeGap,
    fallbackCitations,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiAgenticRagValidation()
    .then((result: AgenticRagResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
