import {
  Agent,
  tool,
  type FunctionTool,
} from "@openai/agents";
import { z } from "zod";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 8장 Memory Management의 long-term memory를 OpenAI Agents SDK의
 * recall tool과 교체 가능한 memory store 인터페이스로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `tool()`은 모델이 필요할 때 호출할 수 있는 외부 능력을 agent loop에 붙입니다.
 * tool은 zod parameters로 입력 schema를 만들고, execute 함수에서 실제 TypeScript 코드를 실행합니다.
 * `Runner.run()`은 agent가 tool 호출이 필요하다고 판단하면 tool 결과를 다시 모델 흐름에 연결하고,
 * 최종적으로 `finalOutput`을 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: 장기 메모리 검색을 agent가 직접 수행하게 하려면 어떤 SDK 연결점이 필요할까요?
 * 풀이: 모델 자체는 저장소 API를 모릅니다. `tool()`로 검색 함수를 agent에게 연결해야 합니다.
 * 정답: 검색 store를 호출하는 `tool()`입니다.
 * 왜 이 문제가 필요한가: long-term memory recall이 단순한 배열 조회가 아니라 agent loop에 연결된
 * tool wiring임을 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 원문의 ADK `MemoryService`와 LangGraph store는 session 밖의 지식을 `put`하고 query로 `search`합니다.
 * 이 파일은 그 책임을 `LongTermMemoryStore` 인터페이스로 분리합니다. `createRecallMemoryTool()`은
 * store의 `search`를 `recall_memory` tool로 감싸고, workflow는 검색 결과를 agent input에도
 * 직접 넣어 "검색된 장기 기억이 현재 short-term context에 들어오는 순간"을 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: memory store에 저장된 record를 검색했지만 agent input이나 tool result에 넣지 않으면
 * 모델이 그 내용을 활용할 수 있나요?
 * 풀이: 모델은 현재 run의 input과 tool result로 전달된 텍스트만 볼 수 있습니다.
 * 정답: 활용할 수 없습니다.
 * 왜 이 문제가 필요한가: long-term memory는 저장보다 recall과 context 통합이 더 중요하다는 점을
 * 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 공개 타입 `MemoryRecord`, `MemorySearchResult`, `LongTermMemoryStore`는 namespace별 장기 지식의
 * 저장/검색 계약입니다. `InMemoryLongTermMemoryStore`는 학습용 구현체이고, namespace가 같은 record만
 * query와 비교해 score 순서로 반환합니다. `runOpenAiLongTermMemory()`는 seed memory를 저장하고,
 * 먼저 store를 검색해 memory block을 만들고, `recall_memory` tool을 가진 `LongTermMemoryAgent`를
 * `runner.run()`으로 실행합니다.
 *
 * 이해 확인 문제:
 * 문제: namespace를 비교하지 않고 검색하면 어떤 문제가 생기나요?
 * 풀이: 다른 사용자나 다른 앱 범위의 memory가 섞일 수 있습니다.
 * 정답: 잘못된 개인화와 memory 경계 침범이 생깁니다.
 * 왜 이 문제가 필요한가: 장기 메모리 검색에서 namespace가 privacy와 정확도의 기본 경계임을
 * 이해하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 long-term memory는 오래 저장되는 지식이면서 검색 가능한 지식입니다. OpenAI Agents SDK로
 * 옮기면 store 자체는 SDK 바깥의 TypeScript 인터페이스이고, agent가 그 지식을 사용하게 하는 지점은
 * `tool()`과 `Runner.run()` input 구성입니다. 이 파일은 store 교체 가능성, recall tool, 검색 결과의
 * 현재 context 주입을 한 흐름으로 묶어 RAG와 MemoryService의 핵심을 학습용으로 드러냅니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 in-memory store를 vector DB로 바꿔도 유지되어야 할 계약은 무엇인가요?
 * 풀이: 저장은 `put`, 검색은 `search`로 하고, 검색 결과는 현재 agent 실행에 전달되어야 합니다.
 * 정답: `LongTermMemoryStore`의 `put`/`search` 계약과 recalled memory를 input/tool result로 연결하는 흐름입니다.
 * 왜 이 문제가 필요한가: 특정 저장소 제품보다 OpenAI workflow에 연결되는 인터페이스가 핵심임을
 * 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `tool()`은 agent가 외부 검색 코드를 호출하게 하는 SDK 연결점입니다.
 * - 2단계에서 알아야 할 핵심: 장기 메모리는 `put`/`search` store와 recall tool로 분리됩니다.
 * - 원문이 말하는 핵심: 검색된 장기 기억은 현재 context에 통합되어야 쓸 수 있습니다.
 * - 문제를 통해 확인해야 할 핵심: namespace 경계와 recalled memory 주입이 장기 메모리의 핵심입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./08-memory-management/openai-long-term-memory.ts
 */

const DEFAULT_QUESTION: string =
  "How should you explain memory management to this user?";
const DEFAULT_NAMESPACE: Array<string> = ["learner", "memory-management"];

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** 장기 메모리에 저장되는 최소 지식 단위입니다. namespace는 사용자/앱 범위를 분리합니다. */
export type MemoryRecord = {
  namespace: Array<string>;
  key: string;
  text: string;
  metadata?: Record<string, string>;
};

/** 검색 결과는 원본 record와 query 관련도를 함께 돌려줍니다. */
export type MemorySearchResult = {
  record: MemoryRecord;
  score: number;
};

/** ADK MemoryService와 LangGraph store의 핵심 put/search 계약만 학습용으로 추린 인터페이스입니다. */
export type LongTermMemoryStore = {
  put: (record: MemoryRecord) => Promise<void>;
  search: (
    namespace: Array<string>,
    query: string,
    limit?: number,
  ) => Promise<Array<MemorySearchResult>>;
};

/** long-term memory workflow가 학습자에게 보여주는 검색 결과와 최종 답변입니다. */
export type LongTermMemoryResult = {
  question: string;
  namespace: Array<string>;
  recalledMemories: Array<MemoryRecord>;
  answer: string;
  modelName: string;
};

export type LongTermMemoryStoreState = {
  namespace: Array<string>;
  keys: Array<string>;
};

export type LongTermMemoryLogPayload = {
  keys?: Array<string>;
  seeded?: number;
  query?: string;
  topK?: number;
  scores?: Array<{ key: string; score: number }>;
  agent?: string;
  question?: string;
  recalledKeys?: Array<string>;
  text?: string;
};

/** long-term memory workflow의 request, response, 저장소 상태를 짧게 보여주는 이벤트입니다. */
export type LongTermMemoryLogEvent = {
  step: "store_seed" | "store_search" | "agent_run";
  request: LongTermMemoryLogPayload;
  response: LongTermMemoryLogPayload;
  storeState: LongTermMemoryStoreState;
};

/** 질문, memory store, seed data, Codex 설정, 테스트용 runner와 즉시 로그 hook을 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunLongTermMemoryOptions = {
  question?: string;
  namespace?: Array<string>;
  seedMemories?: Array<MemoryRecord>;
  store?: LongTermMemoryStore;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  topK?: number;
  onLog?: (event: LongTermMemoryLogEvent) => void;
};

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 CLI에 보여줄 수 있게 텍스트로 바꿉니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 예제가 실행되지 않게 합니다. */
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

/** CLI 실행 중 생긴 오류를 학습자가 읽기 쉬운 한 줄 메시지로 보여줍니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

function namespaceKey(namespace: Array<string>): string {
  return namespace.join("/");
}

function tokenize(text: string): Array<string> {
  return text
    .toLowerCase()
    .split(/[^a-z0-9가-힣]+/u)
    .map((token: string): string => token.trim())
    .filter((token: string): boolean => token.length > 0);
}

function scoreMemory(record: MemoryRecord, query: string): number {
  const queryTokens: Array<string> = tokenize(query);
  const memoryText: string = `${record.key} ${record.text}`.toLowerCase();
  const memoryTokens: Set<string> = new Set(tokenize(memoryText));
  let score = 0;
  for (const token of queryTokens) {
    if (memoryTokens.has(token) || memoryText.includes(token)) {
      score += 1;
    }
  }
  return score;
}

function memoryKeys(records: Array<MemoryRecord>): Array<string> {
  return records.map((record: MemoryRecord): string => record.key);
}

function searchScores(
  results: Array<MemorySearchResult>,
): Array<{ key: string; score: number }> {
  return results.map(
    (result: MemorySearchResult): { key: string; score: number } => ({
      key: result.record.key,
      score: result.score,
    }),
  );
}

function formatKeys(keys: Array<string> | undefined): string {
  return keys && keys.length > 0 ? keys.join(",") : "-";
}

function formatScores(
  scores: Array<{ key: string; score: number }> | undefined,
): string {
  return scores && scores.length > 0
    ? scores.map((score): string => `${score.key}(${score.score})`).join(",")
    : "-";
}

/** 외부 DB 대신 process memory에 저장하는 학습용 long-term memory store입니다. */
export class InMemoryLongTermMemoryStore implements LongTermMemoryStore {
  readonly #recordsByNamespace: Map<string, Array<MemoryRecord>>;

  constructor(initialRecords: Array<MemoryRecord> = []) {
    this.#recordsByNamespace = new Map<string, Array<MemoryRecord>>();
    for (const record of initialRecords) {
      const key: string = namespaceKey(record.namespace);
      const records: Array<MemoryRecord> =
        this.#recordsByNamespace.get(key) ?? [];
      records.push({ ...record, namespace: [...record.namespace] });
      this.#recordsByNamespace.set(key, records);
    }
  }

  async put(record: MemoryRecord): Promise<void> {
    const key: string = namespaceKey(record.namespace);
    const records: Array<MemoryRecord> =
      this.#recordsByNamespace.get(key) ?? [];
    const nextRecord: MemoryRecord = {
      ...record,
      namespace: [...record.namespace],
      metadata: record.metadata ? { ...record.metadata } : undefined,
    };
    const existingIndex: number = records.findIndex(
      (stored: MemoryRecord): boolean => stored.key === record.key,
    );
    if (existingIndex >= 0) {
      records[existingIndex] = nextRecord;
    } else {
      records.push(nextRecord);
    }
    this.#recordsByNamespace.set(key, records);
  }

  async search(
    namespace: Array<string>,
    query: string,
    limit = 3,
  ): Promise<Array<MemorySearchResult>> {
    const records: Array<MemoryRecord> =
      this.#recordsByNamespace.get(namespaceKey(namespace)) ?? [];
    const normalizedLimit: number = Math.max(0, Math.floor(limit));
    const results: Array<MemorySearchResult> = records
      .map(
        (record: MemoryRecord): MemorySearchResult => ({
          record: {
            ...record,
            namespace: [...record.namespace],
            metadata: record.metadata ? { ...record.metadata } : undefined,
          },
          score: scoreMemory(record, query),
        }),
      )
      .sort(
        (left: MemorySearchResult, right: MemorySearchResult): number =>
          right.score - left.score || left.record.key.localeCompare(right.record.key),
      );
    return results.slice(0, normalizedLimit);
  }
}

const RecallMemoryParameters = z.object({
  query: z.string(),
});

/** Agent가 장기 메모리를 검색할 수 있게 하는 recall tool입니다. */
export function createRecallMemoryTool(
  store: LongTermMemoryStore,
  namespace: Array<string>,
  topK: number,
): FunctionTool<unknown, typeof RecallMemoryParameters, Array<MemorySearchResult>> {
  const recallMemoryTool = tool<
    typeof RecallMemoryParameters,
    unknown,
    Array<MemorySearchResult>
  >({
    name: "recall_memory",
    description:
      "Search long-term memory for facts relevant to the current user question.",
    parameters: RecallMemoryParameters,
    execute: async (input): Promise<Array<MemorySearchResult>> => {
      const results: Array<MemorySearchResult> = await store.search(
        namespace,
        input.query,
        topK,
      );
      return results;
    },
  });
  return recallMemoryTool;
}

/** CLI 실행 때 사용할 기본 장기 기억입니다. */
export function createDefaultMemoryRecords(
  namespace: Array<string> = DEFAULT_NAMESPACE,
): Array<MemoryRecord> {
  return [
    {
      namespace,
      key: "style",
      text: "User likes concise explanations with TypeScript examples.",
    },
    {
      namespace,
      key: "goal",
      text: "User is studying Agentic Design Patterns chapter 8 about memory management.",
    },
    {
      namespace,
      key: "pitfall",
      text: "User should distinguish short-term session context from searchable long-term memory.",
    },
  ];
}

/**
 * 장기 memory를 검색한 뒤 그 결과를 현재 agent 입력에 명시적으로 넣습니다.
 * 이 통합 단계가 없으면 장기 memory는 저장소에만 있고 모델의 short-term context에는 들어오지 않습니다.
 */
export async function runOpenAiLongTermMemory(
  options: RunLongTermMemoryOptions = {},
): Promise<LongTermMemoryResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const question: string = options.question?.trim() || DEFAULT_QUESTION;
  const namespace: Array<string> = options.namespace ?? DEFAULT_NAMESPACE;
  const topK: number = options.topK ?? 3;
  const store: LongTermMemoryStore =
    options.store ?? new InMemoryLongTermMemoryStore();
  const seedMemories: Array<MemoryRecord> =
    options.seedMemories ?? createDefaultMemoryRecords(namespace);
  for (const memory of seedMemories) {
    await store.put(memory);
  }
  options.onLog?.({
    step: "store_seed",
    request: {
      keys: memoryKeys(seedMemories),
    },
    response: {
      seeded: seedMemories.length,
      keys: memoryKeys(seedMemories),
    },
    storeState: {
      namespace,
      keys: memoryKeys(seedMemories),
    },
  });

  const recalledResults: Array<MemorySearchResult> = await store.search(
    namespace,
    question,
    topK,
  );
  const recalledMemories: Array<MemoryRecord> = recalledResults.map(
    (result: MemorySearchResult): MemoryRecord => result.record,
  );
  options.onLog?.({
    step: "store_search",
    request: {
      query: question,
      topK,
    },
    response: {
      keys: memoryKeys(recalledMemories),
      scores: searchScores(recalledResults),
    },
    storeState: {
      namespace,
      keys: memoryKeys(recalledMemories),
    },
  });
  const recallTool = createRecallMemoryTool(store, namespace, topK);
  const memoryAgent: Agent = new Agent({
    name: "LongTermMemoryAgent",
    model: config.backendModel,
    instructions: [
      "You are a memory-aware tutor.",
      "Use recalled long-term memory when it is relevant.",
      "Call recall_memory if you need to search memory again.",
      "Explain the answer concisely.",
    ].join("\n"),
    tools: [recallTool],
  });

  const memoryBlock: string =
    recalledMemories.length === 0
      ? "No relevant long-term memory was recalled."
      : recalledMemories
          .map(
            (memory: MemoryRecord): string =>
              `- ${memory.key}: ${memory.text}`,
          )
          .join("\n");
  const agentInput: string = [
    `Question: ${question}`,
    "",
    "Recalled long-term memory:",
    memoryBlock,
    "",
    "Answer using the recalled memory when it helps.",
  ].join("\n");
  const runResult: AgentRunResult = await runner.run(memoryAgent, agentInput, {
    maxTurns: 5,
  });
  const answer: string = toTextOutput(runResult.finalOutput).trim();
  options.onLog?.({
    step: "agent_run",
    request: {
      agent: memoryAgent.name,
      question,
      recalledKeys: memoryKeys(recalledMemories),
    },
    response: {
      text: answer,
    },
    storeState: {
      namespace,
      keys: memoryKeys(recalledMemories),
    },
  });
  if (answer.length === 0) {
    throw new Error("LongTermMemoryAgent completed without an answer.");
  }

  const result: LongTermMemoryResult = {
    question,
    namespace,
    recalledMemories,
    answer,
    modelName: config.backendModel,
  };
  return result;
}

/** long-term memory 실행 결과를 검색된 기억과 답변이 나뉘어 보이도록 바꿉니다. */
export function formatLongTermMemoryResult(
  result: LongTermMemoryResult,
): string {
  const memoryLines: Array<string> = result.recalledMemories.map(
    (memory: MemoryRecord): string => `- ${memory.key}: ${memory.text}`,
  );
  const report: string = [
    `Question: ${result.question}`,
    `Namespace: ${result.namespace.join("/")}`,
    `Model: ${result.modelName}`,
    "",
    "### Recalled memory",
    memoryLines.length > 0 ? memoryLines.join("\n") : "No memory recalled.",
    "",
    "### Answer",
    result.answer,
  ].join("\n");
  return report;
}

/** request/response와 저장소 상태만 짧게 남기는 long-term memory 로그 포맷터입니다. */
export function formatLongTermMemoryLogEvent(
  event: LongTermMemoryLogEvent,
): string {
  if (event.step === "store_seed") {
    return [
      "[store_seed]",
      `request: keys=${formatKeys(event.request.keys)}`,
      `response: seeded=${event.response.seeded ?? 0}`,
      `store: ${event.storeState.namespace.join("/")} keys=${formatKeys(event.storeState.keys)}`,
    ].join("\n");
  }

  if (event.step === "store_search") {
    return [
      "[store_search]",
      `request: query="${event.request.query ?? ""}", topK=${event.request.topK ?? 0}`,
      `response: ${formatScores(event.response.scores)}`,
      `store: ${event.storeState.namespace.join("/")} keys=${formatKeys(event.storeState.keys)}`,
    ].join("\n");
  }

  return [
    "[agent_run]",
    `request: agent=${event.request.agent ?? ""}, recalled=${formatKeys(event.request.recalledKeys)}`,
    `response: ${event.response.text ?? ""}`,
    `store: ${event.storeState.namespace.join("/")} keys=${formatKeys(event.storeState.keys)}`,
  ].join("\n");
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiLongTermMemory({
    onLog: (event: LongTermMemoryLogEvent): void => {
      console.log("");
      console.log(formatLongTermMemoryLogEvent(event));
    },
  })
    .then((result: LongTermMemoryResult): void => {
      console.log("");
      console.log(formatLongTermMemoryResult(result));
    })
    .catch(reportCliError);
}
