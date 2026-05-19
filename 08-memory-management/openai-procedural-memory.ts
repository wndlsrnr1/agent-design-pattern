import { Agent } from "@openai/agents";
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
 * 이 파일을 읽는 법: 8장 Memory Management의 procedural memory를 OpenAI Agents SDK의
 * instruction store와 reflection update workflow로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`의 instructions는 모델이 어떤 태도와 절차로 답할지 정하는 실행 규칙입니다.
 * `Runner.run()`은 같은 agent를 여러 번 실행할 수 있고, 각 실행의 `finalOutput`은 다음 실행의
 * 입력이나 저장소 갱신 재료가 될 수 있습니다. 따라서 여러 agent 실행을 명시적으로 이어 붙이면
 * "답변 생성 -> 반성 -> 규칙 갱신 -> 다시 실행" 같은 workflow를 만들 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: reflection agent가 만든 `finalOutput`을 다음 실행에 쓰려면 무엇을 해야 하나요?
 * 풀이: `finalOutput`은 반환값일 뿐이므로 workflow가 그것을 instruction store에 저장하거나
 * 다음 `Runner.run()` input에 명시적으로 넣어야 합니다.
 * 정답: 반환값을 저장하고 다음 실행 입력에 다시 연결해야 합니다.
 * 왜 이 문제가 필요한가: procedural memory가 모델 내부에서 자동 갱신되는 것이 아니라
 * runner chaining과 store update로 만들어진다는 점을 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 원문은 semantic, episodic, procedural memory를 나누고, procedural memory를 instructions update로 설명합니다.
 * 이 파일은 `InstructionMemoryStore`에 현재 instructions를 저장하고, `InstructionReflectionAgent`의
 * final output을 새 instructions로 받아 다시 `put`합니다. 이후 같은 task를 updated instructions와 함께
 * 다시 실행해 instruction store가 다음 agent 행동을 바꾸는 구조를 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: reflection 결과를 만들었지만 `store.put()`을 하지 않으면 procedural memory가 갱신되었다고 볼 수 있나요?
 * 풀이: 새 instructions가 다음 실행에서 읽힐 저장소에 남지 않았기 때문에 workflow의 기억으로 남지 않습니다.
 * 정답: 갱신되었다고 보기 어렵습니다.
 * 왜 이 문제가 필요한가: procedural memory update는 새 문장을 생성하는 단계와 저장하는 단계를 모두
 * 포함한다는 점을 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 공개 타입 `InstructionMemoryStore`, `ProceduralMemoryResult`, `RunProceduralMemoryOptions`는
 * instructions 저장소, 결과 모양, 테스트용 runner 주입 지점을 정의합니다. `runOpenAiProceduralMemory()`는
 * 현재 instructions를 읽고 `InstructionUsingAgent`로 initial response를 만든 다음,
 * `InstructionReflectionAgent`로 updated instructions를 생성합니다. 그 값을 store에 저장한 뒤,
 * updated instructions를 포함한 input으로 다시 `InstructionUsingAgent`를 실행합니다. `onLog`는 각 LLM
 * 입력/출력과 store update 순간마다 이벤트를 즉시 내보내고, `ProceduralMemoryTrace`는 같은 흐름을
 * 최종 결과에도 남깁니다.
 *
 * 이해 확인 문제:
 * 문제: `InstructionUsingAgent`가 두 번 실행되는 이유는 무엇인가요?
 * 풀이: 첫 번째는 기존 instructions의 결과를 만들고, 두 번째는 갱신된 instructions가 다음 행동에
 * 실제로 반영되는지 보여줍니다.
 * 정답: instruction 갱신 전후의 실행 흐름을 보여주기 위해서입니다.
 * 왜 이 문제가 필요한가: procedural memory가 저장소 값만 바꾸는 것이 아니라 다음 agent 실행을
 * 바꾸는 기억임을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 procedural memory는 agent가 앞으로 어떻게 행동할지를 저장하는 장기 기억입니다. OpenAI Agents SDK
 * 예제로 옮기면 그 기억은 `Agent` 정의에 박혀 있는 고정 문자열이 아니라 `InstructionMemoryStore`에서
 * 읽고 쓰는 값이 됩니다. `Runner.run()`을 순서대로 이어 붙이고 reflection 결과를 store에 저장한 뒤
 * 다음 run의 입력으로 넣는 구조가 "절차적 메모리가 행동을 바꾼다"는 원문 개념을 SDK workflow로 보여줍니다.
 * onLog와 trace는 모델 내부 로그가 아니라 이 workflow가 학습자를 위해 남기는 관찰 기록입니다.
 *
 * 이해 확인 문제:
 * 문제: procedural memory를 단순히 `finalResponse`만 저장하는 방식으로 구현하면 무엇이 빠지나요?
 * 풀이: finalResponse는 한 번의 답변 결과입니다. 다음 행동을 바꾸려면 instructions 같은 실행 규칙이
 * 저장되고 다음 run에 들어가야 합니다.
 * 정답: 다음 실행을 바꿀 instruction update가 빠집니다.
 * 왜 이 문제가 필요한가: 응답 저장과 절차적 규칙 저장을 구분하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Runner.run()` 결과는 다음 실행이나 store update의 재료가 될 수 있습니다.
 * - 2단계에서 알아야 할 핵심: procedural memory는 instructions를 저장하고 reflection으로 갱신하는 흐름입니다.
 * - 원문이 말하는 핵심: reflection은 최근 상호작용을 보고 절차적 메모리를 개선합니다.
 * - 문제를 통해 확인해야 할 핵심: 갱신된 instructions가 다음 agent 실행 입력에 들어가야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./08-memory-management/openai-procedural-memory.ts
 */

const DEFAULT_TASK: string = "Explain memory management for AI agents.";
const DEFAULT_FEEDBACK: string =
  "The answer should separate short-term and long-term memory more clearly.";
const DEFAULT_INSTRUCTION_KEY: string = "agent_a";
const DEFAULT_PROCEDURAL_INSTRUCTIONS: string =
  "Answer clearly, use one concrete example, and keep the explanation concise.";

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

/** procedural memory를 저장하고 다시 꺼내는 최소 instruction store 계약입니다. */
export type InstructionMemoryStore = {
  get: (key: string) => Promise<string | undefined>;
  put: (key: string, instructions: string) => Promise<void>;
};

/** procedural memory workflow에서 한 번의 LLM 실행을 관찰하기 위한 기록입니다. */
export type ProceduralMemoryRunTrace = {
  step: "initial_answer" | "reflection_update" | "final_answer";
  agentName: string;
  modelName: string;
  input: string;
  rawOutput: unknown;
  textOutput: string;
};

/** reflection 결과가 instruction store에 어떻게 저장되었는지 보여주는 기록입니다. */
export type ProceduralMemoryUpdateTrace = {
  instructionKey: string;
  previousInstructions: string;
  updatedInstructions: string;
  storedInstructions: string;
};

/** LLM 입출력과 procedural memory 갱신 결과를 최종 결과에 남기는 관찰 로그입니다. */
export type ProceduralMemoryTrace = {
  runs: Array<ProceduralMemoryRunTrace>;
  memoryUpdate: ProceduralMemoryUpdateTrace;
};

/** LLM과 workflow가 값을 주고받는 순간마다 즉시 내보내는 관찰 이벤트입니다. */
export type ProceduralMemoryLogEvent = {
  phase: "llm_input" | "llm_output" | "memory_update";
  step: ProceduralMemoryRunTrace["step"] | "store_put";
  message: string;
  data: Record<string, unknown>;
};

/** procedural memory workflow가 학습자에게 보여주는 instruction 변화, 두 응답, 관찰 로그입니다. */
export type ProceduralMemoryResult = {
  task: string;
  feedback: string;
  instructionKey: string;
  initialInstructions: string;
  initialResponse: string;
  updatedInstructions: string;
  finalResponse: string;
  modelName: string;
  trace: ProceduralMemoryTrace;
};

/** 최종 보고서에 즉시 로그와 중복되는 trace JSON을 포함할지 정합니다. */
export type FormatProceduralMemoryResultOptions = {
  includeTrace?: boolean;
};

function logValue(value: unknown): string {
  return typeof value === "string" ? value : JSON.stringify(value);
}

/** task, feedback, instruction store, Codex 설정, 테스트용 runner와 즉시 로그 hook을 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunProceduralMemoryOptions = {
  task?: string;
  feedback?: string;
  instructionKey?: string;
  store?: InstructionMemoryStore;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  onLog?: (event: ProceduralMemoryLogEvent) => void;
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

/** 외부 store 대신 process memory에 instructions를 저장하는 학습용 store입니다. */
export class InMemoryInstructionMemoryStore implements InstructionMemoryStore {
  readonly #instructionsByKey: Map<string, string>;

  constructor(initialInstructions: Record<string, string> = {}) {
    this.#instructionsByKey = new Map<string, string>(
      Object.entries(initialInstructions),
    );
  }

  async get(key: string): Promise<string | undefined> {
    return this.#instructionsByKey.get(key);
  }

  async put(key: string, instructions: string): Promise<void> {
    this.#instructionsByKey.set(key, instructions);
  }
}

function buildInstructionUsingInput(
  instructions: string,
  task: string,
): string {
  return [
    "Use these procedural instructions for this run:",
    instructions,
    "",
    `Task: ${task}`,
  ].join("\n");
}

function buildInstructionReflectionInput(
  instructions: string,
  task: string,
  initialResponse: string,
  feedback: string,
): string {
  return [
    "Current procedural instructions:",
    instructions,
    "",
    `Task: ${task}`,
    "",
    "Initial response:",
    initialResponse,
    "",
    "Feedback:",
    feedback,
    "",
    "Return only improved procedural instructions for future runs.",
  ].join("\n");
}

/**
 * reflection 결과로 instruction store를 갱신하고, 갱신된 instructions로 다음 agent 실행을 수행합니다.
 * 이 함수가 보여주는 핵심은 "절차적 메모리는 응답이 아니라 다음 행동 규칙을 바꾸는 저장값"이라는 점입니다.
 */
export async function runOpenAiProceduralMemory(
  options: RunProceduralMemoryOptions = {},
): Promise<ProceduralMemoryResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const onLog: ((event: ProceduralMemoryLogEvent) => void) | undefined =
    options.onLog;
  const task: string = options.task?.trim() || DEFAULT_TASK;
  const feedback: string = options.feedback?.trim() || DEFAULT_FEEDBACK;
  const instructionKey: string =
    options.instructionKey?.trim() || DEFAULT_INSTRUCTION_KEY;
  const store: InstructionMemoryStore =
    options.store ??
    new InMemoryInstructionMemoryStore({
      [instructionKey]: DEFAULT_PROCEDURAL_INSTRUCTIONS,
    });
  const initialInstructions: string =
    (await store.get(instructionKey)) ?? DEFAULT_PROCEDURAL_INSTRUCTIONS;

  const instructionUsingAgent: Agent = new Agent({
    name: "InstructionUsingAgent",
    model: config.backendModel,
    instructions: [
      "You answer by following procedural instructions supplied in the user message.",
      "Do not invent extra policy beyond those instructions.",
    ].join("\n"),
  });
  const reflectionAgent: Agent = new Agent({
    name: "InstructionReflectionAgent",
    model: config.backendModel,
    instructions: [
      "You improve an agent's procedural memory.",
      "Read the current instructions, task, initial response, and feedback.",
      "Return only the new instructions that should be stored for the next run.",
    ].join("\n"),
  });

  const traceRuns: Array<ProceduralMemoryRunTrace> = [];
  const initialInput: string = buildInstructionUsingInput(
    initialInstructions,
    task,
  );
  onLog?.({
    phase: "llm_input",
    step: "initial_answer",
    message: "LLM input for initial answer.",
    data: {
      agentName: instructionUsingAgent.name,
      modelName: config.backendModel,
      instructions: initialInstructions,
      task,
      input: initialInput,
    },
  });
  const initialRun: AgentRunResult = await runner.run(
    instructionUsingAgent,
    initialInput,
    { maxTurns: 4 },
  );
  const initialResponse: string = toTextOutput(initialRun.finalOutput).trim();
  if (initialResponse.length === 0) {
    throw new Error("InstructionUsingAgent completed without an initial answer.");
  }
  onLog?.({
    phase: "llm_output",
    step: "initial_answer",
    message: "LLM output for initial answer.",
    data: {
      agentName: instructionUsingAgent.name,
      modelName: config.backendModel,
      rawOutput: initialRun.finalOutput,
      textOutput: initialResponse,
    },
  });
  traceRuns.push({
    step: "initial_answer",
    agentName: instructionUsingAgent.name,
    modelName: config.backendModel,
    input: initialInput,
    rawOutput: initialRun.finalOutput,
    textOutput: initialResponse,
  });

  const reflectionInput: string = buildInstructionReflectionInput(
    initialInstructions,
    task,
    initialResponse,
    feedback,
  );
  onLog?.({
    phase: "llm_input",
    step: "reflection_update",
    message: "LLM input for procedural memory reflection.",
    data: {
      agentName: reflectionAgent.name,
      modelName: config.backendModel,
      currentInstructions: initialInstructions,
      task,
      initialResponse,
      feedback,
      input: reflectionInput,
    },
  });
  const reflectionRun: AgentRunResult = await runner.run(
    reflectionAgent,
    reflectionInput,
    { maxTurns: 4 },
  );
  const updatedInstructions: string = toTextOutput(
    reflectionRun.finalOutput,
  ).trim();
  if (updatedInstructions.length === 0) {
    throw new Error("InstructionReflectionAgent returned empty instructions.");
  }
  onLog?.({
    phase: "llm_output",
    step: "reflection_update",
    message: "LLM output for procedural memory reflection.",
    data: {
      agentName: reflectionAgent.name,
      modelName: config.backendModel,
      rawOutput: reflectionRun.finalOutput,
      textOutput: updatedInstructions,
    },
  });
  traceRuns.push({
    step: "reflection_update",
    agentName: reflectionAgent.name,
    modelName: config.backendModel,
    input: reflectionInput,
    rawOutput: reflectionRun.finalOutput,
    textOutput: updatedInstructions,
  });

  await store.put(instructionKey, updatedInstructions);
  const storedInstructions: string | undefined = await store.get(instructionKey);
  if (storedInstructions !== updatedInstructions) {
    throw new Error("Instruction memory store did not persist updated instructions.");
  }
  onLog?.({
    phase: "memory_update",
    step: "store_put",
    message: "Procedural memory update stored.",
    data: {
      instructionKey,
      previousInstructions: initialInstructions,
      updatedInstructions,
      storedInstructions,
    },
  });

  const finalInput: string = buildInstructionUsingInput(
    updatedInstructions,
    task,
  );
  onLog?.({
    phase: "llm_input",
    step: "final_answer",
    message: "LLM input for final answer.",
    data: {
      agentName: instructionUsingAgent.name,
      modelName: config.backendModel,
      instructions: updatedInstructions,
      task,
      input: finalInput,
    },
  });
  const finalRun: AgentRunResult = await runner.run(
    instructionUsingAgent,
    finalInput,
    { maxTurns: 4 },
  );
  const finalResponse: string = toTextOutput(finalRun.finalOutput).trim();
  if (finalResponse.length === 0) {
    throw new Error("InstructionUsingAgent completed without a final answer.");
  }
  onLog?.({
    phase: "llm_output",
    step: "final_answer",
    message: "LLM output for final answer.",
    data: {
      agentName: instructionUsingAgent.name,
      modelName: config.backendModel,
      rawOutput: finalRun.finalOutput,
      textOutput: finalResponse,
    },
  });
  traceRuns.push({
    step: "final_answer",
    agentName: instructionUsingAgent.name,
    modelName: config.backendModel,
    input: finalInput,
    rawOutput: finalRun.finalOutput,
    textOutput: finalResponse,
  });

  const trace: ProceduralMemoryTrace = {
    runs: traceRuns,
    memoryUpdate: {
      instructionKey,
      previousInstructions: initialInstructions,
      updatedInstructions,
      storedInstructions,
    },
  };

  const result: ProceduralMemoryResult = {
    task,
    feedback,
    instructionKey,
    initialInstructions,
    initialResponse,
    updatedInstructions,
    finalResponse,
    modelName: config.backendModel,
    trace,
  };
  return result;
}

/** 즉시 로그 이벤트를 긴 prompt 원문이 아니라 단계별 핵심 값만 보이도록 포맷합니다. */
export function formatProceduralMemoryLogEvent(
  event: ProceduralMemoryLogEvent,
): string {
  if (event.phase === "llm_input" && event.step === "reflection_update") {
    return [
      "[reflection_update request]",
      `agent: ${logValue(event.data.agentName)}`,
      `currentInstructions: ${logValue(event.data.currentInstructions)}`,
      `task: ${logValue(event.data.task)}`,
      `initialResponse: ${logValue(event.data.initialResponse)}`,
      `feedback: ${logValue(event.data.feedback)}`,
    ].join("\n");
  }

  if (event.phase === "llm_input") {
    return [
      `[${event.step} request]`,
      `agent: ${logValue(event.data.agentName)}`,
      `instructions: ${logValue(event.data.instructions)}`,
      `task: ${logValue(event.data.task)}`,
    ].join("\n");
  }

  if (event.phase === "llm_output") {
    return [
      `[${event.step} response]`,
      `agent: ${logValue(event.data.agentName)}`,
      `answer: ${logValue(event.data.textOutput)}`,
    ].join("\n");
  }

  return [
    "[store_put state update]",
    `key: ${logValue(event.data.instructionKey)}`,
    `from: ${logValue(event.data.previousInstructions)}`,
    `to: ${logValue(event.data.storedInstructions)}`,
  ].join("\n");
}

/** procedural memory 실행 결과를 instruction 변화 중심으로 보여줍니다. */
export function formatProceduralMemoryResult(
  result: ProceduralMemoryResult,
  options: FormatProceduralMemoryResultOptions = {},
): string {
  const includeTrace: boolean = options.includeTrace ?? true;
  const report: string = [
    `Task: ${result.task}`,
    `Feedback: ${result.feedback}`,
    `Instruction key: ${result.instructionKey}`,
    `Model: ${result.modelName}`,
    "",
    "### Initial instructions",
    result.initialInstructions,
    "",
    "### Initial response",
    result.initialResponse,
    "",
    ...(includeTrace
      ? [
          "### LLM trace",
          JSON.stringify(result.trace.runs, null, 2),
          "",
          "### Procedural memory update",
          JSON.stringify(result.trace.memoryUpdate, null, 2),
          "",
        ]
      : []),
    "### Updated instructions",
    result.updatedInstructions,
    "",
    "### Final response",
    result.finalResponse,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiProceduralMemory({
    onLog: (event: ProceduralMemoryLogEvent): void => {
      console.log("");
      console.log(formatProceduralMemoryLogEvent(event));
    },
  })
    .then((result: ProceduralMemoryResult): void => {
      console.log("");
      console.log(formatProceduralMemoryResult(result, { includeTrace: false }));
    })
    .catch(reportCliError);
}
