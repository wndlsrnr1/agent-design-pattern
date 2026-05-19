/**
 * 이 파일을 읽는 법: 16장 Resource-Aware Optimization OpenAI 예제들을 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델 품질이 아니라 resource budget, latency constraint, search 필요성,
 * critique feedback, sequential fallback의 TypeScript 계약을 확인합니다. fake runner와
 * fake provider를 써서 OpenAI Agents SDK workflow wiring을 빠르게 검증합니다.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import {
  runOpenAiResourceAwareModelRouting,
  type AgentRunner as RoutingRunner,
  type CodexOAuthRuntimeConfig as RoutingRuntimeConfig,
  type SearchProvider,
} from "./openai-resource-aware-model-routing.ts";
import {
  runOpenAiCritiqueRoutingFeedback,
  type AgentRunner as CritiqueRunner,
  type CodexOAuthRuntimeConfig as CritiqueRuntimeConfig,
} from "./openai-critique-routing-feedback.ts";
import {
  runOpenAiSequentialModelFallback,
  type CodexOAuthRuntimeConfig as FallbackRuntimeConfig,
  type ModelCaller,
} from "./openai-sequential-model-fallback.ts";

const TEST_CONFIG: RoutingRuntimeConfig &
  CritiqueRuntimeConfig &
  FallbackRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiResourceAwareModelRouting sends short simple prompts to the fast model path", async (): Promise<void> => {
  const seenAgents: Array<string> = [];
  const runner: RoutingRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      seenAgents.push(agent.name);
      assert.match(String(input), /capital of France/);
      return { finalOutput: "Paris" };
    },
  };

  const result = await runOpenAiResourceAwareModelRouting({
    runtimeConfig: TEST_CONFIG,
    runner,
    prompt: "What is the capital of France?",
  });

  assert.deepEqual(seenAgents, ["FastAnswerAgent"]);
  assert.equal(result.classification, "simple");
  assert.equal(result.decision.path, "fast_model");
  assert.equal(result.decision.modelName, "test-model-fast");
  assert.equal(result.finalAnswer, "Paris");
  assert.equal(result.degraded, false);
});

test("runOpenAiResourceAwareModelRouting sends reasoning prompts to the strong model path", async (): Promise<void> => {
  const runner: RoutingRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "StrongReasoningAgent");
      assert.match(String(input), /multi-step/);
      return { finalOutput: "Use the strong reasoning path." };
    },
  };

  const result = await runOpenAiResourceAwareModelRouting({
    runtimeConfig: TEST_CONFIG,
    runner,
    prompt: "Explain the multi-step tradeoffs in quantum-safe cryptography.",
    budget: {
      maxCostUnits: 10,
      maxLatencyMs: 6000,
      remainingCostUnits: 8,
      remainingLatencyMs: 5000,
    },
  });

  assert.equal(result.classification, "reasoning");
  assert.equal(result.decision.path, "strong_model");
  assert.equal(result.decision.modelName, "test-model-strong");
  assert.equal(result.finalAnswer, "Use the strong reasoning path.");
});

test("runOpenAiResourceAwareModelRouting searches before answering current-information prompts", async (): Promise<void> => {
  let searchedQuery = "";
  const searchProvider: SearchProvider = {
    search: async (query): Promise<Array<{ title: string; snippet: string; link: string }>> => {
      searchedQuery = query;
      return [
        {
          title: "Australian Open 2026 schedule",
          snippet: "The tournament starts in January 2026.",
          link: "https://example.com/australian-open",
        },
      ];
    },
  };
  const runner: RoutingRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "SearchGroundedAnswerAgent");
      assert.match(String(input), /Australian Open 2026 schedule/);
      assert.match(String(input), /https:\/\/example.com\/australian-open/);
      return { finalOutput: "Answer grounded in search context." };
    },
  };

  const result = await runOpenAiResourceAwareModelRouting({
    runtimeConfig: TEST_CONFIG,
    runner,
    searchProvider,
    prompt: "When does the Australian Open 2026 start?",
  });

  assert.equal(searchedQuery, "When does the Australian Open 2026 start?");
  assert.equal(result.classification, "internet_search");
  assert.equal(result.decision.path, "search_grounded_model");
  assert.equal(result.searchResults.length, 1);
});

test("runOpenAiResourceAwareModelRouting degrades to fast model when budget is constrained", async (): Promise<void> => {
  const runner: RoutingRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "FastAnswerAgent");
      return { finalOutput: "Budget-aware short answer." };
    },
  };

  const result = await runOpenAiResourceAwareModelRouting({
    runtimeConfig: TEST_CONFIG,
    runner,
    prompt: "Explain the multi-step reasoning behind portfolio hedging.",
    budget: {
      maxCostUnits: 10,
      maxLatencyMs: 6000,
      remainingCostUnits: 1,
      remainingLatencyMs: 400,
    },
  });

  assert.equal(result.classification, "reasoning");
  assert.equal(result.decision.path, "degraded_fast_model");
  assert.equal(result.degraded, true);
  assert.match(result.decision.reason, /budget or latency/i);
});

test("runOpenAiCritiqueRoutingFeedback records low-quality critique as a policy revision signal", async (): Promise<void> => {
  const runner: CritiqueRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "ResourceRoutingCritiqueAgent");
      assert.match(String(input), /fast_model/);
      return {
        finalOutput: JSON.stringify({
          qualityScore: 0.42,
          routingWasAppropriate: false,
          suggestedPolicyChange:
            "Route complex prompts away from fast_model when budget allows.",
        }),
      };
    },
  };

  const result = await runOpenAiCritiqueRoutingFeedback({
    runtimeConfig: TEST_CONFIG,
    runner,
    routingRecord: {
      prompt: "Explain the multi-step risks.",
      classification: "reasoning",
      selectedPath: "fast_model",
      selectedModelName: "test-model-fast",
      finalAnswer: "Too short.",
      budget: {
        maxCostUnits: 10,
        maxLatencyMs: 6000,
        remainingCostUnits: 8,
        remainingLatencyMs: 5000,
      },
    },
  });

  assert.equal(result.signal.qualityScore, 0.42);
  assert.equal(result.signal.routingWasAppropriate, false);
  assert.equal(result.policyRevision.shouldRevise, true);
  assert.match(result.policyRevision.reason, /Route complex prompts/);
});

test("runOpenAiSequentialModelFallback tries the next candidate after primary failure", async (): Promise<void> => {
  const calledModels: Array<string> = [];
  const modelCaller: ModelCaller = {
    call: async (candidate): Promise<{ ok: true; output: string } | { ok: false; errorCode: string; message: string }> => {
      calledModels.push(candidate.modelName);
      if (candidate.modelName === "primary-model") {
        return {
          ok: false,
          errorCode: "RATE_LIMIT",
          message: "Primary model was throttled.",
        };
      }

      return { ok: true, output: "Fallback model answered." };
    },
  };

  const result = await runOpenAiSequentialModelFallback({
    runtimeConfig: TEST_CONFIG,
    modelCaller,
    prompt: "Summarize the resource-aware pattern.",
    candidates: [
      {
        label: "primary",
        modelName: "primary-model",
        estimatedCostUnits: 5,
        estimatedLatencyMs: 3000,
      },
      {
        label: "fallback",
        modelName: "fallback-model",
        estimatedCostUnits: 1,
        estimatedLatencyMs: 900,
      },
    ],
  });

  assert.deepEqual(calledModels, ["primary-model", "fallback-model"]);
  assert.equal(result.status, "recovered");
  assert.equal(result.selectedModelName, "fallback-model");
  assert.equal(result.attempts.length, 2);
  assert.equal(result.finalAnswer, "Fallback model answered.");
});

test("workflow rejects empty model outputs", async (): Promise<void> => {
  const runner: RoutingRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "   " }),
  };

  await assert.rejects(
    () =>
      runOpenAiResourceAwareModelRouting({
        runtimeConfig: TEST_CONFIG,
        runner,
        prompt: "What is the capital of France?",
      }),
    /returned empty output\./,
  );
});

test("Chapter 16 code files include the required deep-comment sections", async (): Promise<void> => {
  const files: Array<string> = [
    "openai-resource-aware-model-routing.ts",
    "openai-critique-routing-feedback.ts",
    "openai-sequential-model-fallback.ts",
  ];

  for (const file of files) {
    const source = await readFile(
      new URL(`./${file}`, import.meta.url),
      "utf8",
    );
    assert.match(source, /1단계\. 2단계를 이해하기 위한 사전 지식의 사전 지식/);
    assert.match(source, /2단계\. 3단계를 이해하기 위한 사전 지식/);
    assert.match(source, /3단계\. 원문에 대한 쉬운 설명/);
    assert.match(source, /4단계\. 1, 2, 3단계를 통합적으로 종합하여 엮은 글/);
    assert.match(source, /핵심만 다시 말하면/);
    assert.match(source, /이해 확인 문제/);
  }
});
