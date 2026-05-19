import {
  Agent,
  type AgentInputItem,
  MemorySession,
  type Session,
  type SessionInputCallback,
} from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 8장 Memory Management의 short-term memory를 OpenAI Agents SDK의
 * MemorySession과 sessionInputCallback으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 instructions, model, tools 같은 실행 규칙을 담고,
 * `Runner.run()`은 그 agent에게 실제 입력을 전달해 한 번의 agent loop를 시작합니다.
 * `Runner.run()`의 결과인 `finalOutput`은 이번 실행의 최종 답변이고, 이전 실행의 대화 기록은
 * agent 객체가 아니라 `Session` 같은 별도 저장 계약이 맡습니다.
 *
 * 이해 확인 문제:
 * 문제: 같은 `Agent`를 다시 실행하면 이전 user message가 자동으로 모델 입력에 포함될까요?
 * 풀이: `Agent`는 실행 규칙을 담지만 conversation history 저장소가 아닙니다. 이전 message를
 * 다음 실행에 이어 붙이려면 `Runner.run()`에 session을 넘겨야 합니다.
 * 정답: 자동으로 포함되지 않습니다. 같은 `Session`을 함께 넘겨야 합니다.
 * 왜 이 문제가 필요한가: short-term memory가 agent 정의가 아니라 run option과 session wiring에
 * 달려 있다는 점을 먼저 구분해야 하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * `MemorySession`은 OpenAI Agents SDK가 제공하는 in-memory `Session` 구현체입니다.
 * `AgentInputItem`은 user message, assistant output 같은 history item의 공통 형태이고,
 * `sessionInputCallback`은 저장된 history와 새 입력을 받아 이번 모델 호출에 넣을 item을 고릅니다.
 * 이 파일은 Codex 호환 Chat Completions 설정을 `Runner`에 붙이고, 같은 `MemorySession`을
 * 여러 번 재사용해 context window를 관리하는 short-term memory 예제를 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: history를 줄일 때 `newItems`까지 잘라 버리면 어떤 문제가 생기나요?
 * 풀이: 모델이 현재 user prompt를 보지 못합니다. 오래된 history는 줄일 수 있지만 새 입력은
 * 반드시 이번 모델 호출에 포함되어야 합니다.
 * 정답: 현재 요청이 사라져 agent가 이번 turn에 답할 수 없습니다.
 * 왜 이 문제가 필요한가: `sessionInputCallback`의 책임이 "오래된 것 제거"뿐 아니라
 * "현재 입력 보존"까지 포함한다는 점을 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `SessionMemoryRouting`, `SessionMemoryResult`, `SessionRunOptions`입니다.
 * `buildRecentHistorySessionInputCallback()`은 최근 history와 새 입력을 합치는 필터를 만들고,
 * `runOpenAiSessionMemory()`는 `ShortTermMemoryAgent`를 만든 뒤 각 prompt마다 같은 session,
 * 같은 callback을 `runner.run()` 옵션으로 넘깁니다. 테스트는 `AgentRunner` seam을 통해
 * 실제 네트워크 대신 fake runner가 같은 session이 재사용되는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 short-term memory가 이어지려면 prompt마다 무엇이 같아야 하나요?
 * 풀이: agent 이름보다 중요한 것은 같은 `MemorySession` 인스턴스를 `Runner.run()`에 계속 넘기는 것입니다.
 * 정답: 같은 `MemorySession` 또는 `Session` 객체입니다.
 * 왜 이 문제가 필요한가: 대화 thread의 연속성이 agent 생성이 아니라 session 재사용에서 온다는 점을
 * 코드 경로로 이해하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 short-term memory는 "현재 대화 thread의 최근 맥락을 다음 추론에 다시 넣는 일"입니다.
 * OpenAI Agents SDK로 옮기면 이 책임은 `Agent` 내부가 아니라 `Runner.run()` 호출 옵션의
 * `session`과 `sessionInputCallback`에 드러납니다. 그래서 이 파일은 Codex runner 구성,
 * session 생성, history trimming, final output 수집을 한 파일에 두어 short-term memory가
 * 어떤 SDK 연결점에서 작동하는지 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: `historyLimit`을 작게 잡으면 무엇을 얻고 무엇을 잃나요?
 * 풀이: 모델 입력이 짧아져 context window와 비용을 아낄 수 있지만, 오래된 대화 맥락은 빠질 수 있습니다.
 * 정답: 입력 길이 관리는 쉬워지지만 오래된 맥락 보존력은 줄어듭니다.
 * 왜 이 문제가 필요한가: memory management가 모든 history를 저장하는 문제가 아니라 이번 호출에
 * 무엇을 넣을지 선택하는 문제임을 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent`는 규칙이고, 대화 기록은 `Session`이 맡습니다.
 * - 2단계에서 알아야 할 핵심: `MemorySession`은 history 저장소이고 `sessionInputCallback`은 입력 필터입니다.
 * - 원문이 말하는 핵심: Session은 개별 chat thread의 events/history를 short-term memory로 관리합니다.
 * - 문제를 통해 확인해야 할 핵심: 같은 session 재사용과 새 입력 보존이 short-term memory의 핵심입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./08-memory-management/openai-session-memory.ts
 */

const DEFAULT_PROMPTS: Array<string> = [
  "Remember that I prefer concise TypeScript explanations.",
  "Explain short-term memory for agents in one paragraph.",
  "What style did I say I prefer?",
];

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string | Array<AgentInputItem>,
    options?: {
      maxTurns?: number;
      session?: Session;
      sessionInputCallback?: SessionInputCallback;
    },
  ) => Promise<AgentRunResult>;
};

/** 8장 session 예제에서 학습자가 구분해서 볼 conversation routing 정보입니다. */
export type SessionMemoryRouting = {
  appName: string;
  userId: string;
  sessionId: string;
};

/** 한 turn의 입력과 응답을 나란히 보관해 short-term memory 흐름을 확인합니다. */
export type SessionMemoryTurn = {
  input: string;
  response: string;
};

/** session memory workflow가 학습자에게 보여주는 최종 결과입니다. */
export type SessionMemoryResult = {
  routing: SessionMemoryRouting;
  sessionId: string;
  turns: Array<SessionMemoryTurn>;
  persistedItemCount: number;
  modelName: string;
};

/** 입력 prompt, session, runner, history 제한을 테스트에서 바꿔 끼울 수 있게 하는 옵션입니다. */
export type SessionRunOptions = {
  prompts?: Array<string>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  session?: Session;
  routing?: Partial<SessionMemoryRouting>;
  historyLimit?: number;
  sessionInputCallback?: SessionInputCallback;
};

function createSessionMemoryRunner(
  config: CodexOAuthRuntimeConfig,
): AgentRunner {
  const codexRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner;
  return {
    run: async (
      agent: Agent,
      input: string | Array<AgentInputItem>,
      options?: {
        maxTurns?: number;
        session?: Session;
        sessionInputCallback?: SessionInputCallback;
      },
    ): Promise<AgentRunResult> => {
      const modelInput: string =
        typeof input === "string" ? input : JSON.stringify(input, null, 2);
      return codexRunner.run(agent, modelInput, {
        maxTurns: options?.maxTurns,
      });
    },
  };
}

/** Agent 출력이 문자열이 아니어도 state나 CLI에 넣을 수 있게 텍스트로 바꿉니다. */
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

/**
 * 저장된 session history 중 최근 N개만 모델 입력에 다시 넣습니다.
 * 새 turn 입력은 절대 버리지 않아야 현재 사용자 요청이 사라지지 않습니다.
 */
export function buildRecentHistorySessionInputCallback(
  historyLimit: number,
): SessionInputCallback {
  const callback: SessionInputCallback = (
    historyItems: Array<AgentInputItem>,
    newItems: Array<AgentInputItem>,
  ): Array<AgentInputItem> => {
    const normalizedLimit: number = Math.max(0, Math.floor(historyLimit));
    const recentHistory: Array<AgentInputItem> =
      normalizedLimit === 0 ? [] : historyItems.slice(-normalizedLimit);
    return [...recentHistory, ...newItems];
  };
  return callback;
}

/** CLI와 테스트에서 같은 기본 routing을 보도록 만드는 작은 값 객체입니다. */
export function buildDefaultSessionMemoryRouting(
  routing: Partial<SessionMemoryRouting> = {},
): SessionMemoryRouting {
  const resolvedRouting: SessionMemoryRouting = {
    appName: routing.appName ?? "chapter-8-memory-management",
    userId: routing.userId ?? "learner",
    sessionId: routing.sessionId ?? "chapter-8-session",
  };
  return resolvedRouting;
}

/**
 * 같은 MemorySession을 여러 user turn에 재사용합니다.
 * 이 함수의 핵심은 "메시지를 자동으로 기억한다"가 아니라 session 객체를 명시적으로 계속 넘긴다는 점입니다.
 */
export async function runOpenAiSessionMemory(
  options: SessionRunOptions = {},
): Promise<SessionMemoryResult> {
  const config: CodexOAuthRuntimeConfig =
    resolveCodexOAuthRuntimeConfig(options);
  const runner: AgentRunner =
    options.runner ?? createSessionMemoryRunner(config);
  const routing: SessionMemoryRouting = buildDefaultSessionMemoryRouting(
    options.routing,
  );
  const session: Session =
    options.session ?? new MemorySession({ sessionId: routing.sessionId });
  const sessionId: string = await session.getSessionId();
  const prompts: Array<string> =
    options.prompts?.map((prompt: string): string => prompt.trim()).filter(Boolean) ??
    DEFAULT_PROMPTS;
  const sessionInputCallback: SessionInputCallback =
    options.sessionInputCallback ??
    buildRecentHistorySessionInputCallback(options.historyLimit ?? 6);

  const memoryAgent: Agent = new Agent({
    name: "ShortTermMemoryAgent",
    model: config.backendModel,
    instructions: [
      "You are a memory management tutor.",
      "Use the current conversation history to answer coherently.",
      "If the user stated a preference earlier in the same session, recall it explicitly.",
      "Keep the answer concise.",
    ].join("\n"),
  });

  const turns: Array<SessionMemoryTurn> = [];
  for (const prompt of prompts) {
    const runResult: AgentRunResult = await runner.run(memoryAgent, prompt, {
      maxTurns: 4,
      session,
      sessionInputCallback,
    });
    const response: string = toTextOutput(runResult.finalOutput).trim();
    if (response.length === 0) {
      throw new Error("ShortTermMemoryAgent completed without a text response.");
    }

    turns.push({
      input: prompt,
      response,
    });
  }

  const persistedItems: Array<AgentInputItem> = await session.getItems();
  const result: SessionMemoryResult = {
    routing: {
      ...routing,
      sessionId,
    },
    sessionId,
    turns,
    persistedItemCount: persistedItems.length,
    modelName: config.backendModel,
  };
  return result;
}

/** session memory 실행 결과를 대화 turn과 저장된 item 수가 보이도록 바꿉니다. */
export function formatSessionMemoryResult(result: SessionMemoryResult): string {
  const turnLines: Array<string> = result.turns.flatMap(
    (turn: SessionMemoryTurn, index: number): Array<string> => [
      `Turn ${index + 1} User: ${turn.input}`,
      `Turn ${index + 1} Agent: ${turn.response}`,
    ],
  );
  const report: string = [
    `App: ${result.routing.appName}`,
    `User: ${result.routing.userId}`,
    `Session: ${result.sessionId}`,
    `Model: ${result.modelName}`,
    `Persisted items: ${result.persistedItemCount}`,
    "",
    ...turnLines,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiSessionMemory()
    .then((result: SessionMemoryResult): void => {
      console.log(formatSessionMemoryResult(result));
    })
    .catch(reportCliError);
}
