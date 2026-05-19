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
 * 이 파일을 읽는 법: ParallelAgent 개념을 OpenAI Agents SDK의 여러 Runner.run 호출과 Promise.all로 분해한 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK에서 Agent는 독립 실행 가능한 역할 정의이고, Runner.run(agent, input)는 Promise를 반환하는 비동기 실행입니다.
 * 즉 여러 Agent가 서로의 finalOutput을 필요로 하지 않는다면, 여러 Runner.run Promise를 동시에 시작할 수 있습니다.
 * 중요한 배경은 "SDK Agent를 병렬로 만든다"가 아니라 "TypeScript 비동기 orchestration으로 여러 SDK 실행을 동시에 기다린다"입니다.
 * 이 단계의 핵심 요약 3줄:
 * Runner.run은 Promise 기반 비동기 agent 실행입니다.
 * 서로 독립적인 Agent 실행은 동시에 시작할 수 있습니다.
 * 병렬성은 OpenAI SDK 개념과 TypeScript Promise orchestration이 만나는 지점입니다.
 *
 * 이해 확인 문제:
 * 문제: WeatherFetcherAgent 결과가 NewsFetcherAgent 입력에 필요 없다면 두 Runner.run을 순서대로만 실행해야 하나요?
 * 풀이: 서로 의존하지 않는 Promise이므로 Promise.all로 동시에 기다릴 수 있습니다.
 * 정답: 아니요. 동시에 실행할 수 있습니다.
 * 왜 이 문제가 필요한가: OpenAI Agent 실행과 TypeScript 병렬 orchestration의 관계를 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * parallel workflow는 fan-out과 fan-in으로 나눠 읽어야 합니다. fan-out에서는 여러 specialist Agent를 각각 Runner.run으로
 * 실행하고 Promise.all로 동시에 기다립니다. fan-in에서는 그 finalOutput들을 state.weatherData, state.newsData처럼
 * 의미 있는 key로 분리 보관한 뒤, SynthesisAgent에게 하나의 input으로 넘깁니다. OpenAI Agents SDK의 Agent는 역할을 정의하고,
 * Promise.all과 state 구성은 이 파일의 TypeScript workflow 책임입니다.
 * 이 단계의 핵심 요약 3줄:
 * fan-out은 여러 Agent 실행 Promise를 동시에 시작하는 단계입니다.
 * fan-in은 finalOutput들을 의미 있는 key로 모아 다음 Agent input을 만드는 단계입니다.
 * SDK가 병렬 결과를 자동 합성하지 않으므로 SynthesisAgent input을 직접 구성합니다.
 *
 * 이해 확인 문제:
 * 문제: Promise.all 결과를 받은 뒤 왜 바로 SynthesisAgent를 실행하지 않고 state에 이름을 붙이나요?
 * 풀이: 어떤 출력이 날씨이고 어떤 출력이 뉴스인지 보존해야 synthesisInput을 정확히 만들 수 있습니다.
 * 정답: finalOutput의 의미를 잃지 않기 위해서입니다.
 * 왜 이 문제가 필요한가: fan-in에서 state.weatherData/newsData가 필요한 이유를 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 WeatherFetcherAgent와 NewsFetcherAgent가 각각 독립 Agent로 정의되고, Promise.all 안에서 두 runner.run이
 * 동시에 시작된다는 점입니다. 두 결과는 ParallelWorkflowState에 분리 저장되고, synthesisInput으로 합쳐져 SynthesisAgent의
 * Runner.run 입력이 됩니다. 즉 ParallelAgent를 SDK 전용 추상화로 숨기지 않고 TypeScript fan-out/fan-in으로 보여줍니다.
 * 한 문장 요약: 이 파일은 OpenAI Agent 실행 Promise 두 개를 fan-out하고, finalOutput을 state로 보존한 뒤 SynthesisAgent로 fan-in합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 fan-out을 만드는 코드 구조는 무엇인가요?
 * 풀이: Promise.all 배열 안에 weatherAgent와 newsAgent에 대한 runner.run 호출 두 개가 들어갑니다.
 * 정답: Promise.all([...runner.run(weatherAgent...), runner.run(newsAgent...)])
 * 왜 이 문제가 필요한가: 병렬 workflow의 시작 지점을 코드에서 찾기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 OpenAI Agents SDK가 제공하는 Agent 실행 단위를 TypeScript 비동기 흐름으로 병렬화하는 방법을 설명합니다.
 * Agent는 WeatherFetcherAgent, NewsFetcherAgent, SynthesisAgent처럼 각 역할을 정의하고, Runner.run은 각 Agent 실행을
 * Promise로 돌려줍니다. 서로 의존하지 않는 두 실행은 Promise.all로 fan-out되고, 결과는 의미를 잃지 않도록
 * weatherData와 newsData에 저장됩니다. 마지막으로 SynthesisAgent가 그 둘을 하나의 사용자 응답으로 합칩니다.
 * 그래서 이 코드는 "Promise.all 예제"가 아니라 "OpenAI Agents SDK의 독립 Agent 실행을 TypeScript workflow가 병렬로 조립하는 예제"입니다.
 *
 * 이해 확인 문제:
 * 문제: SynthesisAgent까지 Promise.all 안에 넣으면 왜 이 workflow가 깨지나요?``
 * 풀이: SynthesisAgent는 weather/news finalOutput이 필요하므로 fan-out 대상이 아니라 fan-in 단계에서 실행되어야 합니다.
 * 정답: SynthesisAgent는 두 결과에 의존하므로 병렬 시작 대상이 아닙니다.
 * 왜 이 문제가 필요한가: fan-out 대상과 fan-in 대상을 구분하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Runner.run은 Promise 기반 agent 실행이고 독립 실행은 병렬화할 수 있습니다.
 * - 2단계에서 알아야 할 핵심: fan-out은 Promise.all, fan-in은 state 보존과 SynthesisAgent input 구성입니다.
 * - 원문이 말하는 핵심: WeatherFetcherAgent/NewsFetcherAgent를 병렬 실행하고 SynthesisAgent가 finalOutput을 합칩니다.
 * - 문제를 통해 확인해야 할 핵심: SynthesisAgent는 병렬 대상이 아니라 두 결과를 받은 뒤 실행되는 fan-in agent입니다.
 *
 * Run:
 * `node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-parallel.ts`
 */

const DEFAULT_LOCATION: string = "Seoul";
const DEFAULT_TOPIC: string = "AI agents";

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

/** Agent 출력이 문자열이 아니어도 fan-in 단계에 넣을 수 있게 텍스트로 바꿉니다. */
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

/** 병렬로 얻은 두 출력을 fan-in 전까지 분리해 보관하는 local state입니다. */
export type ParallelWorkflowState = {
  weatherData: string;
  newsData: string;
};

/** parallel workflow가 학습자에게 보여주는 분리된 결과와 합성 결과입니다. */
export type ParallelWorkflowResult = {
  location: string;
  topic: string;
  weatherData: string;
  newsData: string;
  combinedSummary: string;
  modelName: string;
};

/** location/topic, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunParallelWorkflowOptions = {
  location?: string;
  topic?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

/**
 * WeatherFetcherAgent와 NewsFetcherAgent를 동시에 실행한 뒤 SynthesisAgent로 합칩니다.
 * Promise.all 부분이 fan-out, synthesisAgent 실행 부분이 fan-in입니다.
 */
export async function runOpenAiParallelWorkflow(
  options: RunParallelWorkflowOptions = {},
): Promise<ParallelWorkflowResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const location: string = options.location?.trim() || DEFAULT_LOCATION;
  const topic: string = options.topic?.trim() || DEFAULT_TOPIC;

  /**
   * agent 구성 단계입니다.
   * weather/news agent는 서로 독립적이고, synthesis agent만 두 결과를 모두 필요로 합니다.
   */
  const weatherAgent: Agent = new Agent({
    name: "WeatherFetcherAgent",
    model: config.backendModel,
    instructions:
      "Fetch a concise weather report for the given location. Return only weather data.",
  });
  const newsAgent: Agent = new Agent({
    name: "NewsFetcherAgent",
    model: config.backendModel,
    instructions:
      "Fetch a concise top news story for the given topic. Return only news data.",
  });
  const synthesisAgent: Agent = new Agent({
    name: "SynthesisAgent",
    model: config.backendModel,
    instructions:
      "Combine weather_data and news_data into one brief user-ready update.",
  });

  /**
   * fan-out 단계입니다.
   * 두 run 호출은 서로의 결과를 기다릴 필요가 없으므로 Promise.all로 동시에 시작합니다.
   */
  const [weatherRun, newsRun] = await Promise.all([
    runner.run(weatherAgent, `Location: ${location}`, { maxTurns: 4 }),
    runner.run(newsAgent, `Topic: ${topic}`, { maxTurns: 4 }),
  ]);

  /**
   * fan-in 준비 단계입니다.
   * 병렬 결과를 섞지 않고 별도 key에 저장해야 이후 합성 입력이 명확해집니다.
   */
  const state: ParallelWorkflowState = {
    weatherData: toTextOutput(weatherRun.finalOutput).trim(),
    newsData: toTextOutput(newsRun.finalOutput).trim(),
  };
  if (state.weatherData.length === 0 || state.newsData.length === 0) {
    throw new Error("Parallel data gathering completed with missing data.");
  }

  /** fan-in 단계입니다. synthesisAgent가 두 독립 결과를 하나의 사용자용 문장으로 합칩니다. */
  const synthesisInput: string = [
    `weather_data:\n${state.weatherData}`,
    `news_data:\n${state.newsData}`,
  ].join("\n\n");
  const synthesisRun = await runner.run(synthesisAgent, synthesisInput, {
    maxTurns: 4,
  });
  const combinedSummary: string = toTextOutput(
    synthesisRun.finalOutput,
  ).trim();
  if (combinedSummary.length === 0) {
    throw new Error("SynthesisAgent completed without a combined summary.");
  }

  const result: ParallelWorkflowResult = {
    location,
    topic,
    weatherData: state.weatherData,
    newsData: state.newsData,
    combinedSummary,
    modelName: config.backendModel,
  };
  return result;
}

/** parallel 실행 결과를 weather/news/combined 섹션으로 나누어 보여주는 보고서 문자열로 바꿉니다. */
export function formatParallelWorkflowResult(
  result: ParallelWorkflowResult,
): string {
  const report: string = [
    `Location: ${result.location}`,
    `Topic: ${result.topic}`,
    `Model: ${result.modelName}`,
    "",
    "### Weather Data",
    result.weatherData,
    "",
    "### News Data",
    result.newsData,
    "",
    "### Combined Summary",
    result.combinedSummary,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiParallelWorkflow()
    .then((result: ParallelWorkflowResult): void => {
      console.log(formatParallelWorkflowResult(result));
    })
    .catch(reportCliError);
}
