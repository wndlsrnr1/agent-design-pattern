/**
 * 이 파일을 읽는 법: 9장 Learning and Adaptation OpenAI 예제들을 네트워크 없이 검증하는 테스트입니다.
 *
 * 테스트는 실제 모델 품질보다 "경험을 기록하고, 평가하고, 다음 행동 규칙이나 후보를 어떻게 바꾸는가"를 확인합니다.
 * 그래서 fake runner, in-memory store, deterministic evaluator를 사용해 online feedback, preference update,
 * self-improvement archive, evolutionary optimization의 데이터 흐름을 각각 작게 검증합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CodexOAuthRuntimeConfig } from "../shared/codex-oauth-agent-runner.ts";

import {
  InMemoryAdaptiveInstructionStore,
  runOpenAiOnlineFeedbackLoop,
  type AgentRunner as OnlineAgentRunner,
  type FeedbackEvaluator,
  type OnlineFeedbackLogger,
} from "./openai-online-feedback-loop.ts";
import {
  InMemoryPreferencePolicyStore,
  runOpenAiPreferencePolicyUpdate,
  type AgentRunner as PreferenceAgentRunner,
  type PreferencePolicyLogger,
  type PreferenceExample,
} from "./openai-preference-policy-update.ts";
import {
  InMemorySelfImprovementArchive,
  runOpenAiSelfImprovingCodingAgent,
  selectBestAgentVersion,
  type AgentRunner as SelfImprovementAgentRunner,
  type AgentVersion,
  type BenchmarkEvaluator,
  type Overseer,
  type SelfImprovementLogger,
} from "./openai-self-improving-coding-agent.ts";
import {
  InMemoryEvolutionArchive,
  runOpenAiEvolutionaryOptimizer,
  type AgentRunner as EvolutionAgentRunner,
  type CandidateEvaluator,
  type EvaluatedProgram,
  type EvolutionaryOptimizerLogger,
} from "./openai-evolutionary-optimizer.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/auth.json",
  backendBaseUrl: "https://example.test/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiOnlineFeedbackLoop records feedback and adapts instructions when the score is low", async (): Promise<void> => {
  const store = new InMemoryAdaptiveInstructionStore({
    learning_agent: "Answer with one concise paragraph.",
  });
  const runner: OnlineAgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "OnlineFeedbackAgent") {
        assert.match(String(input), /Answer with one concise paragraph/);
        return { finalOutput: "Initial answer without enough structure." };
      }

      assert.equal(agent.name, "OnlineInstructionAdaptationAgent");
      assert.match(String(input), /score: 0.4/);
      return {
        finalOutput:
          "Answer with a two-step checklist and include one concrete improvement.",
      };
    },
  };
  const evaluator: FeedbackEvaluator = {
    evaluate: async (): Promise<{ score: number; reason: string }> => ({
      score: 0.4,
      reason: "Missing structure.",
    }),
  };
  const logs: Array<string> = [];
  const logger: OnlineFeedbackLogger = (message: string): void => {
    logs.push(message);
  };

  const result = await runOpenAiOnlineFeedbackLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    store,
    evaluator,
    logger,
    task: "Explain adaptive agents.",
    feedback: "Make the answer easier to act on.",
    now: (): number => 1_700_000_000,
  });

  assert.equal(result.adapted, true);
  assert.equal(result.instructionsBefore, "Answer with one concise paragraph.");
  assert.equal(
    result.instructionsAfter,
    "Answer with a two-step checklist and include one concrete improvement.",
  );
  assert.equal(await store.get("learning_agent"), result.instructionsAfter);
  assert.deepEqual(store.listInteractions()[0], result.record);
  assert.match(logs.join("\n"), /\[ofl\] request:answer/);
  assert.match(logs.join("\n"), /\[ofl\] response:answer/);
  assert.match(logs.join("\n"), /\[ofl\] request:evaluator/);
  assert.match(logs.join("\n"), /\[ofl\] response:evaluator score=0\.4/);
  assert.match(logs.join("\n"), /\[ofl\] request:adaptation/);
  assert.match(logs.join("\n"), /\[ofl\] store:put key=learning_agent/);
  assert.match(logs.join("\n"), /\[ofl\] store:record adapted=true/);
});

test("runOpenAiOnlineFeedbackLoop keeps instructions when the score is already good", async (): Promise<void> => {
  const store = new InMemoryAdaptiveInstructionStore({
    learning_agent: "Keep answers short and direct.",
  });
  let adaptationCalls: number = 0;
  const runner: OnlineAgentRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "OnlineInstructionAdaptationAgent") {
        adaptationCalls += 1;
      }
      return { finalOutput: "Useful answer." };
    },
  };
  const evaluator: FeedbackEvaluator = {
    evaluate: async (): Promise<{ score: number; reason: string }> => ({
      score: 0.95,
      reason: "Already satisfies feedback.",
    }),
  };

  const result = await runOpenAiOnlineFeedbackLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    store,
    evaluator,
    successThreshold: 0.8,
  });

  assert.equal(result.adapted, false);
  assert.equal(adaptationCalls, 0);
  assert.equal(result.instructionsAfter, "Keep answers short and direct.");
});

test("runOpenAiPreferencePolicyUpdate persists preference examples and the updated policy", async (): Promise<void> => {
  const store = new InMemoryPreferencePolicyStore({
    answer_policy: {
      key: "answer_policy",
      instructions: "Prefer broad explanations.",
      revision: 2,
    },
  });
  const examples: Array<PreferenceExample> = [
    {
      prompt: "Explain PPO vs DPO.",
      preferred: "DPO updates from chosen/rejected pairs directly.",
      rejected: "PPO is always simpler.",
      reason: "The preferred answer states the contrast without overclaiming.",
    },
  ];
  const runner: PreferenceAgentRunner = {
    run: async (_agent, input): Promise<{ finalOutput: unknown }> => {
      assert.match(String(input), /Prefer broad explanations/);
      assert.match(String(input), /DPO updates from chosen\/rejected pairs/);
      return {
        finalOutput:
          "Prefer careful contrasts, mention chosen/rejected examples, and avoid claiming that instruction updates are model fine-tuning.",
      };
    },
  };
  const logs: Array<string> = [];
  const logger: PreferencePolicyLogger = (message: string): void => {
    logs.push(message);
  };

  const result = await runOpenAiPreferencePolicyUpdate({
    runtimeConfig: TEST_CONFIG,
    runner,
    store,
    examples,
    logger,
  });

  assert.equal(result.policyBefore.revision, 2);
  assert.equal(result.policyAfter.revision, 3);
  assert.match(result.policyAfter.instructions, /chosen\/rejected examples/);
  assert.deepEqual(await store.get("answer_policy"), result.policyAfter);
  assert.deepEqual(store.listPreferenceExamples(), examples);
  assert.match(logs.join("\n"), /\[ppu\] store:get key=answer_policy revision=2/);
  assert.match(logs.join("\n"), /\[ppu\] store:record examples=1/);
  assert.match(logs.join("\n"), /\[ppu\] request:policy/);
  assert.match(logs.join("\n"), /\[ppu\] response:policy/);
  assert.match(logs.join("\n"), /\[ppu\] store:put key=answer_policy revision=3/);
  assert.match(logs.join("\n"), /\[ppu\] store:state key=answer_policy revision=2->3/);
});

test("selectBestAgentVersion uses the chapter fitness formula", (): void => {
  const versions: Array<AgentVersion> = [
    {
      id: "slow-expensive",
      instructions: "Use full overwrite edits.",
      benchmarkScore: 0.82,
      successRate: 0.75,
      latencyMs: 9000,
      costUnits: 25,
      notes: "Accurate but costly.",
    },
    {
      id: "balanced-diff",
      instructions: "Use diff-based edits.",
      benchmarkScore: 0.8,
      successRate: 0.78,
      latencyMs: 1200,
      costUnits: 5,
      notes: "Slightly lower score but much cheaper.",
    },
  ];

  const selected = selectBestAgentVersion(versions);

  assert.equal(selected.id, "balanced-diff");
});

test("runOpenAiSelfImprovingCodingAgent selects the best archived version and records an evaluated candidate", async (): Promise<void> => {
  const archive = new InMemorySelfImprovementArchive([
    {
      id: "v1",
      instructions: "Overwrite whole files.",
      benchmarkScore: 0.45,
      successRate: 0.4,
      latencyMs: 5000,
      costUnits: 20,
      notes: "Baseline.",
    },
    {
      id: "v2",
      instructions: "Use targeted diffs.",
      benchmarkScore: 0.78,
      successRate: 0.75,
      latencyMs: 1500,
      costUnits: 8,
      notes: "Best current version.",
    },
  ]);
  const runner: SelfImprovementAgentRunner = {
    run: async (_agent, input): Promise<{ finalOutput: unknown }> => {
      assert.match(String(input), /v2/);
      return {
        finalOutput:
          "Use targeted diffs, inspect symbols before editing, and stop after benchmark evidence.",
      };
    },
  };
  const evaluator: BenchmarkEvaluator = {
    evaluate: async (candidate): Promise<{
      versionId: string;
      benchmarkScore: number;
      successRate: number;
      latencyMs: number;
      costUnits: number;
    }> => ({
      versionId: candidate.id,
      benchmarkScore: 0.84,
      successRate: 0.82,
      latencyMs: 1300,
      costUnits: 7,
    }),
  };
  const overseer: Overseer = {
    review: async (): Promise<{ action: "continue"; reason: string }> => ({
      action: "continue",
      reason: "Proposal is bounded.",
    }),
  };
  const logs: Array<string> = [];
  const logger: SelfImprovementLogger = (message: string): void => {
    logs.push(message);
  };

  const result = await runOpenAiSelfImprovingCodingAgent({
    runtimeConfig: TEST_CONFIG,
    runner,
    archive,
    evaluator,
    overseer,
    logger,
    now: (): number => 1_700_000_001,
  });

  assert.equal(result.selectedVersion.id, "v2");
  assert.match(result.candidate.instructions, /inspect symbols/);
  assert.equal(result.benchmark.benchmarkScore, 0.84);
  assert.equal(archive.listVersions().length, 3);
  assert.deepEqual(archive.listVersions()[2], result.candidate);
  assert.deepEqual(
    logs.map((message: string): string => message.replace(/candidate-\d+/, "candidate-TIME")),
    [
      "[sica] store:list versions=2",
      "[sica] store:selected id=v2",
      '[sica] request:planner agent=SelfImprovementPlannerAgent input="Task: Improve a coding agent so it makes smaller, evidence-backed edits. Selected archived version: { "id": "v2", "in..."',
      '[sica] response:planner output="Use targeted diffs, inspect symbols before editing, and stop after benchmark evidence."',
      '[sica] request:overseer selected=v2 proposal="Use targeted diffs, inspect symbols before editing, and stop after benchmark evidence."',
      '[sica] response:overseer action=continue reason="Proposal is bounded."',
      "[sica] request:evaluator candidate=v2-candidate-TIME",
      "[sica] response:evaluator score=0.84 success=0.82 latencyMs=1300 cost=7",
      "[sica] store:add id=v2-candidate-TIME",
      "[sica] store:state versions=3 latest=v2-candidate-TIME",
    ],
  );
});

test("runOpenAiSelfImprovingCodingAgent stops when the overseer detects stagnation", async (): Promise<void> => {
  const archive = new InMemorySelfImprovementArchive([
    {
      id: "v1",
      instructions: "Repeat the same edit strategy.",
      benchmarkScore: 0.5,
      successRate: 0.5,
      latencyMs: 2000,
      costUnits: 10,
      notes: "Baseline.",
    },
  ]);
  const runner: SelfImprovementAgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({
      finalOutput: "Repeat the same edit strategy.",
    }),
  };
  const evaluator: BenchmarkEvaluator = {
    evaluate: async (): Promise<never> => {
      throw new Error("Evaluator should not run after overseer cancellation.");
    },
  };
  const overseer: Overseer = {
    review: async (): Promise<{ action: "cancel"; reason: string }> => ({
      action: "cancel",
      reason: "Stagnation detected in repeated proposals.",
    }),
  };

  await assert.rejects(
    (): Promise<unknown> =>
      runOpenAiSelfImprovingCodingAgent({
        runtimeConfig: TEST_CONFIG,
        runner,
        archive,
        evaluator,
        overseer,
      }),
    /Overseer cancelled self-improvement: Stagnation detected/,
  );
  assert.equal(archive.listVersions().length, 1);
});

test("runOpenAiEvolutionaryOptimizer evaluates proposed candidates and returns the best program", async (): Promise<void> => {
  const archive = new InMemoryEvolutionArchive([
    {
      id: "seed-slow",
      source: "function solve(input) { return input.sort(); }",
      generation: 0,
      metrics: {
        score: 0.52,
        testsPassed: 6,
        latencyMs: 80,
      },
    },
    {
      id: "seed-fast",
      source: "function solve(input) { return quickSort(input); }",
      generation: 0,
      metrics: {
        score: 0.74,
        testsPassed: 8,
        latencyMs: 30,
      },
    },
  ]);
  const runner: EvolutionAgentRunner = {
    run: async (_agent, input): Promise<{ finalOutput: unknown }> => {
      assert.match(String(input), /seed-fast/);
      return {
        finalOutput:
          "function solve(input) { return quickSortWithInsertionCutoff(input); }",
      };
    },
  };
  const evaluator: CandidateEvaluator = {
    evaluate: async (): Promise<{
      score: number;
      testsPassed: number;
      latencyMs: number;
    }> => ({
      score: 0.91,
      testsPassed: 10,
      latencyMs: 18,
    }),
  };
  const logs: Array<string> = [];
  const logger: EvolutionaryOptimizerLogger = (message: string): void => {
    logs.push(message);
  };

  const result = await runOpenAiEvolutionaryOptimizer({
    runtimeConfig: TEST_CONFIG,
    runner,
    archive,
    evaluator,
    logger,
    iterations: 1,
    now: (): number => 1_700_000_002,
  });

  assert.equal(result.bestProgram.id, "candidate-1-1700000002");
  assert.equal(result.bestProgram.metrics.score, 0.91);
  assert.equal(result.evaluatedPrograms.length, 3);
  assert.deepEqual(archive.listEvaluatedPrograms(), result.evaluatedPrograms);
  assert.match(logs.join("\n"), /\[evo\] store:list iteration=1 programs=2/);
  assert.match(logs.join("\n"), /\[evo\] store:selected parent=seed-fast score=0\.74/);
  assert.match(logs.join("\n"), /\[evo\] request:proposal/);
  assert.match(logs.join("\n"), /\[evo\] response:proposal/);
  assert.match(logs.join("\n"), /\[evo\] request:evaluator candidate=candidate-1-1700000002/);
  assert.match(logs.join("\n"), /\[evo\] response:evaluator score=0\.91 tests=10 latencyMs=18/);
  assert.match(logs.join("\n"), /\[evo\] store:state programs=3 latest=candidate-1-1700000002/);
  assert.match(logs.join("\n"), /\[evo\] store:best id=candidate-1-1700000002 score=0\.91/);
});

test("runOpenAiEvolutionaryOptimizer rejects empty candidate proposals", async (): Promise<void> => {
  const archive = new InMemoryEvolutionArchive([
    {
      id: "seed",
      source: "function solve(input) { return input; }",
      generation: 0,
      metrics: {
        score: 0.1,
        testsPassed: 1,
        latencyMs: 10,
      },
    },
  ]);
  const runner: EvolutionAgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "   " }),
  };
  const evaluator: CandidateEvaluator = {
    evaluate: async (): Promise<never> => {
      throw new Error("Evaluator should not run for an empty proposal.");
    },
  };

  await assert.rejects(
    (): Promise<unknown> =>
      runOpenAiEvolutionaryOptimizer({
        runtimeConfig: TEST_CONFIG,
        runner,
        archive,
        evaluator,
      }),
    /EvolutionProposalAgent returned an empty candidate/,
  );
});
