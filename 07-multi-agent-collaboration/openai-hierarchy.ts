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
 * 이 파일을 읽는 법: Google ADK hierarchy를 OpenAI Agents SDK의 handoffs 개념으로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK의 Agent는 단순 프롬프트 문자열이 아니라, instructions, tools, handoffs, model을 가진 실행 가능한
 * 역할 정의입니다. Runner.run()이 Agent를 실행하면 SDK 내부 agent loop는 모델 응답을 보고 final output, tool call,
 * handoff 요청 중 무엇이 나왔는지 판단합니다. hierarchy를 이해하려면 먼저 "Agent는 다른 Agent로 넘길 수 있는
 * 실행 단위이고, Runner는 그 전환까지 포함해 실행 루프를 관리한다"는 점을 알아야 합니다.
 * 이 단계의 핵심 요약 3줄:
 * Agent는 instructions뿐 아니라 handoffs까지 가질 수 있는 SDK 실행 단위입니다.
 * Runner.run()은 final output, tool call, handoff를 처리하는 agent loop를 돌립니다.
 * hierarchy는 여러 Agent 정의를 Runner의 실행 루프 안에서 연결하는 방식입니다.
 *
 * 이해 확인 문제:
 * 문제: handoffs 목록은 Runner 설정인가요, Agent 설정인가요?
 * 풀이: 어떤 agent가 누구에게 넘길 수 있는지는 해당 agent의 역할 정의에 속하므로 Agent 설정입니다.
 * 정답: Agent 설정
 * 왜 이 문제가 필요한가: CoordinatorAgent 안에 handoffs가 들어가는 이유를 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * OpenAI Agents SDK에서 handoff는 "다른 agent에게 처리를 넘기는 특수한 전환"입니다.
 * SDK 문맥에서 handoff 대상 agent는 handoffs 배열로 노출되고, handoffDescription은 모델이 어떤 agent로 넘길지
 * 판단하는 설명 힌트입니다. Agent.create()는 handoff가 있는 agent의 출력 타입 추론을 돕는 SDK 생성 방식입니다.
 * tool 호출은 기능 결과를 받아 현재 agent가 계속 진행하는 흐름이고, handoff는 현재 agent가 specialist agent로
 * 실행 흐름을 바꾸는 흐름입니다.
 * 이 단계의 핵심 요약 3줄:
 * handoffs 배열은 coordinator가 넘길 수 있는 specialist agent 목록입니다.
 * handoffDescription은 모델이 위임 대상을 고르는 데 쓰는 설명입니다.
 * tool은 기능 호출, handoff는 agent 전환이라는 점이 다릅니다.
 *
 * 이해 확인 문제:
 * 문제: GreeterAgent의 handoffDescription은 왜 필요한가요?
 * 풀이: CoordinatorAgent가 사용자 요청을 보고 GreeterAgent가 인사 담당임을 판단하는 힌트가 되기 때문입니다.
 * 정답: handoff 대상 선택을 돕기 위해서입니다.
 * 왜 이 문제가 필요한가: handoff가 단순 배열 등록이 아니라 모델 판단을 위한 metadata를 포함함을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 코드가 GreeterAgent와 TaskSpecialistAgent를 specialist로 정의하고, CoordinatorAgent를
 * Agent.create({ handoffs: [greeter, taskSpecialist] })로 만든다는 점입니다. 실행은 runner.run(coordinator, request)로
 * 시작하지만, SDK agent loop 안에서 coordinator는 필요하면 handoff를 통해 specialist로 전환할 수 있습니다.
 * 한 문장 요약: 이 파일은 OpenAI Agents SDK의 handoffs 배열과 handoffDescription으로 hierarchy delegation을 구성합니다.
 *
 * 이해 확인 문제:
 * 문제: CoordinatorAgent가 specialist에게 넘길 수 있게 만드는 코드 조각은 무엇인가요?
 * 풀이: Agent.create 설정 안의 handoffs: [greeter, taskSpecialist]가 가능한 위임 대상을 등록합니다.
 * 정답: handoffs: [greeter, taskSpecialist]
 * 왜 이 문제가 필요한가: hierarchy workflow의 SDK 연결 지점을 정확히 찾기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 "agent 세 개가 있다"가 아니라 "OpenAI Agents SDK에서 agent 전환 가능성을 어떻게 선언하는가"를 보여줍니다.
 * 먼저 Agent가 tools와 handoffs를 포함할 수 있는 실행 단위이고 Runner.run()이 그 실행 루프를 관리한다는 배경을 봐야 합니다.
 * 그다음 handoff가 tool 호출과 달리 specialist agent로 실행 흐름을 전환하는 기능이라는 점을 알아야 합니다.
 * 이 배경을 가지고 코드를 읽으면 GreeterAgent와 TaskSpecialistAgent는 직접 실행 대상이 아니라 CoordinatorAgent가
 * 넘길 수 있는 specialist 후보이고, CoordinatorAgent의 handoffs 배열이 hierarchy workflow의 핵심입니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 runner.run()을 GreeterAgent로 바로 시작하면 무엇을 잃게 되나요?
 * 풀이: CoordinatorAgent가 요청을 보고 specialist로 전환하는 handoff 과정을 볼 수 없습니다.
 * 정답: coordinator 기반 handoff workflow
 * 왜 이 문제가 필요한가: hierarchy 예제의 중심이 specialist 자체가 아니라 coordinator의 handoff 구성임을 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Agent는 handoffs를 포함할 수 있고 Runner는 agent loop를 관리합니다.
 * - 2단계에서 알아야 할 핵심: handoff는 tool 호출이 아니라 specialist agent로 실행 흐름을 바꾸는 SDK 기능입니다.
 * - 원문이 말하는 핵심: CoordinatorAgent가 GreeterAgent와 TaskSpecialistAgent를 handoff 후보로 등록합니다.
 * - 문제를 통해 확인해야 할 핵심: Agent.create의 handoffs 배열과 specialist의 handoffDescription을 봐야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-hierarchy.ts
 */

const DEFAULT_REQUEST: string =
  "Greet the learner and then explain that the predefined task is complete.";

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

/** Agent 출력이 문자열이 아니어도 다음 단계나 CLI에서 읽을 수 있게 텍스트로 바꿉니다. */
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

/** hierarchy 예제에서 함께 움직이는 coordinator와 specialist agent 묶음입니다. */
export type OpenAiHierarchyAgents = {
  coordinator: Agent;
  greeter: Agent;
  taskSpecialist: Agent;
};

/** coordinator 실행 후 학습자가 확인할 최종 응답과 handoff 대상 목록입니다. */
export type HierarchyResult = {
  request: string;
  finalResponse: string;
  handoffTargets: Array<string>;
  modelName: string;
};

/** CLI와 테스트에서 hierarchy 모델 입출력만 관찰하기 위해 주입하는 로그 함수입니다. */
export type HierarchyLogger = (message: string) => void;

/** 실행 요청, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunHierarchyOptions = {
  request?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  log?: HierarchyLogger;
};

/**
 * coordinator와 specialist 두 명을 구성합니다.
 * handoffDescription은 coordinator가 "어떤 specialist에게 넘길지" 판단하는 힌트입니다.
 */
export function buildOpenAiHierarchyAgents(
  config: CodexOAuthRuntimeConfig,
): OpenAiHierarchyAgents {
  /** specialist 구성 단계: 각 agent는 하나의 좁은 역할만 맡습니다. */
  const greeter: Agent = new Agent({
    name: "GreeterAgent",
    model: config.backendModel,
    handoffDescription: "Greets users in a friendly way.",
    instructions: [
      "You are a friendly greeter.",
      "Respond with a concise welcome message for the learner.",
    ].join("\n"),
  });

  const taskSpecialist: Agent = new Agent({
    name: "TaskSpecialistAgent",
    model: config.backendModel,
    handoffDescription:
      "Executes a predefined non-LLM style task and reports the result.",
    instructions: [
      "You are a task execution specialist.",
      "For this lesson, report exactly that the predefined task finished successfully.",
    ].join("\n"),
  });

  /** coordinator 구성 단계: 직접 처리보다 handoff를 우선하도록 instructions에 명시합니다. */
  const coordinator: Agent = Agent.create({
    name: "CoordinatorAgent",
    model: config.backendModel,
    instructions: [
      "You coordinate a tiny hierarchy of specialist agents.",
      "If the user asks for a greeting, hand off to GreeterAgent.",
      "If the user asks for task execution, hand off to TaskSpecialistAgent.",
      "Choose the specialist instead of doing specialist work yourself.",
    ].join("\n"),
    handoffs: [greeter, taskSpecialist],
  });

  return {
    coordinator,
    greeter,
    taskSpecialist,
  };
}

/**
 * 사용자 요청을 coordinator에게 보내 hierarchy 흐름을 실행합니다.
 * 실제 위임 판단은 SDK와 모델이 수행하지만, 코드는 가능한 handoff 대상을 명확히 제공해야 합니다.
 */
export async function runOpenAiHierarchy(
  options: RunHierarchyOptions = {},
): Promise<HierarchyResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const request: string = options.request?.trim() || DEFAULT_REQUEST;
  const logger: HierarchyLogger | undefined = options.log;
  const hierarchy: OpenAiHierarchyAgents = buildOpenAiHierarchyAgents(config);

  logger?.(["[hierarchy] model input", request].join("\n"));
  const runResult = await runner.run(hierarchy.coordinator, request, {
    maxTurns: 8,
  });
  const finalResponse: string = toTextOutput(runResult.finalOutput).trim();
  logger?.(
    [
      "[hierarchy] model response",
      finalResponse.length === 0 ? "<empty>" : finalResponse,
    ].join("\n"),
  );
  if (finalResponse.length === 0) {
    throw new Error("CoordinatorAgent completed without a final response.");
  }

  const result: HierarchyResult = {
    request,
    finalResponse,
    handoffTargets: [hierarchy.greeter.name, hierarchy.taskSpecialist.name],
    modelName: config.backendModel,
  };
  return result;
}

/** hierarchy 실행 결과를 CLI에서 읽기 쉬운 보고서 문자열로 바꿉니다. */
export function formatHierarchyResult(result: HierarchyResult): string {
  const report: string = [
    `Request: ${result.request}`,
    `Model: ${result.modelName}`,
    `Handoff targets: ${result.handoffTargets.join(", ")}`,
    "",
    "### Final Response",
    result.finalResponse,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiHierarchy({ log: console.log })
    .then((result: HierarchyResult): void => {
      console.log(formatHierarchyResult(result));
    })
    .catch(reportCliError);
}
