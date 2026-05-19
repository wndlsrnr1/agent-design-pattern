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
 * 이 파일을 읽는 법: 17장 Reasoning Techniques의 Deep Research와 Scaling Inference Law를
 * OpenAI Agents SDK의 synthesis agent, search client seam, search budget으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * `Runner.run()` 한 번은 agent 실행 한 번입니다. Deep Research처럼 여러 검색과 재질문이 필요한 workflow는
 * SDK 호출 하나에 모든 과정을 숨기기보다, 검색 예산과 각 round의 결과를 TypeScript state에 남겨야 합니다.
 * inference scaling은 더 큰 모델만 쓰는 문제가 아니라, 추론 중 더 많은 후보, 검색, 검토 단계를 배정하는 선택입니다.
 *
 * 이해 확인 문제:
 * 문제: searchBudget을 늘리는 것은 반드시 더 큰 모델을 고르는 것과 같은 뜻인가요?
 * 풀이: 아닙니다. 같은 모델이라도 검색 round와 synthesis 입력을 늘릴 수 있습니다.
 * 정답: 같은 뜻이 아닙니다.
 * 왜 이 문제가 필요한가: Scaling Inference Law를 모델 크기 선택으로만 좁히지 않기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 17의 Deep Research는 initial exploration, reasoning/refinement, follow-up inquiry, final synthesis로
 * 설명됩니다. 이 파일은 `SearchClient` seam으로 검색을 주입하고, `searchBudget`만큼 query를 만들며,
 * 마지막에 `DeepResearchSynthesisAgent`에게 search log를 넘겨 보고서를 작성하게 합니다.
 *
 * 이해 확인 문제:
 * 문제: SearchClient seam을 두면 어떤 테스트가 가능해지나요?
 * 풀이: 실제 웹 검색 없이 어떤 query가 몇 번 실행됐고 synthesis 입력에 들어갔는지 검증할 수 있습니다.
 * 정답: 네트워크 없는 검색 흐름 검증입니다.
 * 왜 이 문제가 필요한가: agentic research workflow는 외부 검색을 직접 호출하지 않아도 계약을 테스트할 수 있어야 합니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiDeepResearchInferenceScaling()`은 첫 query로 검색하고, 남은 budget 동안 이전 결과에서 follow-up query를
 * 만들어 추가 검색합니다. 모든 search round를 모은 뒤 synthesis agent에 `Search budget used`와 evidence log를 넣어
 * 최종 보고서를 받습니다.
 *
 * 이해 확인 문제:
 * 문제: final report를 만들기 전에 searchRounds를 결과에 남기는 이유는 무엇인가요?
 * 풀이: 어떤 검색 예산을 어떻게 썼는지 추적할 수 있어야 inference-time compute 선택을 학습할 수 있습니다.
 * 정답: 검색 예산 사용 증거를 보존하기 위해서입니다.
 * 왜 이 문제가 필요한가: Deep Research의 핵심은 긴 조사 과정의 증거와 종합을 함께 보는 것이기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 Deep Research를 "시간을 오래 쓰는 답변"이 아니라 budgeted search와 synthesis의 조합으로 보여줍니다.
 * TypeScript는 검색 예산, follow-up query, evidence log를 관리하고, Agent는 축적된 근거를 사용자용 보고서로 바꿉니다.
 * 그래서 inference scaling은 결과 품질을 높이기 위한 추가 계산을 어디에 썼는지 읽을 수 있는 설계가 됩니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 inference-time compute의 흔적은 어디에 남나요?
 * 풀이: `searchBudget`, `searchRounds`, synthesis input의 `Search budget used`에 남습니다.
 * 정답: budget과 searchRounds state에 남습니다.
 * 왜 이 문제가 필요한가: 추론 확장은 보이지 않는 비용이 아니라 추적 가능한 workflow 선택이어야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Deep Research는 여러 검색 round와 synthesis agent 실행으로 구성됩니다.
 * - 2단계에서 알아야 할 핵심: SearchClient seam과 searchBudget이 네트워크 없는 검증 지점입니다.
 * - 원문이 말하는 핵심: 더 많은 inference-time step은 복잡한 조사 품질을 높일 수 있습니다.
 * - 문제를 통해 확인해야 할 핵심: searchRounds를 남겨야 예산 사용과 최종 종합의 근거를 추적할 수 있습니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./17-reasoning-techniques/openai-deep-research-inference-scaling.ts
 */

export type SearchClient = {
  search: (query: string) => Promise<Array<string>>;
};

export type SearchRound = {
  round: number;
  query: string;
  results: Array<string>;
};

export type DeepResearchInferenceScalingResult = {
  query: string;
  searchBudget: number;
  searchRounds: Array<SearchRound>;
  finalReport: string;
  modelName: string;
};

export type RunDeepResearchInferenceScalingOptions = {
  query?: string;
  searchBudget?: number;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  searchClient?: SearchClient;
};

const DEFAULT_QUERY: string =
  "Compare Chain-of-Thought and ReAct for a research agent.";

export const defaultSearchClient: SearchClient = {
  async search(query: string): Promise<Array<string>> {
    return [`Simulated search result for: ${query}`];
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

export function buildFollowUpQuery(
  originalQuery: string,
  round: number,
  previousResults: Array<SearchRound>,
): string {
  const latestEvidence: string =
    previousResults.at(-1)?.results[0] ?? "no prior evidence";
  return [
    originalQuery,
    `follow-up round ${round}`,
    `gap to investigate from previous evidence: ${latestEvidence}`,
  ].join(" | ");
}

export function buildSynthesisPrompt(
  query: string,
  searchBudget: number,
  searchRounds: Array<SearchRound>,
): string {
  const evidenceLog: string = searchRounds
    .map(
      (round: SearchRound): string =>
        [
          `Round ${round.round}`,
          `Query: ${round.query}`,
          `Results: ${round.results.join(" / ")}`,
        ].join("\n"),
    )
    .join("\n\n");

  return [
    "Synthesize a Deep Research style report from the search evidence.",
    `Original query: ${query}`,
    `Search budget used: ${searchBudget}`,
    "",
    "Evidence log:",
    evidenceLog,
    "",
    "Return a concise report with answer, uncertainty, and next checks.",
  ].join("\n");
}

export async function runOpenAiDeepResearchInferenceScaling(
  options: RunDeepResearchInferenceScalingOptions = {},
): Promise<DeepResearchInferenceScalingResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const searchClient: SearchClient =
    options.searchClient ?? defaultSearchClient;
  const query: string = options.query?.trim() || DEFAULT_QUERY;
  const searchBudget: number = Math.max(1, options.searchBudget ?? 3);
  const searchRounds: Array<SearchRound> = [];

  for (let round = 1; round <= searchBudget; round += 1) {
    const roundQuery: string =
      round === 1 ? query : buildFollowUpQuery(query, round, searchRounds);
    const results: Array<string> = await searchClient.search(roundQuery);
    searchRounds.push({
      round,
      query: roundQuery,
      results,
    });
  }

  const synthesisAgent: Agent = new Agent({
    name: "DeepResearchSynthesisAgent",
    model: config.backendModel,
    instructions:
      "Synthesize multiple search rounds into a concise research report with uncertainty.",
  });

  const runResult: AgentRunResult = await runner.run(
    synthesisAgent,
    buildSynthesisPrompt(query, searchBudget, searchRounds),
    { maxTurns: 4 },
  );
  const finalReport: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalReport) {
    throw new Error("DeepResearchSynthesisAgent returned empty output.");
  }

  return {
    query,
    searchBudget,
    searchRounds,
    finalReport,
    modelName: config.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiDeepResearchInferenceScaling()
    .then((result: DeepResearchInferenceScalingResult): void => {
      console.log(result.finalReport);
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
