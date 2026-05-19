/**
 * 이 파일을 읽는 법: 14장 Knowledge Retrieval (RAG) OpenAI 예제들을
 * 네트워크 없이 검증하는 테스트입니다.
 *
 * 테스트는 실제 검색 API, vector DB, graph DB, 모델 품질을 확인하지 않습니다.
 * fake runner와 in-memory retrieval seam으로 검색 context, citation, chunking,
 * graph evidence, source validation, fallback search 계약을 고정합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  runOpenAiSearchGroundedRag,
  type AgentRunner as SearchRunner,
  type CodexOAuthRuntimeConfig as SearchRuntimeConfig,
  type SearchProvider,
} from "./openai-search-grounded-rag.ts";
import {
  createInMemoryVectorStore,
  runOpenAiVectorRagPipeline,
  type AgentRunner as VectorRunner,
  type EmbeddingProvider,
  type CodexOAuthRuntimeConfig as VectorRuntimeConfig,
} from "./openai-vector-rag-pipeline.ts";
import {
  createInMemoryGraphRetriever,
  runOpenAiGraphRagSynthesis,
  type AgentRunner as GraphRunner,
  type CodexOAuthRuntimeConfig as GraphRuntimeConfig,
} from "./openai-graphrag-synthesis.ts";
import {
  runOpenAiAgenticRagValidation,
  type AgentRunner as AgenticRunner,
  type CodexOAuthRuntimeConfig as AgenticRuntimeConfig,
  type SearchProvider as AgenticSearchProvider,
} from "./openai-agentic-rag-validation.ts";

const TEST_CONFIG: SearchRuntimeConfig &
  VectorRuntimeConfig &
  GraphRuntimeConfig &
  AgenticRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiSearchGroundedRag connects search results to model-visible context and citations", async (): Promise<void> => {
  let searchedQuery = "";
  const searchProvider: SearchProvider = {
    search: async (query): Promise<Array<{ title: string; snippet: string; link: string }>> => {
      searchedQuery = query;
      return [
        {
          title: "2025 Remote Work Policy",
          snippet: "The 2025 policy allows remote work up to three days per week.",
          link: "https://example.com/policy-2025",
        },
      ];
    },
  };
  const runner: SearchRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "SearchGroundedRagAgent");
      assert.match(String(input), /2025 Remote Work Policy/);
      assert.match(String(input), /https:\/\/example.com\/policy-2025/);
      return { finalOutput: "Remote work is allowed up to three days per week." };
    },
  };

  const result = await runOpenAiSearchGroundedRag({
    runtimeConfig: TEST_CONFIG,
    runner,
    searchProvider,
    question: "What is the current remote work policy?",
  });

  assert.equal(searchedQuery, "What is the current remote work policy?");
  assert.equal(result.answer, "Remote work is allowed up to three days per week.");
  assert.deepEqual(result.citations, ["https://example.com/policy-2025"]);
  assert.equal(result.retrievedSources.length, 1);
});

test("runOpenAiVectorRagPipeline chunks documents and retrieves only top-k relevant chunks", async (): Promise<void> => {
  const embeddingProvider: EmbeddingProvider = {
    embed: async (text): Promise<Array<number>> => {
      const lowerText = text.toLowerCase();
      return [
        lowerText.includes("justice") ? 1 : 0,
        lowerText.includes("economy") ? 1 : 0,
        lowerText.length / 1000,
      ];
    },
  };
  const vectorStore = createInMemoryVectorStore();
  const runner: VectorRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "VectorRagAnswerAgent");
      assert.match(String(input), /Justice Breyer/);
      assert.doesNotMatch(String(input), /economic recovery/);
      return { finalOutput: "The president thanked Justice Breyer." };
    },
  };

  const result = await runOpenAiVectorRagPipeline({
    runtimeConfig: TEST_CONFIG,
    runner,
    embeddingProvider,
    vectorStore,
    question: "What did the president say about Justice Breyer?",
    documents: [
      {
        id: "speech",
        text: "Justice Breyer was thanked for service.\n\nThe economy showed signs of economic recovery.",
        source: "state-of-the-union.txt",
      },
    ],
    chunkSize: 48,
    chunkOverlap: 0,
    topK: 1,
  });

  assert.equal(result.matches.length, 1);
  assert.match(result.matches[0]?.chunk.text ?? "", /Justice Breyer/);
  assert.equal(result.answer, "The president thanked Justice Breyer.");
  assert.equal(vectorStore.storedChunks.length >= 2, true);
});

test("runOpenAiGraphRagSynthesis follows relationship evidence for multi-hop context", async (): Promise<void> => {
  const graphRetriever = createInMemoryGraphRetriever({
    nodes: [
      { id: "product", label: "Product Alpha", text: "Product Alpha includes analytics." },
      { id: "price", label: "Alpha Price", text: "Product Alpha costs $20 per seat." },
      { id: "competitor", label: "Competitor X", text: "Competitor X costs $25 per seat." },
    ],
    edges: [
      { from: "product", to: "price", relation: "has_pricing" },
      { from: "product", to: "competitor", relation: "compared_with" },
    ],
  });
  const runner: GraphRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "GraphRagSynthesisAgent");
      assert.match(String(input), /has_pricing/);
      assert.match(String(input), /compared_with/);
      return { finalOutput: "Product Alpha is cheaper than Competitor X." };
    },
  };

  const result = await runOpenAiGraphRagSynthesis({
    runtimeConfig: TEST_CONFIG,
    runner,
    graphRetriever,
    question: "Compare Product Alpha pricing with Competitor X.",
    startNodeId: "product",
  });

  assert.deepEqual(
    result.evidence.map((item) => item.relation),
    ["has_pricing", "compared_with"],
  );
  assert.match(result.answer, /cheaper/);
});

test("runOpenAiAgenticRagValidation prioritizes current authoritative sources and records conflicts", async (): Promise<void> => {
  const runner: AgenticRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "AgenticRagValidationAgent");
      assert.match(String(input), /official_policy/);
      assert.match(String(input), /discarded_outdated/);
      return { finalOutput: "The 2025 official policy allows three remote days." };
    },
  };

  const result = await runOpenAiAgenticRagValidation({
    runtimeConfig: TEST_CONFIG,
    runner,
    question: "What is the remote work policy?",
    retrievedSources: [
      {
        id: "blog-2020",
        title: "Old blog post",
        text: "Remote work is not allowed.",
        url: "https://example.com/blog-2020",
        publishedYear: 2020,
        authority: "informal_blog",
      },
      {
        id: "policy-2025",
        title: "Official 2025 policy",
        text: "Remote work is allowed three days per week.",
        url: "https://example.com/policy-2025",
        publishedYear: 2025,
        authority: "official_policy",
      },
    ],
  });

  assert.equal(result.selectedSource.id, "policy-2025");
  assert.equal(result.conflictResolution.conflictingSourceIds.includes("blog-2020"), true);
  assert.equal(result.sourceAssessments[0]?.decision, "discarded_outdated");
  assert.match(result.answer, /three remote days/);
});

test("runOpenAiAgenticRagValidation calls fallback search when retrieved sources leave a knowledge gap", async (): Promise<void> => {
  let fallbackQuery = "";
  const fallbackSearchProvider: AgenticSearchProvider = {
    search: async (query): Promise<Array<{ title: string; snippet: string; link: string }>> => {
      fallbackQuery = query;
      return [
        {
          title: "Launch reaction news",
          snippet: "Customers reacted positively to yesterday's launch.",
          link: "https://example.com/launch-reaction",
        },
      ];
    },
  };
  const runner: AgenticRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "AgenticRagValidationAgent");
      assert.match(String(input), /fallback_search_used/);
      assert.match(String(input), /Launch reaction news/);
      return { finalOutput: "Fallback search found positive launch reaction." };
    },
  };

  const result = await runOpenAiAgenticRagValidation({
    runtimeConfig: TEST_CONFIG,
    runner,
    fallbackSearchProvider,
    question: "What was the market reaction to yesterday's product launch?",
    retrievedSources: [],
  });

  assert.equal(fallbackQuery, "What was the market reaction to yesterday's product launch?");
  assert.equal(result.knowledgeGap.usedFallbackSearch, true);
  assert.deepEqual(result.fallbackCitations, ["https://example.com/launch-reaction"]);
});
