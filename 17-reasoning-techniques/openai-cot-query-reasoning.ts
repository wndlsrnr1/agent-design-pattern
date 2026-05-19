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
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 17장 Reasoning Techniques의 Chain-of-Thought를
 * OpenAI Agents SDK의 `Agent`, `Runner.run()`, 구조화된 prompt로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 역할과 지시문을 담고, `Runner.run()`은 그 agent를 한 번 실행해
 * `finalOutput`을 돌려줍니다. 중요한 점은 SDK가 학습자에게 숨겨진 chain-of-thought를 보여주는 도구가
 * 아니라는 것입니다. 이 파일은 숨겨진 사고를 노출시키지 않고, 모델이 사용자에게 줄 수 있는
 * 짧은 `Reasoning brief`와 `Final answer`를 분리해 요청합니다.
 *
 * 이해 확인 문제:
 * 문제: `Runner.run()` 결과에서 모델의 숨겨진 내부 사고를 읽어야 CoT 예제가 성립하나요?
 * 풀이: 아닙니다. 이 예제는 공개 가능한 reasoning brief와 최종 답변을 구조화합니다.
 * 정답: 숨겨진 내부 사고를 읽지 않아도 됩니다.
 * 왜 이 문제가 필요한가: CoT 학습을 hidden chain-of-thought 노출로 오해하지 않기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 17의 CoT는 복잡한 문제를 바로 답하지 않고 query analysis, retrieval plan, synthesis로 나누는
 * reasoning technique입니다. 이 파일에서는 그 구조를 `buildCotReasoningPrompt()`가 만든 입력에 고정하고,
 * `ChainOfThoughtReasoningAgent`는 그 입력을 읽어 공개 가능한 reasoning brief와 final answer만 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 CoT 구조를 가장 직접적으로 고정하는 곳은 어디인가요?
 * 풀이: Agent의 실행 입력을 만드는 `buildCotReasoningPrompt()`입니다.
 * 정답: `buildCotReasoningPrompt()`입니다.
 * 왜 이 문제가 필요한가: reasoning pattern이 모델 내부가 아니라 workflow 입력 계약에도 담긴다는 점을 보기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiCotQueryReasoning()`은 query와 context snippets를 받고, query analysis, retrieval plan,
 * final answer 요구가 들어간 prompt를 만든 뒤 agent를 한 번 실행합니다. 출력이 비어 있으면 학습용 결과로
 * 쓸 수 없으므로 오류를 내고, 정상 출력은 `reasoningBrief`와 `finalAnswer`에 함께 담습니다.
 *
 * 이해 확인 문제:
 * 문제: context snippets는 모델에게 자동으로 전달되나요, 아니면 prompt에 명시적으로 들어가나요?
 * 풀이: `buildCotReasoningPrompt()`가 snippets를 문자열로 구성해 prompt에 넣습니다.
 * 정답: prompt에 명시적으로 들어갑니다.
 * 왜 이 문제가 필요한가: OpenAI SDK가 local 변수를 자동으로 모델 입력에 넣지 않는다는 점을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 CoT를 "생각을 전부 보여 달라"가 아니라 "답변 전에 공개 가능한 사고 요약을 구조화하라"로
 * 바꿉니다. TypeScript는 입력 구조, 실행 설정, 빈 출력 검증을 담당하고, Agent는 그 구조 안에서 답변을 작성합니다.
 * 그래서 테스트는 네트워크 없이 fake runner가 받은 prompt에 Query analysis, Retrieval plan, Final answer가 있는지
 * 확인할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 CoT를 테스트할 때 모델 품질 대신 무엇을 확인하나요?
 * 풀이: prompt 구조와 비어 있지 않은 final output 계약을 확인합니다.
 * 정답: 구조화된 입력 계약과 출력 검증입니다.
 * 왜 이 문제가 필요한가: 학습용 예제의 안정성은 모델의 실제 답변 품질보다 workflow 계약에서 먼저 확보되기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Agents SDK는 숨겨진 사고를 노출하는 API가 아니라 agent 실행 API입니다.
 * - 2단계에서 알아야 할 핵심: CoT 구조는 공개 가능한 reasoning brief와 final answer 요구로 표현합니다.
 * - 원문이 말하는 핵심: 복잡한 질문은 분석, 검색 계획, 종합으로 나누어 다룹니다.
 * - 문제를 통해 확인해야 할 핵심: local context는 prompt로 명시해야 모델 입력이 됩니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./17-reasoning-techniques/openai-cot-query-reasoning.ts
 */

export type CotQueryReasoningResult = {
  query: string;
  contextSnippets: Array<string>;
  reasoningBrief: string;
  finalAnswer: string;
  modelName: string;
};

export type RunCotQueryReasoningOptions = {
  query?: string;
  contextSnippets?: Array<string>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_QUERY: string =
  "Explain the main differences between classical computers and quantum computers.";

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

export function buildCotReasoningPrompt(
  query: string,
  contextSnippets: Array<string>,
): string {
  const contextBlock: string =
    contextSnippets.length > 0
      ? contextSnippets.map((snippet, index) => `${index + 1}. ${snippet}`).join("\n")
      : "No external context snippets were provided.";

  return [
    "Answer the user query with a structured, public reasoning brief.",
    "Do not reveal private internal reasoning. Provide concise, user-safe reasoning.",
    "",
    `User query: ${query}`,
    "",
    "Context snippets:",
    contextBlock,
    "",
    "Return exactly these sections:",
    "1. Query analysis: identify entities, constraints, and missing context.",
    "2. Retrieval plan: list the evidence or checks that would support the answer.",
    "3. Reasoning brief: summarize the reasoning in a concise public form.",
    "4. Final answer: answer the user directly.",
  ].join("\n");
}

export async function runOpenAiCotQueryReasoning(
  options: RunCotQueryReasoningOptions = {},
): Promise<CotQueryReasoningResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const query: string = options.query?.trim() || DEFAULT_QUERY;
  const contextSnippets: Array<string> = options.contextSnippets ?? [
    "Classical computers use bits that are either 0 or 1.",
    "Quantum computers use qubits and can represent superposition.",
  ];

  const reasoningAgent: Agent = new Agent({
    name: "ChainOfThoughtReasoningAgent",
    model: config.backendModel,
    instructions:
      "You teach reasoning techniques. Produce a concise public reasoning brief and a final answer.",
  });

  const runResult: AgentRunResult = await runner.run(
    reasoningAgent,
    buildCotReasoningPrompt(query, contextSnippets),
    { maxTurns: 4 },
  );
  const output: string = toTextOutput(runResult.finalOutput).trim();
  if (!output) {
    throw new Error("ChainOfThoughtReasoningAgent returned empty output.");
  }

  return {
    query,
    contextSnippets,
    reasoningBrief: output,
    finalAnswer: output,
    modelName: config.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiCotQueryReasoning()
    .then((result: CotQueryReasoningResult): void => {
      console.log(result.finalAnswer);
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
