import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * Run:
 * node --env-file=.env --experimental-strip-types ./06-planning-patterns/deep-research-agents-sdk.ts
 */

// 이 lesson은 내부 지식만으로 답하면 부족한 질문을 다룹니다.
// 핵심은 "검색 가능한 조사형 agent"를 만들고, 최종 보고서와 intermediate step을 함께 읽는 것입니다.

const DEFAULT_QUERY: string =
  "Research the economic impact of semaglutide on global healthcare systems.";

export type DeepResearchRuntimeConfig = CodexOAuthRuntimeConfig;

export type DeepResearchCitation = {
  text: string;
  title: string;
  url: string;
  startIndex: number;
  endIndex: number;
};

export type DeepResearchStep = {
  type: string;
  summary: string;
};

export type DeepResearchResult = {
  query: string;
  report: string;
  citations: Array<DeepResearchCitation>;
  steps: Array<DeepResearchStep>;
  model: string;
};

export type DeepResearchExecutor = (
  query: string,
  config: DeepResearchRuntimeConfig,
) => Promise<DeepResearchResult>;

export type RunDeepResearchAgentOptions = {
  query?: string;
  runtimeConfig?: DeepResearchRuntimeConfig;
  executor?: DeepResearchExecutor;
};

export function formatDeepResearchReport(
  result: DeepResearchResult,
): string {
  // raw JSON은 기계가 보기엔 좋지만, lesson을 따라 읽는 사람에게는 너무 거칠 수 있습니다.
  // 그래서 결과를 Report / Citations / Intermediate Steps 세 덩어리로 다시 묶습니다.
  const citationsText: string =
    result.citations.length === 0
      ? "- None"
      : result.citations
          .map(
            (citation: DeepResearchCitation): string =>
              `- "${citation.text}" | ${citation.title} | ${citation.url} | chars ${citation.startIndex}-${citation.endIndex}`,
          )
          .join("\n");

  const stepsText: string =
    result.steps.length === 0
      ? "- None"
      : result.steps
          .map(
            (step: DeepResearchStep): string =>
              `- [${step.type}] ${step.summary}`,
          )
          .join("\n");

  const formatted: string = [
    `Query: ${result.query}`,
    `Model: ${result.model}`,
    "",
    "### Report",
    result.report,
    "",
    "### Citations",
    citationsText,
    "",
    "### Intermediate Steps",
    stepsText,
  ].join("\n");

  return formatted;
}

export async function runDeepResearchAgent(
  options: RunDeepResearchAgentOptions = {},
): Promise<DeepResearchResult> {
  // 이 함수가 research lesson의 본체입니다.
  // 흐름은 "설정 읽기 -> research agent 생성 -> tool 연결 -> 실행 -> 보고서/근거/과정 추출"입니다.
  const config: DeepResearchRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const query: string = options.query?.trim() || DEFAULT_QUERY;

  if (options.executor) {
    const injectedResult: DeepResearchResult = await options.executor(
      query,
      config,
    );
    const normalizedInjectedResult: DeepResearchResult = {
      ...injectedResult,
      citations: injectedResult.citations ?? [],
      steps: injectedResult.steps ?? [],
    };

    if (normalizedInjectedResult.report.trim().length === 0) {
      throw new Error(
        "OpenAI deep research agent completed without a text report.",
      );
    }

    return normalizedInjectedResult;
  }

  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner;

  // 이번 lesson은 planner/writer처럼 역할을 쪼개지 않습니다.
  // 조사자 한 명이 검색하고 정리하고 보고서를 쓰는 구조로 보여 주는 것이 더 자연스럽습니다.
  const researchAgent: Agent = new Agent({
    name: "ResearchAgent",
    model: config.backendModel,
    instructions: [
      "You are a professional researcher preparing a structured, data-driven report.",
      "Use the provided query and clearly separate known implications from assumptions.",
      "Focus on data-rich insights and practical implications.",
      "Do not claim live web citations unless the prompt provides them.",
      "Return a well-structured final report.",
    ].join("\n"),
  });

  const runResult: { finalOutput: unknown } = await runner.run(
    researchAgent,
    query,
    {
      maxTurns: 8,
    },
  );

  const report: string =
    typeof runResult.finalOutput === "string"
      ? runResult.finalOutput.trim()
      : JSON.stringify(runResult.finalOutput, null, 2).trim();

  if (report.length === 0) {
    throw new Error("OpenAI deep research agent completed without a text report.");
  }

  const citations: Array<DeepResearchCitation> = [];
  const steps: Array<DeepResearchStep> = [];

  const result: DeepResearchResult = {
    query,
    report,
    citations,
    steps,
    model: config.backendModel,
  };

  return result;
}

const isNodeTestContext: boolean = process.env.NODE_TEST_CONTEXT !== undefined;
const cliPath: string | undefined = process.argv[1];
if (!isNodeTestContext && cliPath) {
  // lesson 파일은 직접 실행해 볼 수 있어야 하고,
  // 동시에 spec에서 import해도 부작용 없이 다뤄질 수 있어야 합니다.
  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  if (cliUrl === import.meta.url) {
    void runDeepResearchAgent()
      .then((result: DeepResearchResult): void => {
        console.log("## Running the research agent ##");
        console.log("");
        console.log("---");
        console.log("## Research Result ##");
        console.log("---");
        console.log(formatDeepResearchReport(result));
      })
      .catch((error: unknown): void => {
        const message: string = error instanceof Error ? error.message : String(error);
        console.error(message);
        process.exitCode = 1;
      });
  }
}
