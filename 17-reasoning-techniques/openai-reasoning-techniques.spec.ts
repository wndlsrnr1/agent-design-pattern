/**
 * 이 파일을 읽는 법: 17장 Reasoning Techniques OpenAI 예제들을 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델의 추론 품질이 아니라 CoT reasoning brief, ToT 후보 평가,
 * ReAct tool loop, Deep Research inference budget의 TypeScript 계약을 확인합니다.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import {
  buildCotReasoningPrompt,
  runOpenAiCotQueryReasoning,
  type AgentRunner as CotRunner,
  type CodexOAuthRuntimeConfig as CotRuntimeConfig,
} from "./openai-cot-query-reasoning.ts";
import {
  runOpenAiTreeOfThoughtDeliberation,
  type AgentRunner as TotRunner,
  type CodexOAuthRuntimeConfig as TotRuntimeConfig,
} from "./openai-tree-of-thought-deliberation.ts";
import {
  createRecordObservationTool,
  runOpenAiReactToolLoop,
  type AgentRunner as ReactRunner,
  type EnvironmentActionTool,
  type CodexOAuthRuntimeConfig as ReactRuntimeConfig,
} from "./openai-react-tool-loop.ts";
import {
  runOpenAiDeepResearchInferenceScaling,
  type AgentRunner as DeepResearchRunner,
  type CodexOAuthRuntimeConfig as DeepResearchRuntimeConfig,
  type SearchClient,
} from "./openai-deep-research-inference-scaling.ts";

const TEST_CONFIG: CotRuntimeConfig &
  TotRuntimeConfig &
  ReactRuntimeConfig &
  DeepResearchRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiCotQueryReasoning sends structured reasoning brief requirements", async (): Promise<void> => {
  const seenInputs: Array<string> = [];
  const runner: CotRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "ChainOfThoughtReasoningAgent");
      seenInputs.push(input);
      return {
        finalOutput:
          "Reasoning brief: compare classical and quantum concepts.\nFinal answer: Qubits enable different computation paths.",
      };
    },
  };

  const result = await runOpenAiCotQueryReasoning({
    runtimeConfig: TEST_CONFIG,
    runner,
    query: "Explain classical vs quantum computers.",
    contextSnippets: ["classical bits are binary", "qubits can use superposition"],
  });

  assert.match(seenInputs[0] ?? "", /Query analysis/);
  assert.match(seenInputs[0] ?? "", /Retrieval plan/);
  assert.match(seenInputs[0] ?? "", /Final answer/);
  assert.match(result.finalAnswer, /Qubits/);
  assert.equal(result.contextSnippets.length, 2);
});

test("runOpenAiCotQueryReasoning rejects empty final response", async (): Promise<void> => {
  const runner: CotRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "   " }),
  };

  await assert.rejects(
    () =>
      runOpenAiCotQueryReasoning({
        runtimeConfig: TEST_CONFIG,
        runner,
      }),
    /ChainOfThoughtReasoningAgent returned empty output\./,
  );
});

test("buildCotReasoningPrompt keeps reasoning brief separate from final answer", (): void => {
  const prompt = buildCotReasoningPrompt("How should an agent debug code?", [
    "Self-correction reviews drafts.",
  ]);

  assert.match(prompt, /Reasoning brief/);
  assert.match(prompt, /Final answer/);
  assert.doesNotMatch(prompt, /hidden chain-of-thought/i);
});

test("runOpenAiTreeOfThoughtDeliberation evaluates candidates and selects best path", async (): Promise<void> => {
  const runner: TotRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ThoughtPathAgent") {
        return { finalOutput: `Proposal for ${input}` };
      }

      assert.equal(agent.name, "ThoughtCritiqueAgent");
      if (String(input).includes("tool-assisted verification")) {
        return { finalOutput: "score: 0.92\nCritique: strongest because it verifies facts." };
      }

      return { finalOutput: "score: 0.61\nCritique: plausible but less grounded." };
    },
  };

  const result = await runOpenAiTreeOfThoughtDeliberation({
    runtimeConfig: TEST_CONFIG,
    runner,
    problem: "Choose a robust research strategy.",
  });

  assert.equal(result.candidates.length, 3);
  assert.equal(result.bestPath.strategy, "tool-assisted verification");
  assert.equal(result.rejectedPaths.length, 2);
  assert.equal(result.bestPath.score, 0.92);
});

test("runOpenAiReactToolLoop records observations and respects iteration limits", async (): Promise<void> => {
  const actionTool: EnvironmentActionTool = {
    act: async ({ action, target }): Promise<string> =>
      `observed ${action} on ${target}`,
  };
  const runner: ReactRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "ReasonAndActAgent");
      assert.match(String(input), /Observation history/);
      return { finalOutput: "next action: search:knowledge-base" };
    },
  };

  const result = await runOpenAiReactToolLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    actionTool,
    maxIterations: 2,
    task: "Answer a multi-hop question.",
  });

  assert.equal(result.iterations, 2);
  assert.equal(result.observations.length, 2);
  assert.equal(result.stoppedBy, "maxIterations");
});

test("createRecordObservationTool appends local observation state", async (): Promise<void> => {
  const observations: Array<string> = [];
  const recordTool = createRecordObservationTool(observations);
  const output = await recordTool.invoke(
    undefined as never,
    JSON.stringify({
      action: "search",
      target: "knowledge-base",
      observation: "found two snippets",
    }),
  );

  assert.equal(output, "recorded observation 1");
  assert.deepEqual(observations, ["search:knowledge-base -> found two snippets"]);
});

test("runOpenAiDeepResearchInferenceScaling uses search budget and synthesizes report", async (): Promise<void> => {
  const searchedQueries: Array<string> = [];
  const searchClient: SearchClient = {
    search: async (query): Promise<Array<string>> => {
      searchedQueries.push(query);
      return [`result for ${query}`];
    },
  };
  const runner: DeepResearchRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "DeepResearchSynthesisAgent");
      assert.match(String(input), /Search budget used: 3/);
      return { finalOutput: "Synthesized report with remaining uncertainty." };
    },
  };

  const result = await runOpenAiDeepResearchInferenceScaling({
    runtimeConfig: TEST_CONFIG,
    runner,
    searchClient,
    query: "Compare CoT and ReAct for research agents.",
    searchBudget: 3,
  });

  assert.equal(searchedQueries.length, 3);
  assert.equal(result.searchRounds.length, 3);
  assert.match(result.finalReport, /Synthesized report/);
});

test("chapter files include required explanation structure and README links", async (): Promise<void> => {
  const codeFiles = [
    "openai-cot-query-reasoning.ts",
    "openai-tree-of-thought-deliberation.ts",
    "openai-react-tool-loop.ts",
    "openai-deep-research-inference-scaling.ts",
  ];

  for (const fileName of codeFiles) {
    const text = await readFile(`17-reasoning-techniques/${fileName}`, "utf8");
    assert.match(text, /1단계\. 2단계를 이해하기 위한 사전 지식의 사전 지식/);
    assert.match(text, /2단계\. 3단계를 이해하기 위한 사전 지식/);
    assert.match(text, /3단계\. 원문에 대한 쉬운 설명/);
    assert.match(text, /4단계\. 1, 2, 3단계를 통합적으로 종합하여 엮은 글/);
    assert.match(text, /핵심만 다시 말하면/);
  }

  const readme = await readFile("17-reasoning-techniques/README.md", "utf8");
  for (const fileName of codeFiles) {
    const docName = fileName.replace(/\.ts$/, "-explanation.md");
    assert.match(readme, new RegExp(fileName));
    assert.match(readme, new RegExp(docName));
  }
  assert.match(readme, /chapter-17-study-questions\.md/);
});
