import {
  Agent,
  type FunctionTool,
  tool,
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
 * 이 파일을 읽는 법: ADK LoopAgent를 OpenAI Agents SDK의 Runner.run() 실행 루프와 TypeScript 외부 루프로 분해한 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK에는 이미 Runner.run()이 수행하는 내부 agent loop가 있습니다. 이 내부 루프는 모델 응답에 tool call이나
 * handoff가 있으면 처리하고, 더 이상 tool/handoff 없이 final output이 나오면 멈춥니다. maxTurns는 이 내부 루프가 너무 오래
 * 돌지 않게 제한하는 SDK 옵션입니다. 이 파일을 이해하려면 "SDK 내부 loop"와 "우리가 TypeScript로 감싸는 workflow loop"를
 * 구분해야 합니다.
 * 이 단계의 핵심 요약 3줄:
 * Runner.run() 자체가 tool/handoff/finalOutput을 처리하는 내부 agent loop입니다.
 * maxTurns는 한 번의 Runner.run 내부 반복 제한입니다.
 * TypeScript for 문은 여러 번의 Runner.run을 묶는 외부 workflow loop입니다.
 *
 * 이해 확인 문제:
 * 문제: maxTurns는 TypeScript for 문의 반복 횟수를 제한하나요, Runner.run 내부 agent loop를 제한하나요?
 * 풀이: maxTurns는 runner.run 호출 옵션으로 전달되므로 SDK 내부 agent loop의 최대 turn 수를 제한합니다.
 * 정답: Runner.run 내부 agent loop
 * 왜 이 문제가 필요한가: 이 파일에 loop가 두 층으로 존재한다는 점을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * OpenAI Agents SDK의 tool은 agent가 모델 응답 중 호출할 수 있는 함수 기능입니다. tool()은 name, description,
 * zod parameters, execute를 받아 function tool을 만들고, Agent의 tools 배열에 들어갑니다. 이 예제에서 mark_completed는
 * 실제 외부 API가 아니라 local state.status를 completed로 바꾸는 workflow-control tool입니다. COMPLETION_MARKER는
 * tool 결과나 agent 출력에서 완료를 감지하기 위한 코드 측 약속입니다.
 * 이 단계의 핵심 요약 3줄:
 * tool()은 agent가 호출할 수 있는 function tool을 정의합니다.
 * zod parameters는 tool 입력 모양을 SDK에 알려줍니다.
 * mark_completed는 모델 작업 도구가 아니라 workflow 상태를 바꾸는 제어 도구입니다.
 *
 * 이해 확인 문제:
 * 문제: mark_completed tool의 execute가 바꾸는 값은 무엇인가요?
 * 풀이: execute 안에서 state.status = "completed"를 수행해 외부 workflow 상태를 완료로 바꿉니다.
 * 정답: state.status
 * 왜 이 문제가 필요한가: OpenAI SDK tool 호출이 TypeScript local state와 연결되는 지점을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 코드가 ProcessingStepAgent를 만들고 tools에 mark_completed를 넣은 뒤, TypeScript for 문에서
 * runner.run(processingAgent, input, { maxTurns: 4 })를 반복 호출한다는 점입니다. 한 번의 runner.run 안에서는 SDK 내부
 * agent loop가 돌고, 바깥 for 문은 workflow 단계 반복과 maxIterations 종료를 담당합니다.
 * 한 문장 요약: 이 파일은 SDK 내부 agent loop와 TypeScript 외부 workflow loop를 분리해 ADK LoopAgent를 설명합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 완료를 감지하는 두 경로는 무엇인가요?
 * 풀이: mark_completed tool이 state.status를 바꾸는 경로와 finalOutput 문자열에 COMPLETION_MARKER가 포함되는 경로가 있습니다.
 * 정답: state.status 변경, COMPLETION_MARKER 포함
 * 왜 이 문제가 필요한가: SDK tool 실행과 텍스트 출력 감지를 모두 읽어야 loop 종료를 이해할 수 있기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일을 읽을 때 가장 중요한 구분은 "Runner.run의 내부 loop"와 "runOpenAiLoopWorkflow의 외부 loop"입니다.
 * OpenAI Agents SDK는 한 번의 Runner.run 안에서 모델 응답, tool call, finalOutput 판정을 처리합니다. 이 예제는 거기에
 * TypeScript for 문을 한 겹 더 씌워, 하나의 workflow 단계를 여러 번 수행할 수 있게 합니다. ProcessingStepAgent는
 * mark_completed tool을 갖고 있고, 그 tool은 zod schema로 입력을 받고 execute에서 local state를 바꿉니다.
 * 따라서 이 코드는 단순 반복문이 아니라, SDK tool 호출을 외부 workflow 상태와 연결해 loop 종료를 제어하는 구조입니다.
 *
 * 이해 확인 문제:
 * 문제: maxTurns와 maxIterations를 같은 의미로 보면 어떤 오해가 생기나요?
 * 풀이: maxTurns는 한 번의 SDK agent 실행 내부 제한이고, maxIterations는 workflow가 runner.run을 몇 번 호출할지 정하는 외부 제한입니다.
 * 정답: SDK 내부 loop 제한과 workflow 외부 loop 제한을 혼동하게 됩니다.
 * 왜 이 문제가 필요한가: 이 파일의 두 계층 loop를 정확히 읽기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Runner.run 내부에도 agent loop가 있고, for 문은 외부 workflow loop입니다.
 * - 2단계에서 알아야 할 핵심: tool()과 zod parameters, execute가 agent 행동을 TypeScript 상태와 연결합니다.
 * - 원문이 말하는 핵심: ProcessingStepAgent를 반복 실행하며 mark_completed tool과 COMPLETION_MARKER로 종료를 감지합니다.
 * - 문제를 통해 확인해야 할 핵심: maxTurns와 maxIterations, state.status와 finalOutput marker를 구분해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-loop.ts
 */

/** agent 출력이나 tool 결과에서 loop 완료를 알아보기 위한 약속된 문자열입니다. */
export const COMPLETION_MARKER: string = "STATUS: completed";

const DEFAULT_LOOP_TASK: string =
  "Perform one step of a longer learning workflow and mark it complete when ready.";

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

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 loop 기록에 저장할 수 있게 텍스트로 바꿉니다. */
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
 * mark_completed 입력 schema와 loop 상태 타입을 읽는 법
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * 프로그램에는 "값"과 "값의 모양"이 함께 등장합니다. 값은 실제로 전달되는 데이터이고, 값의 모양은
 * 그 데이터가 어떤 구조여야 하는지에 대한 약속입니다. 예를 들어 택배 송장에 받는 사람 이름이
 * 반드시 문자열로 들어가야 하듯, tool 입력에도 "reason은 문자열이어야 한다"는 약속이 필요합니다.
 * TypeScript type은 개발 중 코드를 읽고 검사하는 약속이고, zod schema는 실행 중 들어온 실제 값을
 * 검사할 수 있는 약속입니다. 초보자가 자주 헷갈리는 지점은 "타입을 적었으니 실행 중 검증도 자동으로
 * 되겠지"라고 생각하는 부분입니다. TypeScript type은 실행 후에는 사라지므로, 외부 입력 검증에는
 * zod 같은 runtime schema가 따로 필요합니다.
 * 이 단계의 핵심 요약 3줄:
 * 실제 데이터와 데이터 모양에 대한 약속은 구분해서 봐야 합니다.
 * TypeScript type은 개발 중 검사에 강하고, zod schema는 실행 중 값 검사에 강합니다.
 * agent tool 입력처럼 외부에서 들어오는 값은 runtime schema로 모양을 확인해야 안전합니다.
 *
 * 이해 확인 문제:
 * 문제: 어떤 함수가 { reason: "done" } 같은 값을 외부에서 받는다면, TypeScript type과 zod schema 중 실행 중 값 검증에 직접 쓰이는 것은 무엇인가요?
 * 풀이: TypeScript type은 컴파일 단계의 힌트라 실행 중에는 남지 않습니다. zod schema는 JavaScript 객체로 남아 실제 값을 검사할 수 있습니다.
 * 정답: zod schema
 * 왜 이 문제가 필요한가: tool parameters가 단순 타입 주석이 아니라 실행 중 입력 모양을 설명하는 schema라는 점을 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * OpenAI Agents SDK의 tool은 모델이 호출할 수 있는 함수입니다. tool을 만들 때 parameters에 zod schema를 넣으면
 * SDK와 모델에게 "이 함수는 이런 모양의 입력을 받는다"고 알려줄 수 있습니다. z.object({...})는 객체 모양을 만들고,
 * z.string()은 그 객체 안의 특정 필드가 문자열이어야 한다고 말합니다. z.infer<typeof Schema>는 이미 만들어 둔
 * zod schema에서 TypeScript 타입을 뽑아내는 API입니다. 이렇게 하면 입력 모양의 진짜 기준을 zod schema 하나로 두고,
 * TypeScript 타입은 거기서 자동으로 따라오게 만들 수 있습니다.
 * 이 단계의 핵심 요약 3줄:
 * z.object는 객체 입력의 전체 모양을 정의합니다.
 * z.string은 특정 필드가 문자열이어야 한다는 규칙을 정의합니다.
 * z.infer는 zod schema에서 TypeScript 타입을 만들어 schema와 type의 중복을 줄입니다.
 *
 * 이해 확인 문제:
 * 문제: const UserSchema = z.object({ name: z.string() })가 있을 때, z.infer<typeof UserSchema>가 만드는 타입의 핵심 모양은 무엇인가요?
 * 풀이: UserSchema는 name이라는 문자열 필드를 가진 객체 schema입니다. z.infer는 이 schema를 TypeScript 타입으로 바꿉니다.
 * 정답: { name: string }
 * 왜 이 문제가 필요한가: MarkCompletedInput이 MarkCompletedParameters와 따로 노는 타입이 아니라 schema에서 나온 타입임을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 MarkCompletedParameters가 mark_completed tool의 입력 schema이고, reason 필드는 완료 이유를 담는
 * 문자열이라는 점입니다. MarkCompletedInput은 그 schema에서 뽑아낸 TypeScript 타입입니다. LoopStatus는 loop 상태를
 * 아무 문자열이나 받지 않고 "pending" 또는 "completed" 두 값으로만 제한합니다. LoopWorkflowState는 Runner.run을
 * 여러 번 호출하는 외부 workflow loop가 실행 사이에 들고 다니는 작은 상태 객체입니다. 즉 이 코드는 "agent가 완료라고
 * 말할 때 어떤 입력을 받아야 하는가"와 "TypeScript 쪽 loop는 현재 완료됐는지 아닌지를 어떻게 기억하는가"를 정의합니다.
 * 한 문장 요약: 이 부분은 mark_completed tool의 입력 계약과 외부 loop의 완료 상태 계약을 한곳에서 정의합니다.
 *
 * 이해 확인 문제:
 * 문제: reason이 number가 아니라 string이어야 한다는 규칙은 어느 줄의 API가 표현하나요?
 * 풀이: reason 필드 오른쪽에 z.string()이 있으므로, 이 필드는 문자열이어야 한다는 runtime schema 규칙이 됩니다.
 * 정답: reason: z.string()
 * 왜 이 문제가 필요한가: z.object의 전체 구조와 z.string의 개별 필드 규칙을 분리해서 읽기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 코드가 처음 헷갈리는 이유는 TypeScript type과 zod schema가 나란히 나오기 때문입니다. 둘 다 "값의 모양"을
 * 말하는 것처럼 보이지만 쓰이는 시점이 다릅니다. zod schema는 실행 중 agent tool로 들어오는 실제 입력을 설명하고,
 * TypeScript type은 코드 작성자가 그 입력을 어떤 타입으로 다룰지 알려줍니다. 그래서 MarkCompletedParameters를
 * 먼저 z.object로 만들고, MarkCompletedInput은 z.infer로 거기서 뽑아냅니다. 이렇게 하면 tool의 입력 계약이 한 곳에
 * 모이고, execute 함수의 input 타입도 같은 계약을 따릅니다. 그 아래의 LoopStatus와 LoopWorkflowState는 tool 입력이
 * 아니라 workflow 자체의 상태 계약입니다. pending이면 계속 돌고, completed이면 멈출 수 있습니다. 전체적으로 이 부분은
 * "tool이 받을 데이터의 모양"과 "loop가 기억할 상태의 모양"을 분리해서 명확히 적어 둔 코드로 이해하면 됩니다.
 *
 * 이해 확인 문제:
 * 문제: MarkCompletedParameters와 LoopWorkflowState는 둘 다 객체 모양과 관련 있지만, 각각 어느 쪽 계약을 설명하나요?
 * 풀이: MarkCompletedParameters는 mark_completed tool이 받을 입력 모양입니다. LoopWorkflowState는 TypeScript 외부 loop가 실행 사이에 저장하는 상태 모양입니다.
 * 정답: MarkCompletedParameters는 tool 입력 계약, LoopWorkflowState는 workflow 상태 계약
 * 왜 이 문제가 필요한가: tool 호출 데이터와 loop 내부 상태를 같은 것으로 오해하지 않기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: TypeScript type과 zod schema는 모두 값의 모양을 다루지만, 실행 중 검증은 zod가 맡습니다.
 * - 2단계에서 알아야 할 핵심: z.object, z.string, z.infer를 함께 쓰면 runtime schema와 TypeScript 타입을 연결할 수 있습니다.
 * - 원문이 말하는 핵심: mark_completed 입력은 reason 문자열을 받고, loop 상태는 pending/completed 중 하나로 제한됩니다.
 * - 문제를 통해 확인해야 할 핵심: tool 입력 계약과 workflow 상태 계약을 분리해서 읽어야 합니다.
 */
/** mark_completed tool이 받을 입력 모양을 zod schema로 정의합니다. */
const MarkCompletedParameters = z.object({
  /**
   * reason은 agent가 왜 loop를 완료로 판단했는지 적어 주는 설명입니다.
   * z.string()은 "이 필드는 문자열이어야 한다"는 zod의 runtime 검증 API입니다.
   */
  reason: z.string(),
});

/**
 * z.infer는 zod schema에서 TypeScript 타입을 뽑아내는 API입니다.
 * 즉 MarkCompletedInput은 { reason: string }을 직접 중복해서 쓰지 않고,
 * MarkCompletedParameters라는 schema를 기준으로 자동 생성한 입력 타입입니다.
 */
type MarkCompletedInput = z.infer<typeof MarkCompletedParameters>;

/**
 * loop가 계속 진행 중인지 완료되었는지 나타내는 작은 상태값입니다.
 * "pending" | "completed"는 문자열 union type으로, 아무 문자열이나 허용하지 않고
 * 이 두 상태만 workflow 상태로 쓸 수 있게 제한합니다.
 */
export type LoopStatus = "pending" | "completed";

/**
 * TypeScript orchestration loop가 agent 실행 사이에 들고 있는 상태입니다.
 * Runner.run()이 한 번 끝나도 이 객체는 바깥 loop에 남아 다음 반복에서
 * "이미 완료됐는가?"를 판단하는 기준이 됩니다.
 */
export type LoopWorkflowState = {
  /** 현재 workflow가 계속 진행 중인지, 완료되었는지 저장하는 단일 출처 상태입니다. */
  status: LoopStatus;
};

/** loop 실행이 끝난 뒤 반복 횟수, 종료 이유, 각 단계 출력을 보여주는 결과입니다. */
export type LoopWorkflowResult = {
  task: string;
  status: LoopStatus;
  iterations: number;
  stoppedBy: "completed" | "maxIterations";
  stepOutputs: Array<string>;
  modelName: string;
};

/** CLI와 테스트에서 loop 진행 상황을 관찰하기 위해 주입하는 로그 함수입니다. */
export type LoopWorkflowLogger = (message: string) => void;

/** loop task, 반복 제한, 초기 상태, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunLoopWorkflowOptions = {
  task?: string;
  maxIterations?: number;
  initialStatus?: LoopStatus;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  log?: LoopWorkflowLogger;
};

/** agent가 local loop state를 완료로 바꾸기 위해 호출할 수 있는 function tool입니다. */
export type MarkCompletedTool = FunctionTool<
  unknown,
  typeof MarkCompletedParameters,
  string
>;

/** 현재 state만 보고 loop가 끝났는지 판단하는 작은 상태 확인 함수입니다. */
export function isLoopComplete(state: LoopWorkflowState): boolean {
  return state.status === "completed";
}

/**
 * agent가 완료를 선언할 때 쓰는 tool을 만듭니다.
 * execute 안에서 local state를 직접 바꾸므로, 모델 출력과 TypeScript 상태가 연결됩니다.
 */
export function createMarkCompletedTool(
  state: LoopWorkflowState,
): MarkCompletedTool {
  const markCompletedTool: MarkCompletedTool = tool({
    name: "mark_completed",
    description:
      "Mark the local loop state as completed when the processing task is done.",
    parameters: MarkCompletedParameters,
    execute: async (input: MarkCompletedInput): Promise<string> => {
      state.status = "completed";
      return `${COMPLETION_MARKER} (${input.reason})`;
    },
  });
  return markCompletedTool;
}

/**
 * ProcessingStepAgent를 최대 maxIterations번 반복 실행합니다.
 * "상태 확인 -> 한 단계 실행 -> 출력 기록 -> 완료 신호 확인" 순서가 LoopAgent 패턴의 핵심입니다.
 */
export async function runOpenAiLoopWorkflow(
  options: RunLoopWorkflowOptions = {},
): Promise<LoopWorkflowResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const task: string = options.task?.trim() || DEFAULT_LOOP_TASK;
  const maxIterations: number = options.maxIterations ?? 10;
  const logger: LoopWorkflowLogger | undefined = options.log;
  const state: LoopWorkflowState = {
    status: options.initialStatus ?? "pending",
  };
  const stepOutputs: Array<string> = [];

  /**
   * agent 구성 단계입니다.
   * agent는 한 번에 한 단위만 처리하고, 완료되면 mark_completed tool을 호출하도록 지시받습니다.
   */
  const processingAgent: Agent = new Agent({
    name: "ProcessingStepAgent",
    model: config.backendModel,
    instructions: [
      "You are one step in an iterative workflow.",
      "Do only one useful unit of work per turn.",
      "When the task is complete, call the mark_completed tool.",
      "If the task is not complete, explain the next pending step briefly.",
    ].join("\n"),
    tools: [createMarkCompletedTool(state)],
  });

  /**
   * loop orchestration 단계입니다.
   * TypeScript for 문이 반복 횟수를 통제하고, state와 COMPLETION_MARKER가 종료 조건을 담당합니다.
   */
  let iterations: number = 0;
  for (let turn: number = 1; turn <= maxIterations; turn += 1) {
    if (isLoopComplete(state)) {
      break;
    }

    const modelInput: string = [
      `Task: ${task}`,
      `Current status: ${state.status}`,
      `Iteration: ${turn} of ${maxIterations}`,
    ].join("\n");
    logger?.(["[loop] model input", modelInput].join("\n"));
    const runResult = await runner.run(
      processingAgent,
      modelInput,
      { maxTurns: 4 },
    );
    const stepOutput: string = toTextOutput(runResult.finalOutput).trim();
    iterations = turn;
    stepOutputs.push(stepOutput);
    logger?.(
      [
        "[loop] model response",
        stepOutput.length === 0 ? "<empty>" : stepOutput,
      ].join("\n"),
    );

    if (stepOutput.includes(COMPLETION_MARKER)) {
      state.status = "completed";
    }
  }

  const result: LoopWorkflowResult = {
    task,
    status: state.status,
    iterations,
    stoppedBy: isLoopComplete(state) ? "completed" : "maxIterations",
    stepOutputs,
    modelName: config.backendModel,
  };
  return result;
}

/** loop 실행 결과를 상태, 반복 횟수, 단계별 출력이 보이는 보고서 문자열로 바꿉니다. */
export function formatLoopWorkflowResult(result: LoopWorkflowResult): string {
  const report: string = [
    `Task: ${result.task}`,
    `Model: ${result.modelName}`,
    `Status: ${result.status}`,
    `Iterations: ${result.iterations}`,
    `Stopped by: ${result.stoppedBy}`,
    "",
    "### Step Outputs",
    result.stepOutputs.length === 0 ? "- None" : result.stepOutputs.join("\n"),
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiLoopWorkflow({ log: console.log })
    .then((result: LoopWorkflowResult): void => {
      console.log(formatLoopWorkflowResult(result));
    })
    .catch(reportCliError);
}
