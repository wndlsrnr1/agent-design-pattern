import assert from "node:assert/strict";
import { test } from "node:test";

import {
  InMemoryCandidateStore,
  runMinimalEvolutionaryOptimizer,
  type BenchmarkCandidate,
  type CandidateProposer,
} from "./openai-evolutionary-optimizer-minimal.ts";

test("runMinimalEvolutionaryOptimizer proposes, benchmarks, saves, and returns the best candidate", async (): Promise<void> => {
  const store = new InMemoryCandidateStore([
    {
      id: "seed",
      source: "function solve(input) { return input.slice().sort(); }",
      score: 0.4,
    },
  ]);
  const propose: CandidateProposer = async (parent): Promise<string> => {
    assert.equal(parent.id, "seed");
    return "function solve(input) { return quickSort(input); }";
  };
  const benchmark: BenchmarkCandidate = async (source): Promise<number> => {
    assert.match(source, /quickSort/);
    return 0.9;
  };

  const result = await runMinimalEvolutionaryOptimizer({
    store,
    propose,
    benchmark,
    now: (): number => 1_700_000_003,
  });

  assert.equal(result.candidate.id, "candidate-1700000003");
  assert.equal(result.candidate.score, 0.9);
  assert.equal(result.best.id, "candidate-1700000003");
  assert.deepEqual(store.list(), [
    {
      id: "seed",
      source: "function solve(input) { return input.slice().sort(); }",
      score: 0.4,
    },
    {
      id: "candidate-1700000003",
      source: "function solve(input) { return quickSort(input); }",
      score: 0.9,
      parentId: "seed",
    },
  ]);
});
