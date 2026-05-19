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
 * 이 파일을 읽는 법: 17장 Reasoning Techniques의 Tree-of-Thought를
 * OpenAI Agents SDK의 여러 `Runner.run()` 호출과 local candidate state로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * `Runner.run()`은 한 agent 실행을 나타냅니다. ToT는 단일 실행의 긴 답변이 아니라 여러 reasoning path를 만들고,
 * 각 path를 평가한 뒤 하나를 고르는 deliberation 구조입니다. SDK가 tree 자료구조를 자동으로 보관하지 않으므로
 * 후보, critique, score는 TypeScript state로 명시해야 합니다.
 *
 * 이해 확인 문제:
 * 문제: ToT 후보 목록은 OpenAI Agents SDK가 자동으로 만들어 주나요?
 * 풀이: 아닙니다. workflow가 여러 후보 실행과 평가 결과를 state에 담아야 합니다.
 * 정답: 자동으로 만들어 주지 않습니다.
 * 왜 이 문제가 필요한가: SDK 실행 단위와 애플리케이션 deliberation state를 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 17의 Tree-of-Thought는 여러 solution path를 탐색하고 backtracking, self-correction, alternative
 * evaluation을 가능하게 하는 방식입니다. 이 파일은 세 전략을 `ThoughtPathAgent`로 만들고,
 * `ThoughtCritiqueAgent`가 각 후보를 평가하게 합니다. score parsing은 테스트 가능하도록 local 함수로 둡니다.
 *
 * 이해 확인 문제:
 * 문제: candidate를 만든 agent와 critique agent를 분리하면 무엇이 좋아지나요?
 * 풀이: 제안 생성과 평가 기준을 분리해 어떤 path가 왜 선택됐는지 결과에서 추적할 수 있습니다.
 * 정답: 생성과 평가 근거를 분리해 볼 수 있습니다.
 * 왜 이 문제가 필요한가: ToT의 핵심은 후보 자체보다 후보 비교와 선택 증거이기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiTreeOfThoughtDeliberation()`은 문제 하나를 세 가지 전략으로 풀어 보게 한 뒤, 각 proposal에
 * critique와 score를 붙입니다. 가장 높은 score가 `bestPath`가 되고 나머지는 `rejectedPaths`로 남습니다.
 *
 * 이해 확인 문제:
 * 문제: bestPath만 반환하고 rejectedPaths를 버리면 어떤 학습 정보가 사라지나요?
 * 풀이: 왜 다른 reasoning path를 선택하지 않았는지 비교 근거가 사라집니다.
 * 정답: 대안 평가와 선택 근거가 사라집니다.
 * 왜 이 문제가 필요한가: Tree-of-Thought는 여러 경로를 비교하는 패턴이기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow에서 Agent는 후보 생성과 평가 역할을 맡고, TypeScript는 tree의 최소 표현인 candidate 배열을
 * 유지합니다. 그래서 ToT를 모델의 긴 단일 응답으로 숨기지 않고, candidate 생성, critique, score, selection으로
 * 나누어 학습자가 각 단계를 읽을 수 있게 합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 ToT의 tree 구조는 어디에 남나요?
 * 풀이: `candidates`, `bestPath`, `rejectedPaths` 결과 타입에 남습니다.
 * 정답: local result state에 남습니다.
 * 왜 이 문제가 필요한가: SDK 실행 결과를 학습 가능한 상태 계약으로 바꾸는 방식을 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: Runner는 path 하나를 실행하고 tree state는 workflow가 관리합니다.
 * - 2단계에서 알아야 할 핵심: ToT는 후보 생성과 평가를 분리해 여러 reasoning path를 비교합니다.
 * - 원문이 말하는 핵심: 복잡한 문제는 하나의 사고 경로보다 여러 대안 탐색이 유리할 수 있습니다.
 * - 문제를 통해 확인해야 할 핵심: 선택된 path와 탈락한 path를 함께 남겨야 deliberation을 검증할 수 있습니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./17-reasoning-techniques/openai-tree-of-thought-deliberation.ts
 */

export type ThoughtCandidate = {
  id: string;
  strategy: string;
  proposal: string;
  critique: string;
  score: number;
};

export type TreeOfThoughtDeliberationResult = {
  problem: string;
  candidates: Array<ThoughtCandidate>;
  bestPath: ThoughtCandidate;
  rejectedPaths: Array<ThoughtCandidate>;
  modelName: string;
};

export type RunTreeOfThoughtDeliberationOptions = {
  problem?: string;
  strategies?: Array<string>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_PROBLEM: string =
  "Design a robust research strategy for a multi-hop question.";

const DEFAULT_STRATEGIES: Array<string> = [
  "direct decomposition",
  "tool-assisted verification",
  "iterative refinement",
];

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

export function parseCritiqueScore(text: string): number {
  const match: RegExpMatchArray | null = text.match(/score\s*:\s*(0(?:\.\d+)?|1(?:\.0+)?|\d+(?:\.\d+)?)/i);
  if (!match) {
    return 0.5;
  }

  const parsed: number = Number(match[1]);
  if (Number.isNaN(parsed)) {
    return 0.5;
  }

  return Math.max(0, Math.min(1, parsed));
}

export async function runOpenAiTreeOfThoughtDeliberation(
  options: RunTreeOfThoughtDeliberationOptions = {},
): Promise<TreeOfThoughtDeliberationResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const problem: string = options.problem?.trim() || DEFAULT_PROBLEM;
  const strategies: Array<string> =
    options.strategies && options.strategies.length > 0
      ? options.strategies
      : DEFAULT_STRATEGIES;

  const pathAgent: Agent = new Agent({
    name: "ThoughtPathAgent",
    model: config.backendModel,
    instructions:
      "Generate one concise solution path for the problem using the named strategy.",
  });
  const critiqueAgent: Agent = new Agent({
    name: "ThoughtCritiqueAgent",
    model: config.backendModel,
    instructions:
      "Critique the proposed path and include a line formatted as score: 0.00.",
  });

  const candidates: Array<ThoughtCandidate> = [];
  for (const [index, strategy] of strategies.entries()) {
    const proposalInput: string = [
      `Problem: ${problem}`,
      `Strategy: ${strategy}`,
      "Return a concise proposal for this reasoning path.",
    ].join("\n");
    const proposalRun: AgentRunResult = await runner.run(pathAgent, proposalInput, {
      maxTurns: 3,
    });
    const proposal: string = toTextOutput(proposalRun.finalOutput).trim();
    if (!proposal) {
      throw new Error("ThoughtPathAgent returned empty output.");
    }

    const critiqueInput: string = [
      `Problem: ${problem}`,
      `Strategy: ${strategy}`,
      `Proposal: ${proposal}`,
      "Evaluate factual grounding, adaptability, and cost. Include score: 0.00.",
    ].join("\n");
    const critiqueRun: AgentRunResult = await runner.run(
      critiqueAgent,
      critiqueInput,
      { maxTurns: 3 },
    );
    const critique: string = toTextOutput(critiqueRun.finalOutput).trim();
    if (!critique) {
      throw new Error("ThoughtCritiqueAgent returned empty output.");
    }

    candidates.push({
      id: `path-${index + 1}`,
      strategy,
      proposal,
      critique,
      score: parseCritiqueScore(critique),
    });
  }

  const bestPath: ThoughtCandidate | undefined = [...candidates].sort(
    (left, right) => right.score - left.score,
  )[0];
  if (!bestPath) {
    throw new Error("No thought candidates were generated.");
  }

  return {
    problem,
    candidates,
    bestPath,
    rejectedPaths: candidates.filter(
      (candidate: ThoughtCandidate): boolean => candidate.id !== bestPath.id,
    ),
    modelName: config.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiTreeOfThoughtDeliberation()
    .then((result: TreeOfThoughtDeliberationResult): void => {
      console.log(result.bestPath.proposal);
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
