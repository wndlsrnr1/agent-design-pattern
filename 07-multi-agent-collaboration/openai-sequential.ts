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
 * 이 파일을 읽는 법: ADK SequentialAgent를 OpenAI Agents SDK의 명시적 Runner.run 체인으로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK에서 Agent는 상태 머신 전체가 아니라, 모델과 instructions, tools, handoffs를 가진 실행 정의입니다.
 * Runner.run(agent, input)는 그 Agent를 한 번의 SDK agent loop로 실행하고 finalOutput을 돌려줍니다.
 * 따라서 여러 단계를 잇는 workflow는 "SDK가 자동으로 이어준다"가 아니라 TypeScript 코드가 각 Runner.run 결과를 받고
 * 다음 Runner.run의 input을 직접 구성하는 방식으로 만들어집니다.
 * 이 단계의 핵심 요약 3줄:
 * Agent는 한 단계 역할 정의이고 Runner.run은 그 역할의 실행 단위입니다.
 * SDK finalOutput은 다음 TypeScript 코드가 받아서 써야 합니다.
 * 여러 단계 workflow는 Runner.run 호출들을 코드로 배선해서 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: 두 Agent를 같은 파일에 만들면 자동으로 첫 Agent 결과가 둘째 Agent에게 전달되나요?
 * 풀이: 아닙니다. 각 Runner.run은 독립 실행이므로 결과를 꺼내 다음 input에 직접 넣어야 합니다.
 * 정답: 자동 전달되지 않습니다.
 * 왜 이 문제가 필요한가: SequentialAgent를 SDK 코드로 바꿀 때 외부 orchestration이 필요함을 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * 이 예제의 핵심 OpenAI SDK 개념은 finalOutput을 local state로 보존하는 것입니다.
 * SDK Agent 객체 자체에 "다음 단계용 data 슬롯"이 있는 것이 아니므로, TypeScript의 SequentialWorkflowState가
 * state.data를 들고 있습니다. processAgent의 instructions에는 state['data']를 분석하라고 쓰지만, 실제로 그 값을
 * 모델에게 보여주는 일은 processInput 문자열을 만드는 코드가 합니다.
 * 이 단계의 핵심 요약 3줄:
 * finalOutput은 SDK 실행 결과이고 local state는 예제 코드가 만든 보관소입니다.
 * Agent instructions만으로 state 값이 자동 주입되지는 않습니다.
 * processInput을 구성해야 Step2ProcessAgent가 state.data를 볼 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: Step2ProcessAgent instructions에 state['data']가 있어도 processInput에 값을 넣지 않으면 충분한가요?
 * 풀이: instructions는 무엇을 해야 하는지 말할 뿐 실제 데이터 내용을 제공하지 않습니다.
 * 정답: 충분하지 않습니다. processInput에 state.data를 넣어야 합니다.
 * 왜 이 문제가 필요한가: SDK instructions와 실제 runtime input의 차이를 구분하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 코드가 Step1FetchAgent를 runner.run으로 실행하고, finalOutput을 state.data에 저장한 뒤,
 * state['data'] 내용이 들어간 processInput을 만들어 Step2ProcessAgent를 다시 runner.run으로 실행한다는 점입니다.
 * 즉 ADK SequentialAgent를 OpenAI Agents SDK에서는 두 Agent 정의와 두 Runner.run 호출, 그리고 local state로 표현합니다.
 * 한 문장 요약: 이 파일은 SDK가 아니라 TypeScript 코드가 finalOutput을 state.data로 보존해 다음 Agent 입력을 만드는 sequential workflow입니다.
 *
 * 이해 확인 문제:
 * 문제: 이 코드에서 Step2ProcessAgent가 실제 데이터를 보게 되는 지점은 어디인가요?
 * 풀이: processInput 배열에 `state['data']:\n${state.data}`가 들어가고 그것이 runner.run의 input이 됩니다.
 * 정답: processInput
 * 왜 이 문제가 필요한가: Agent instructions와 runner input 중 실제 데이터 전달 위치를 찾기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 sequential pattern을 OpenAI Agents SDK가 어떻게 자동 제공하는지가 아니라, SDK의 기본 실행 단위들을
 * TypeScript로 어떻게 이어 붙이는지를 보여줍니다. Agent는 Step1FetchAgent와 Step2ProcessAgent처럼 역할을 정의하고,
 * Runner는 각 Agent를 실행해 finalOutput을 돌려줍니다. 이 finalOutput은 SDK 내부 state에 자동 저장되는 것이 아니라
 * 예제 코드의 state.data에 들어갑니다. 그리고 processInput이 그 값을 다시 모델 입력으로 노출합니다.
 * 따라서 이 코드는 "SequentialAgent 클래스 대체"가 아니라 "Runner.run 결과를 local state로 보존해 다음 Runner.run 입력을 만드는 방식"으로 읽어야 합니다.
 *
 * 이해 확인 문제:
 * 문제: state.data를 만들었지만 processInput에 넣지 않으면 OpenAI Agents SDK가 자동으로 찾아서 넣어주나요?
 * 풀이: 이 예제에는 그런 자동 주입이 없습니다. 모델에게 보이는 것은 runner.run에 전달한 input입니다.
 * 정답: 아니요.
 * 왜 이 문제가 필요한가: local state와 model-visible input을 구분하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Agent는 실행 정의이고 Runner.run은 한 단계 실행입니다.
 * - 2단계에서 알아야 할 핵심: finalOutput을 local state에 저장해도 input에 넣어야 다음 Agent가 봅니다.
 * - 원문이 말하는 핵심: Step1FetchAgent finalOutput -> state.data -> processInput -> Step2ProcessAgent 흐름입니다.
 * - 문제를 통해 확인해야 할 핵심: state.data 보존과 processInput 주입이 둘 다 있는지 봐야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-sequential.ts
 */

const DEFAULT_INPUT: string =
  "Fetch a compact explanation of multi-agent collaboration and summarize it.";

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

/** Step1의 결과를 Step2로 넘기기 위해 보관하는 local workflow state입니다. */
export type SequentialWorkflowState = {
  data: string;
};

/** sequential workflow가 학습자에게 보여주는 입력, 중간 데이터, 최종 요약입니다. */
export type SequentialWorkflowResult = {
  input: string;
  data: string;
  summary: string;
  modelName: string;
};

/** 입력 문장, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunSequentialWorkflowOptions = {
  input?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

/**
 * Step1FetchAgent -> Step2ProcessAgent 순서로 실행합니다.
 * 이 함수의 핵심은 SDK에 숨기지 않고 state.data를 직접 만들고 다음 agent 입력에 넣는 것입니다.
 */
export async function runOpenAiSequentialWorkflow(
  options: RunSequentialWorkflowOptions = {},
): Promise<SequentialWorkflowResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const input: string = options.input?.trim() || DEFAULT_INPUT;

  /**
   * agent 구성 단계입니다.
   * 첫 agent는 원자료만, 두 번째 agent는 state['data'] 분석만 담당하도록 역할을 좁힙니다.
   */
  const fetchAgent: Agent = new Agent({
    name: "Step1FetchAgent",
    model: config.backendModel,
    instructions: [
      "You are Step 1 in a sequential pipeline.",
      "Fetch or draft the source information requested by the user.",
      "Return only the source data for the next step.",
    ].join("\n"),
  });

  const processAgent: Agent = new Agent({
    name: "Step2ProcessAgent",
    model: config.backendModel,
    instructions: [
      "You are Step 2 in a sequential pipeline.",
      "Analyze the information found in state['data'].",
      "Return only a concise summary.",
    ].join("\n"),
  });

  /**
   * 순차 state 전달 단계입니다.
   * fetch 결과를 state.data에 저장하고, processAgent 입력에 사람이 읽는 형태로 포함합니다.
   */
  const fetchRun = await runner.run(fetchAgent, input, { maxTurns: 4 });
  const state: SequentialWorkflowState = {
    data: toTextOutput(fetchRun.finalOutput).trim(),
  };
  if (state.data.length === 0) {
    throw new Error("Step1FetchAgent completed without state data.");
  }

  const processInput: string = [
    "Analyze the information found in state['data'] and provide a summary.",
    `state['data']:\n${state.data}`,
  ].join("\n\n");
  const processRun = await runner.run(processAgent, processInput, {
    maxTurns: 4,
  });
  const summary: string = toTextOutput(processRun.finalOutput).trim();
  if (summary.length === 0) {
    throw new Error("Step2ProcessAgent completed without a summary.");
  }

  const result: SequentialWorkflowResult = {
    input,
    data: state.data,
    summary,
    modelName: config.backendModel,
  };
  return result;
}

/** sequential 실행 결과를 state와 summary가 나뉘어 보이는 보고서 문자열로 바꿉니다. */
export function formatSequentialWorkflowResult(
  result: SequentialWorkflowResult,
): string {
  const report: string = [
    `Input: ${result.input}`,
    `Model: ${result.modelName}`,
    "",
    "### state['data']",
    result.data,
    "",
    "### Summary",
    result.summary,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiSequentialWorkflow()
    .then((result: SequentialWorkflowResult): void => {
      console.log(formatSequentialWorkflowResult(result));
    })
    .catch(reportCliError);
}
