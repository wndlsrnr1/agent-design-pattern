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
 * 이 파일을 읽는 법: 14장 Knowledge Retrieval (RAG)의 "검색으로 근거를 붙인 답변"을
 * OpenAI Agents SDK의 `Agent`, `Runner.run()`, 검색 provider seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 답변 역할과 instructions를 가진 실행 단위이고, `Runner.run()`은
 * 그 agent에게 문자열 입력을 전달해 `finalOutput`을 받는 실행 루프입니다. 검색 결과는 SDK가 자동으로
 * 읽는 전역 상태가 아니므로 workflow가 검색 결과를 model-visible input으로 만들어야 합니다.
 *
 * 이해 확인 문제:
 * 문제: `SearchProvider.search()`가 돌려준 결과를 local variable에만 두면 agent가 그 내용을 볼 수 있나요?
 * 풀이: 볼 수 없습니다. `Runner.run()`에 전달되는 input 문자열에 넣어야 모델 입력이 됩니다.
 * 정답: 볼 수 없습니다.
 * 왜 이 문제가 필요한가: RAG에서 retrieval state와 model input의 경계를 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 14의 Google Search 기반 RAG는 최신 외부 정보를 검색한 뒤 답변을 그 결과에 grounded하게 만듭니다.
 * 이 파일은 실제 Google Search API 대신 `SearchProvider` interface를 사용합니다. 테스트는 fake provider를
 * 넣어 검색 query, context formatting, citation 추적을 네트워크 없이 검증합니다. 실제 모델 호출은
 * 공유 Codex OAuth runner가 `AgentRunner` seam 뒤에서 수행합니다.
 *
 * 이해 확인 문제:
 * 문제: citation을 result에 별도 배열로 남기는 이유는 무엇인가요?
 * 풀이: 답변 문자열만으로는 어떤 검색 결과가 근거였는지 구조적으로 검증하기 어렵기 때문입니다.
 * 정답: 근거 URL을 관찰 가능한 계약으로 만들기 위해서입니다.
 * 왜 이 문제가 필요한가: RAG의 신뢰성은 답변뿐 아니라 출처 추적에서 생기기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiSearchGroundedRag()`는 질문을 받고 `SearchProvider.search()`로 검색 결과를 가져옵니다.
 * `formatSearchContext()`는 title, snippet, link를 하나의 context 문자열로 만들고, `SearchGroundedRagAgent`는
 * 그 context와 사용자 질문을 함께 받아 최종 답변을 생성합니다. 결과에는 answer, retrievedSources, citations가 남습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 실제 웹 검색이 반드시 필요하지 않은 이유는 무엇인가요?
 * 풀이: 학습 대상은 외부 API 품질이 아니라 retrieval 결과를 OpenAI agent input과 citation으로 연결하는 배선입니다.
 * 정답: 검색 provider seam을 fake로 바꿔도 RAG workflow 계약을 검증할 수 있기 때문입니다.
 * 왜 이 문제가 필요한가: 외부 통합과 pattern 학습 코드를 분리하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 "검색한다"와 "답변한다"를 하나의 prompt에 숨기지 않습니다. TypeScript가 검색 query,
 * retrieved source, citation을 명시적으로 관리하고, OpenAI `Agent`는 제공된 context를 바탕으로 답변을 씁니다.
 * 그래서 학습자는 Chapter 14의 RAG가 검색 결과를 prompt에 덧붙이는 augmentation 단계와 출처 추적을 함께 가진다는
 * 점을 코드와 테스트에서 확인할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `retrievedSources`와 `citations`가 result에 함께 있는 이유는 무엇인가요?
 * 풀이: 하나는 검색 내용 전체의 근거이고, 다른 하나는 답변 검증에 필요한 URL 목록입니다.
 * 정답: retrieval evidence와 citation evidence를 구조적으로 남기기 위해서입니다.
 * 왜 이 문제가 필요한가: RAG는 최종 답변만이 아니라 근거 흐름까지 학습해야 하는 패턴이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Runner.run()`에 들어간 문자열만 모델이 직접 볼 수 있습니다.
 * - 2단계에서 알아야 할 핵심: 검색 provider seam은 실제 검색 API 없이 RAG 배선을 검증하게 합니다.
 * - 원문이 말하는 핵심: 외부 정보를 검색해 답변을 최신 근거에 grounded합니다.
 * - 문제를 통해 확인해야 할 핵심: 검색 결과, model input, citation을 분리해 추적해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./14-knowledge-retrieval-rag/openai-search-grounded-rag.ts
 */

export type SearchResult = {
  title: string;
  snippet: string;
  link: string;
};

export type SearchProvider = {
  search: (query: string) => Promise<Array<SearchResult>>;
};

export type RetrievedSource = {
  title: string;
  excerpt: string;
  url: string;
};

export type SearchGroundedRagResult = {
  question: string;
  answer: string;
  retrievedSources: Array<RetrievedSource>;
  citations: Array<string>;
  modelName: string;
};

export type RunSearchGroundedRagOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  searchProvider?: SearchProvider;
  question?: string;
};

const DEFAULT_QUESTION: string = "What is the latest remote work policy?";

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
        title: "Local RAG teaching result",
        snippet: `No external search was called. Query placeholder: ${query}`,
        link: "https://example.com/local-rag-placeholder",
      },
    ];
  },
};

export function createSearchGroundedRagAgent(
  config: CodexOAuthRuntimeConfig,
): Agent {
  return new Agent({
    name: "SearchGroundedRagAgent",
    model: config.backendModel,
    instructions:
      "Answer using only the provided retrieved sources. Keep the answer concise and do not invent citations.",
  });
}

export function mapRetrievedSources(
  results: Array<SearchResult>,
): Array<RetrievedSource> {
  return results.map(
    (result: SearchResult): RetrievedSource => ({
      title: result.title,
      excerpt: result.snippet,
      url: result.link,
    }),
  );
}

export function formatRetrievedSources(
  sources: Array<RetrievedSource>,
): string {
  if (sources.length === 0) {
    return "No retrieved sources were found.";
  }

  return sources
    .map(
      (source: RetrievedSource, index: number): string =>
        `[${index + 1}] ${source.title}\n${source.excerpt}\nURL: ${source.url}`,
    )
    .join("\n\n");
}

export async function runOpenAiSearchGroundedRag(
  options: RunSearchGroundedRagOptions = {},
): Promise<SearchGroundedRagResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const question: string = options.question ?? DEFAULT_QUESTION;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const searchProvider: SearchProvider =
    options.searchProvider ?? defaultSearchProvider;

  const searchResults: Array<SearchResult> = await searchProvider.search(question);
  const retrievedSources: Array<RetrievedSource> =
    mapRetrievedSources(searchResults);
  const agent: Agent = createSearchGroundedRagAgent(runtimeConfig);
  const input: string = `Retrieved sources:\n${formatRetrievedSources(
    retrievedSources,
  )}\n\nUser question:\n${question}`;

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
    retrievedSources,
    citations: retrievedSources.map((source: RetrievedSource): string => source.url),
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiSearchGroundedRag()
    .then((result: SearchGroundedRagResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
