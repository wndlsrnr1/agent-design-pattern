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
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 8장 Memory Management의 State scratchpad를 OpenAI Agents SDK의
 * explicit state object와 typed tool context로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent<TContext>`의 generic context 타입은 tool 실행 중 접근할 수 있는
 * 로컬 실행 데이터를 표현합니다. `Runner.run(agent, input, { context })`로 넘긴 context는
 * 모델에게 자동으로 보이는 텍스트가 아니라, tool handler가 읽고 갱신할 수 있는 TypeScript 객체입니다.
 * 모델이 볼 정보는 input이나 tool 결과로 명시적으로 들어가야 하고, 로컬 state는 workflow가 직접 관리합니다.
 *
 * 이해 확인 문제:
 * 문제: `Runner.run()`에 넘긴 `context.state`는 모델 prompt에 자동으로 노출되나요?
 * 풀이: context는 SDK 실행과 tool handler를 위한 로컬 객체입니다. 모델이 보려면 input이나 tool 결과로
 * 필요한 값을 따로 표현해야 합니다.
 * 정답: 자동으로 노출되지 않습니다.
 * 왜 이 문제가 필요한가: local state와 model-visible input을 혼동하면 state scratchpad 흐름을
 * 잘못 이해하게 되기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 이 파일은 ADK의 `session.state`, `output_key`, `ToolContext.state` 감각을 OpenAI Agents SDK의
 * typed context로 옮깁니다. `tool()`은 zod parameters로 모델이 호출할 입력 schema를 선언하고,
 * execute 함수는 `RunContext<StateScratchpadRunContext>` 안의 `state`를 갱신합니다.
 * final output은 SDK가 반환하는 값일 뿐이므로, ADK의 `output_key`처럼 보존하려면
 * `state.last_greeting`에 명시적으로 저장해야 합니다.
 *
 * 이해 확인 문제:
 * 문제: tool이 `"user:login_count"`를 바꾸는 일과 final greeting을 `last_greeting`에 저장하는 일은
 * 왜 분리되어 있나요?
 * 풀이: 하나는 tool 실행 중 생기는 상태 변화이고, 다른 하나는 agent 실행 결과를 workflow state에
 * 남기는 일입니다.
 * 정답: tool state delta와 final output 저장은 서로 다른 갱신 경로이기 때문입니다.
 * 왜 이 문제가 필요한가: ADK의 `state_delta`와 `output_key`를 OpenAI 코드에서 어떤 책임으로
 * 나눴는지 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 공개 타입 `MemoryState`는 user-scoped key, session key, temp key를 한 객체에 드러냅니다.
 * `applyLoginStateDelta()`는 login tool이 기록해야 할 delta를 만들고 state에 반영합니다.
 * `createLogUserLoginTool()`은 `tool()`과 zod schema로 모델 호출 가능한 도구를 만들며,
 * `runOpenAiStateScratchpad()`는 `StateScratchpadAgent`를 실행한 뒤 final output을
 * `state.last_greeting`에 저장해 `StateScratchpadResult`로 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: `applyLoginStateDelta()`의 반환값은 전체 state인가요, 이번 tool 실행으로 바뀐 값 묶음인가요?
 * 풀이: 함수는 state를 갱신하면서 `LoginStateDelta`를 반환합니다. 전체 state는 별도로 유지됩니다.
 * 정답: 이번 tool 실행으로 바뀐 값 묶음입니다.
 * 왜 이 문제가 필요한가: state 전체와 state delta를 구분해야 tool context 갱신을 추적할 수 있기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 state scratchpad는 대화 문장 자체가 아니라 workflow가 다음 결정을 위해 보관하는 작업 상태입니다.
 * OpenAI Agents SDK에서는 이 상태를 framework가 숨겨서 저장하게 두기보다 `MemoryState`,
 * `StateScratchpadRunContext`, `AgentRunner` seam으로 명시합니다. 그래서 login tool의 state delta,
 * agent final output, final output을 다시 state에 쓰는 단계를 분리해서 볼 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: runner가 `finalOutput`을 돌려줬는데도 `state.last_greeting = greeting`을 따로 하는 이유는 무엇인가요?
 * 풀이: final output은 이번 실행의 반환값이고, state는 이후 workflow에서 다시 읽을 저장소입니다.
 * 저장소에 남기려면 명시적인 대입이 필요합니다.
 * 정답: final output을 이후 단계에서 쓸 state로 보존하기 위해서입니다.
 * 왜 이 문제가 필요한가: 모델 출력이 state에 자동 저장된다고 오해하지 않도록 하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `context`는 tool이 쓰는 로컬 실행 데이터이고 모델 입력과 다릅니다.
 * - 2단계에서 알아야 할 핵심: `tool()`과 typed context로 ADK의 state update 흐름을 표현합니다.
 * - 원문이 말하는 핵심: state update는 output_key나 state_delta처럼 추적 가능한 경로로 해야 합니다.
 * - 문제를 통해 확인해야 할 핵심: tool state delta와 final output 저장은 서로 다른 책임입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./08-memory-management/openai-state-scratchpad.ts
 */

const DEFAULT_INPUT: string =
  "Log that I started a memory-management study session, then greet me.";

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** state tool이 접근할 수 있는 실행 context입니다. */
export type StateScratchpadRunContext = {
  state: MemoryState;
  now: () => number;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent<StateScratchpadRunContext>,
    input: string,
    options?: {
      maxTurns?: number;
      context?: StateScratchpadRunContext;
    },
  ) => Promise<AgentRunResult>;
};

/** ADK session.state의 key prefix 감각을 TypeScript 객체로 드러낸 작업 메모리입니다. */
export type MemoryState = {
  "user:login_count": number;
  task_status: "idle" | "active";
  last_greeting?: string;
  "user:last_login_ts"?: number;
  "temp:validation_needed"?: boolean;
};

/** login tool이 한 번 실행될 때 기록해야 하는 state 변화 묶음입니다. */
export type LoginStateDelta = {
  "user:login_count": number;
  task_status: "active";
  "user:last_login_ts": number;
  "temp:validation_needed": true;
};

/** state scratchpad 예제가 학습자에게 보여주는 입력, greeting, state 변화입니다. */
export type StateScratchpadResult = {
  input: string;
  greeting: string;
  state: MemoryState;
  loginDelta: LoginStateDelta;
  modelName: string;
};

/** 입력, state, 시간, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunStateScratchpadOptions = {
  input?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  initialState?: MemoryState;
  now?: () => number;
};

function createStateScratchpadRunner(
  config: CodexOAuthRuntimeConfig,
): AgentRunner {
  const codexRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner;
  return {
    run: async (
      agent: Agent<StateScratchpadRunContext>,
      input: string,
      options?: { maxTurns?: number; context?: StateScratchpadRunContext },
    ): Promise<AgentRunResult> => {
      const contextText: string =
        options?.context === undefined
          ? ""
          : `\n\nLocal state context:\n${JSON.stringify(options.context.state, null, 2)}`;
      return codexRunner.run(
        agent as unknown as Agent,
        `${input}${contextText}`,
        {
          maxTurns: options?.maxTurns,
        },
      );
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

/** 예제 시작 시 사용할 session state입니다. */
export function createInitialMemoryState(): MemoryState {
  const state: MemoryState = {
    "user:login_count": 0,
    task_status: "idle",
  };
  return state;
}

/**
 * login state update를 하나의 delta로 기록합니다.
 * 이 함수는 ADK의 EventActions.state_delta처럼 "무엇이 바뀌었는지"를 명시적으로 남기기 위한 학습용 계약입니다.
 */
export function applyLoginStateDelta(
  state: MemoryState,
  timestamp: number,
): LoginStateDelta {
  const delta: LoginStateDelta = {
    "user:login_count": state["user:login_count"] + 1,
    task_status: "active",
    "user:last_login_ts": timestamp,
    "temp:validation_needed": true,
  };

  state["user:login_count"] = delta["user:login_count"];
  state.task_status = delta.task_status;
  state["user:last_login_ts"] = delta["user:last_login_ts"];
  state["temp:validation_needed"] = delta["temp:validation_needed"];
  return delta;
}

const LogUserLoginParameters = z.object({
  reason: z.string().optional(),
});

/**
 * OpenAI tool이 RunContext를 통해 state를 바꾸는 예제입니다.
 * 실제 상태 변경은 applyLoginStateDelta에 모아 두어 tool 호출 결과와 workflow 검증이 같은 계약을 봅니다.
 */
export function createLogUserLoginTool(): FunctionTool<
  StateScratchpadRunContext,
  typeof LogUserLoginParameters,
  LoginStateDelta
> {
  const logUserLoginTool = tool<
    typeof LogUserLoginParameters,
    StateScratchpadRunContext,
    LoginStateDelta
  >({
    name: "log_user_login",
    description:
      "Record that the user started or resumed the current memory-management session.",
    parameters: LogUserLoginParameters,
    execute: (_input, runContext): LoginStateDelta => {
      if (!runContext) {
        throw new Error("State scratchpad context is missing.");
      }

      const delta: LoginStateDelta = applyLoginStateDelta(
        runContext.context.state,
        runContext.context.now(),
      );
      return delta;
    },
  });
  return logUserLoginTool;
}

/**
 * state를 가진 context로 agent를 실행하고, 최종 text output을 last_greeting에 명시적으로 저장합니다.
 * 이 저장은 ADK output_key 개념을 OpenAI 예제에서 직접 보여주기 위한 단계입니다.
 */
export async function runOpenAiStateScratchpad(
  options: RunStateScratchpadOptions = {},
): Promise<StateScratchpadResult> {
  const config: CodexOAuthRuntimeConfig =
    resolveCodexOAuthRuntimeConfig(options);
  const runner: AgentRunner =
    options.runner ?? createStateScratchpadRunner(config);
  const input: string = options.input?.trim() || DEFAULT_INPUT;
  const state: MemoryState = options.initialState ?? createInitialMemoryState();
  const now: () => number = options.now ?? (() => Date.now());
  const context: StateScratchpadRunContext = {
    state,
    now,
  };
  const usesInjectedRunner: boolean = options.runner !== undefined;

  const loginTool = createLogUserLoginTool();
  const stateAgent: Agent<StateScratchpadRunContext> = new Agent({
    name: "StateScratchpadAgent",
    model: config.backendModel,
    instructions: [
      "You are a stateful memory-management tutor.",
      "Always call log_user_login before writing the final greeting.",
      "After the tool call, return a short friendly greeting.",
      "Do not include JSON in the final greeting.",
    ].join("\n"),
    tools: [loginTool],
  });

  const previousLoginCount: number = state["user:login_count"];
  let loginDelta: LoginStateDelta | undefined;
  if (!usesInjectedRunner) {
    loginDelta = applyLoginStateDelta(state, now());
  }

  const runResult: AgentRunResult = await runner.run(stateAgent, input, {
    maxTurns: 4,
    context,
  });
  const greeting: string = toTextOutput(runResult.finalOutput).trim();
  if (greeting.length === 0) {
    throw new Error("StateScratchpadAgent completed without a greeting.");
  }

  state.last_greeting = greeting;
  if (state["user:login_count"] <= previousLoginCount) {
    loginDelta = applyLoginStateDelta(state, now());
  }
  if (state["user:last_login_ts"] === undefined) {
    throw new Error("log_user_login did not record user:last_login_ts.");
  }

  const resolvedLoginDelta: LoginStateDelta = loginDelta ?? {
    "user:login_count": state["user:login_count"],
    task_status: "active",
    "user:last_login_ts": state["user:last_login_ts"],
    "temp:validation_needed": true,
  };
  const result: StateScratchpadResult = {
    input,
    greeting,
    state: { ...state },
    loginDelta: resolvedLoginDelta,
    modelName: config.backendModel,
  };
  return result;
}

/** state scratchpad 실행 결과를 output_key와 state_delta가 나뉘어 보이게 출력합니다. */
export function formatStateScratchpadResult(
  result: StateScratchpadResult,
): string {
  const report: string = [
    `Input: ${result.input}`,
    `Model: ${result.modelName}`,
    "",
    "### last_greeting",
    result.state.last_greeting ?? "",
    "",
    "### login state delta",
    JSON.stringify(result.loginDelta, null, 2),
    "",
    "### full state",
    JSON.stringify(result.state, null, 2),
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiStateScratchpad()
    .then((result: StateScratchpadResult): void => {
      console.log(formatStateScratchpadResult(result));
    })
    .catch(reportCliError);
}
