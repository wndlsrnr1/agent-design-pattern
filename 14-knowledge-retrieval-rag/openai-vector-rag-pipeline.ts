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
 * 이 파일을 읽는 법: 14장 Knowledge Retrieval (RAG)의 "문서 chunking, embedding, vector retrieval,
 * grounded answer" 흐름을 OpenAI Agents SDK의 `Agent`, `Runner.run()`, in-memory vector store seam으로
 * 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Agent`는 최종 답변 생성을 맡지만, 문서를 나누고 embedding을 만들고 top-k chunk를
 * 고르는 일은 이 TypeScript workflow가 명시적으로 수행합니다. `Runner.run()`은 이미 고른 context를 받아
 * 답변을 생성할 뿐, local vector store 안의 chunk를 자동으로 탐색하지 않습니다.
 *
 * 이해 확인 문제:
 * 문제: vector store에 chunk를 저장하면 OpenAI agent가 자동으로 그 chunk를 검색하나요?
 * 풀이: 아닙니다. workflow가 query embedding을 만들고 store에 검색을 요청한 뒤 결과를 input에 넣어야 합니다.
 * 정답: 자동 검색하지 않습니다.
 * 왜 이 문제가 필요한가: RAG pipeline에서 retrieval 단계와 generation 단계를 분리해 보기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 14의 LangChain 예제는 문서를 chunk로 나누고, embedding을 만들어 vector DB에 저장한 뒤, 관련 chunk를
 * prompt context로 붙입니다. 이 파일은 실제 Weaviate나 OpenAI Embeddings 호출 대신 `EmbeddingProvider`와
 * `VectorStore` interface를 사용합니다. 테스트는 deterministic fake embedding으로 top-k retrieval을 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: `topK`를 result와 test에서 확인하는 이유는 무엇인가요?
 * 풀이: RAG는 모든 문서를 넣는 것이 아니라 질문과 가장 관련 있는 작은 chunk만 context로 보내야 하기 때문입니다.
 * 정답: retrieval 범위가 의도대로 제한되는지 확인하기 위해서입니다.
 * 왜 이 문제가 필요한가: chunking과 retrieval 품질이 RAG 답변 품질을 좌우하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiVectorRagPipeline()`은 입력 문서를 `chunkDocuments()`로 쪼개고 각 chunk를 embedding합니다.
 * `VectorStore.add()`로 chunk와 vector를 저장한 뒤, 질문 embedding으로 `VectorStore.search()`를 호출합니다.
 * 검색된 `RetrievalMatch`만 `VectorRagAnswerAgent`의 입력에 넣고 최종 answer를 받습니다.
 *
 * 이해 확인 문제:
 * 문제: 테스트에서 economy chunk가 prompt에 들어가지 않는지 확인하는 이유는 무엇인가요?
 * 풀이: 질문이 Justice Breyer에 관한 것이므로 관련 없는 chunk가 context에 섞이면 모델 답변을 흐릴 수 있습니다.
 * 정답: top-k retrieval이 관련 chunk만 선택했는지 검증하기 위해서입니다.
 * 왜 이 문제가 필요한가: RAG 실패의 흔한 원인이 부정확한 context selection이기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제는 vector RAG를 "모델에게 긴 문서를 던지는 코드"가 아니라 preprocessing, indexing, retrieval,
 * generation이 이어지는 workflow로 보여줍니다. OpenAI agent는 검색된 context를 읽고 답변하는 역할에 집중하고,
 * TypeScript는 chunk와 score를 result에 남겨 retrieval이 왜 그렇게 되었는지 검증 가능하게 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: `matches`를 최종 result에 포함하면 무엇을 학습할 수 있나요?
 * 풀이: 어떤 chunk가 어떤 score로 선택되었는지 확인해 답변 근거와 retrieval 품질을 함께 볼 수 있습니다.
 * 정답: 답변에 사용된 chunk evidence를 추적할 수 있습니다.
 * 왜 이 문제가 필요한가: RAG 학습에서는 최종 문장보다 retrieval 근거가 더 중요한 경우가 많기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: agent는 vector store를 자동 검색하지 않으며 context를 명시적으로 받아야 합니다.
 * - 2단계에서 알아야 할 핵심: chunking, embedding, top-k retrieval은 generation 전에 실행되는 별도 단계입니다.
 * - 원문이 말하는 핵심: 큰 문서를 작은 chunk로 나누고 의미 기반 검색으로 관련 정보를 찾습니다.
 * - 문제를 통해 확인해야 할 핵심: 관련 chunk만 model-visible context로 들어가는지 검증해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./14-knowledge-retrieval-rag/openai-vector-rag-pipeline.ts
 */

export type SourceDocument = {
  id: string;
  text: string;
  source: string;
};

export type DocumentChunk = {
  id: string;
  documentId: string;
  source: string;
  text: string;
  index: number;
};

export type EmbeddingProvider = {
  embed: (text: string) => Promise<Array<number>>;
};

export type RetrievalMatch = {
  chunk: DocumentChunk;
  score: number;
};

export type VectorStore = {
  add: (chunk: DocumentChunk, embedding: Array<number>) => Promise<void>;
  search: (embedding: Array<number>, topK: number) => Promise<Array<RetrievalMatch>>;
};

export type InMemoryVectorStore = VectorStore & {
  storedChunks: Array<DocumentChunk>;
};

export type VectorRagPipelineResult = {
  question: string;
  chunks: Array<DocumentChunk>;
  matches: Array<RetrievalMatch>;
  answer: string;
  modelName: string;
};

export type RunVectorRagPipelineOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  embeddingProvider?: EmbeddingProvider;
  vectorStore?: VectorStore;
  question?: string;
  documents?: Array<SourceDocument>;
  chunkSize?: number;
  chunkOverlap?: number;
  topK?: number;
};

const DEFAULT_QUESTION: string =
  "What did the president say about Justice Breyer?";
const DEFAULT_DOCUMENTS: Array<SourceDocument> = [
  {
    id: "state-of-the-union",
    source: "state-of-the-union.txt",
    text:
      "Justice Breyer was thanked for his service.\n\nThe economy showed signs of recovery.",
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

export const simpleEmbeddingProvider: EmbeddingProvider = {
  async embed(text: string): Promise<Array<number>> {
    const lowerText: string = text.toLowerCase();
    return [
      lowerText.includes("justice") ? 1 : 0,
      lowerText.includes("policy") ? 1 : 0,
      lowerText.includes("economy") ? 1 : 0,
      Math.min(text.length / 1000, 1),
    ];
  },
};

export function createInMemoryVectorStore(): InMemoryVectorStore {
  const entries: Array<{ chunk: DocumentChunk; embedding: Array<number> }> = [];

  return {
    get storedChunks(): Array<DocumentChunk> {
      return entries.map((entry: { chunk: DocumentChunk }): DocumentChunk => entry.chunk);
    },
    async add(chunk: DocumentChunk, embedding: Array<number>): Promise<void> {
      entries.push({ chunk, embedding });
    },
    async search(
      embedding: Array<number>,
      topK: number,
    ): Promise<Array<RetrievalMatch>> {
      return entries
        .map(
          (entry: { chunk: DocumentChunk; embedding: Array<number> }): RetrievalMatch => ({
            chunk: entry.chunk,
            score: dotProduct(entry.embedding, embedding),
          }),
        )
        .sort(
          (left: RetrievalMatch, right: RetrievalMatch): number =>
            right.score - left.score,
        )
        .slice(0, topK);
    },
  };
}

export function dotProduct(left: Array<number>, right: Array<number>): number {
  const length: number = Math.min(left.length, right.length);
  let score = 0;
  for (let index = 0; index < length; index += 1) {
    score += (left[index] ?? 0) * (right[index] ?? 0);
  }
  return score;
}

export function chunkDocuments(input: {
  documents: Array<SourceDocument>;
  chunkSize: number;
  chunkOverlap: number;
}): Array<DocumentChunk> {
  const chunks: Array<DocumentChunk> = [];
  for (const document of input.documents) {
    const paragraphs: Array<string> = document.text
      .split(/\n\s*\n/)
      .map((paragraph: string): string => paragraph.trim())
      .filter(Boolean);

    for (const paragraph of paragraphs) {
      let start = 0;
      let index = chunks.filter(
        (chunk: DocumentChunk): boolean => chunk.documentId === document.id,
      ).length;
      while (start < paragraph.length) {
        const text: string = paragraph.slice(start, start + input.chunkSize).trim();
        if (text) {
          chunks.push({
            id: `${document.id}-chunk-${index}`,
            documentId: document.id,
            source: document.source,
            text,
            index,
          });
          index += 1;
        }

        const nextStart: number = start + input.chunkSize - input.chunkOverlap;
        if (nextStart <= start) {
          break;
        }
        start = nextStart;
      }
    }
  }
  return chunks;
}

export function createVectorRagAnswerAgent(config: CodexOAuthRuntimeConfig): Agent {
  return new Agent({
    name: "VectorRagAnswerAgent",
    model: config.backendModel,
    instructions:
      "Answer the question using only the retrieved document chunks. Keep citations implicit in the provided context.",
  });
}

export function formatMatches(matches: Array<RetrievalMatch>): string {
  return matches
    .map(
      (match: RetrievalMatch, index: number): string =>
        `[${index + 1}] source=${match.chunk.source} score=${match.score.toFixed(
          3,
        )}\n${match.chunk.text}`,
    )
    .join("\n\n");
}

export async function runOpenAiVectorRagPipeline(
  options: RunVectorRagPipelineOptions = {},
): Promise<VectorRagPipelineResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const question: string = options.question ?? DEFAULT_QUESTION;
  const documents: Array<SourceDocument> = options.documents ?? DEFAULT_DOCUMENTS;
  const chunkSize: number = options.chunkSize ?? 500;
  const chunkOverlap: number = options.chunkOverlap ?? 50;
  const topK: number = options.topK ?? 3;
  const embeddingProvider: EmbeddingProvider =
    options.embeddingProvider ?? simpleEmbeddingProvider;
  const vectorStore: VectorStore =
    options.vectorStore ?? createInMemoryVectorStore();
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;

  const chunks: Array<DocumentChunk> = chunkDocuments({
    documents,
    chunkSize,
    chunkOverlap,
  });
  for (const chunk of chunks) {
    await vectorStore.add(chunk, await embeddingProvider.embed(chunk.text));
  }

  const questionEmbedding: Array<number> = await embeddingProvider.embed(question);
  const matches: Array<RetrievalMatch> = await vectorStore.search(
    questionEmbedding,
    topK,
  );
  const agent: Agent = createVectorRagAnswerAgent(runtimeConfig);
  const input: string = `Retrieved chunks:\n${formatMatches(
    matches,
  )}\n\nQuestion:\n${question}`;
  const runResult: AgentRunResult = await runner.run(agent, input, {
    maxTurns: 1,
  });
  const answer: string = toTextOutput(runResult.finalOutput).trim();
  if (!answer) {
    throw new Error(`${agent.name} returned empty output.`);
  }

  return {
    question,
    chunks,
    matches,
    answer,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiVectorRagPipeline()
    .then((result: VectorRagPipelineResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
