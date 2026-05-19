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
 * 이 파일을 읽는 법: CrewAI의 순차 crew를 OpenAI Agents SDK의 Agent/Runner workflow로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK는 LLM 호출 하나를 감싸는 라이브러리가 아니라, agent, tool, handoff, tracing 같은 실행 단위를
 * 코드로 조립하기 위한 orchestration 계층입니다. 여기서 가장 먼저 잡아야 할 구분은 Agent와 Runner입니다.
 * Agent는 name, model, instructions, tools, handoffs 같은 "정의"를 담고, Runner는 그 Agent를 실제 대화 루프에서
 * 실행합니다. Runner.run()은 모델을 한 번만 호출하는 느낌이 아니라, tool call이나 handoff가 있으면 이어서 처리하다가
 * 최종 finalOutput이 나올 때 멈추는 SDK 실행 루프입니다.
 * 이 단계의 핵심 요약 3줄:
 * Agents SDK는 agent workflow를 코드로 조립하는 orchestration 계층입니다.
 * Agent는 역할 정의이고 Runner는 실행 루프를 담당합니다.
 * finalOutput은 Runner.run()이 멈췄을 때 얻는 최종 산출물입니다.
 *
 * 이해 확인 문제:
 * 문제: instructions와 model을 가진 객체는 Agent인가요, Runner인가요?
 * 풀이: instructions와 model은 "어떤 agent인가"를 정의하는 설정입니다. 실행 루프는 Runner가 담당합니다.
 * 정답: Agent
 * 왜 이 문제가 필요한가: 이 파일에서 researcher/writer와 runner의 책임을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * 순차 multi-agent workflow에서는 SDK가 자동으로 "첫 번째 agent 결과를 두 번째 agent 입력에 넣어주는" 것이 아닙니다.
 * 각 Agent는 독립된 실행 정의이고, Runner.run(agent, input, { maxTurns }) 호출 하나가 하나의 agent 실행입니다.
 * 따라서 researcher의 finalOutput을 toTextOutput으로 꺼낸 뒤 writerInput 문자열에 직접 포함해야 합니다.
 * Codex backend runner는 Codex 호환 endpoint를 Agents SDK model provider로 연결하고, useResponses: false와 shared Codex backend routing는
 * 이 예제가 Responses API가 아니라 Chat Completions 호환 경로로 실행되게 합니다.
 * 이 단계의 핵심 요약 3줄:
 * Runner.run 호출 하나가 한 agent 실행 단위입니다.
 * sequential 연결은 finalOutput을 다음 input에 직접 넣어서 만듭니다.
 * Codex backend runner와 chat_completions 설정은 Codex 호환 실행 경로를 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: ResearcherAgent의 결과를 WriterAgent가 쓰게 하려면 SDK 설정만으로 충분한가요?
 * 풀이: 아닙니다. researchSummary를 writerInput에 직접 넣어 두 번째 Runner.run에 전달해야 합니다.
 * 정답: 충분하지 않습니다. writerInput에 직접 포함해야 합니다.
 * 왜 이 문제가 필요한가: 순차 workflow가 자동 연결이 아니라 명시적 orchestration임을 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 코드가 Codex용 Codex backend runner와 Runner를 만들고, ResearcherAgent를 먼저 실행한 뒤,
 * researchRun.finalOutput을 researchSummary로 변환해 BlogWriterAgent 입력에 넣는다는 점입니다.
 * 즉 CrewAI의 blog crew를 OpenAI Agents SDK에서는 "두 Agent 정의 + 두 번의 Runner.run + 중간 finalOutput 전달"로 표현합니다.
 * 한 문장 요약: 이 파일은 OpenAI Agents SDK에서 순차 협업을 만들려면 agent 결과를 다음 agent input으로 명시적으로 이어야 함을 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 sequential workflow를 만드는 가장 직접적인 변수는 무엇인가요?
 * 풀이: writerInput이 topic과 researchSummary를 함께 담아 WriterAgent 실행 입력이 되므로 두 agent를 연결합니다.
 * 정답: writerInput
 * 왜 이 문제가 필요한가: Agent 정의가 아니라 Runner.run 사이의 데이터 배선이 workflow 핵심임을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일을 읽을 때는 "조사 후 작성"이라는 업무 설명보다 OpenAI Agents SDK의 실행 단위를 먼저 봐야 합니다.
 * Agent는 역할과 지시문을 정의하고, Runner는 그 정의를 실제 agent loop로 실행하며, finalOutput은 그 실행이 끝난 뒤
 * 다음 코드가 사용할 수 있는 산출물입니다. Codex을 쓰기 위해 Codex backend runner가 backend URL과 authFile를 들고 SDK의 model provider로
 * 들어가고, 이 예제는 Chat Completions 호환 모드로 실행됩니다. 그 위에서 ResearcherAgent의 finalOutput을 꺼내
 * BlogWriterAgent의 input으로 직접 넣습니다. 그래서 이 파일은 단순한 두 번 호출 예제가 아니라,
 * Agents SDK에서 sequential collaboration을 코드로 직접 배선하는 방법을 설명합니다.
 *
 * 이해 확인 문제:
 * 문제: Runner를 하나만 만들고 Agent를 두 개 만드는 이유는 무엇인가요?
 * 풀이: Runner는 공통 실행 환경과 provider를 들고 있고, 각 Agent는 서로 다른 역할과 instructions를 갖기 때문입니다.
 * 정답: 같은 실행 환경에서 서로 다른 역할의 Agent를 순서대로 실행하기 위해서입니다.
 * 왜 이 문제가 필요한가: Codex backend runner/Runner와 Agent 역할 정의를 분리해서 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Agent는 정의, Runner는 실행 루프, finalOutput은 실행 결과입니다.
 * - 2단계에서 알아야 할 핵심: 순차 연결은 finalOutput을 다음 Runner.run input에 직접 넣어 만듭니다.
 * - 원문이 말하는 핵심: ResearcherAgent와 BlogWriterAgent를 OpenAI Agents SDK의 명시적 sequential workflow로 연결합니다.
 * - 문제를 통해 확인해야 할 핵심: writerInput이 researchSummary를 포함해 두 agent 실행을 이어주는지 봐야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-blog-crew.ts
 */

const DEFAULT_TOPIC: string =
  "Top 3 emerging Artificial Intelligence trends in 2024-2025";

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

/**
 * .env 또는 테스트용 env 객체를 받아 Codex 실행 설정으로 바꿉니다.
 * CODEX_AUTH_FILE는 실제 호출에 꼭 필요하므로 비어 있으면 즉시 학습자에게 알려줍니다.
 */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이든 객체든 CLI와 다음 단계 입력에 쓸 수 있는 텍스트로 정리합니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만 했을 때 예제가 자동 실행되지 않게 합니다. */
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

/** CLI에서 실패했을 때 오류 메시지를 간단히 보여주고 종료 코드를 실패로 표시합니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/** 블로그 crew 예제가 학습자에게 돌려주는 두 단계 산출물입니다. */
export type BlogCrewResult = {
  topic: string;
  researchSummary: string;
  blogPost: string;
  modelName: string;
};

/** 실행 주제, 런타임 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunBlogCrewOptions = {
  topic?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

export async function runOpenAiBlogCrew(
  options: RunBlogCrewOptions = {},
): Promise<BlogCrewResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const topic: string = options.topic?.trim() || DEFAULT_TOPIC;

  /**
   * 에이전트 구성 단계입니다.
   * 두 에이전트는 같은 모델을 쓰지만 instructions가 다르므로 서로 다른 역할처럼 행동합니다.
   */
  const researcher: Agent = new Agent({
    name: "ResearcherAgent",
    model: config.backendModel,
    instructions: [
      "You are a senior research analyst.",
      "Find the top 3 emerging AI trends for the given topic.",
      "Focus on practical applications, likely impact, and concrete evidence.",
      "Return only a concise research summary with bullet points.",
    ].join("\n"),
  });

  const writer: Agent = new Agent({
    name: "BlogWriterAgent",
    model: config.backendModel,
    instructions: [
      "You are a technical content writer for a general audience.",
      "Write a clear and engaging blog post using the provided research summary.",
      "Keep the article readable and grounded in the supplied research.",
      "Return only the final blog post.",
    ].join("\n"),
  });

  /**
   * 순차 오케스트레이션 단계입니다.
   * researcher의 최종 출력을 비어 있지 않은 텍스트로 확인한 뒤 writer에게 넘깁니다.
   */
  const researchRun = await runner.run(
    researcher,
    `Research topic: ${topic}`,
    { maxTurns: 6 },
  );
  const researchSummary: string = toTextOutput(researchRun.finalOutput).trim();
  if (researchSummary.length === 0) {
    throw new Error("ResearcherAgent completed without a research summary.");
  }

  const writerInput: string = [
    `Blog topic: ${topic}`,
    "Use this research summary as the source material.",
    `Research summary:\n${researchSummary}`,
    "Write the final blog post now.",
  ].join("\n\n");
  const writerRun = await runner.run(writer, writerInput, { maxTurns: 6 });
  const blogPost: string = toTextOutput(writerRun.finalOutput).trim();
  if (blogPost.length === 0) {
    throw new Error("BlogWriterAgent completed without a blog post.");
  }

  const result: BlogCrewResult = {
    topic,
    researchSummary,
    blogPost,
    modelName: config.backendModel,
  };
  return result;
}

/** CLI나 문서에서 보기 좋게 두 단계 결과를 하나의 보고서 문자열로 바꿉니다. */
export function formatBlogCrewResult(result: BlogCrewResult): string {
  const report: string = [
    `Topic: ${result.topic}`,
    `Model: ${result.modelName}`,
    "",
    "### Research Summary",
    result.researchSummary,
    "",
    "### Blog Post",
    result.blogPost,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiBlogCrew()
    .then((result: BlogCrewResult): void => {
      console.log(formatBlogCrewResult(result));
    })
    .catch(reportCliError);
}
