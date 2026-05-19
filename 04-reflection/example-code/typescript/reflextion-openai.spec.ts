import assert from "node:assert/strict";
import { test } from "node:test";
import type { Agent } from "@openai/agents";

type ReflectionOpenAIResult = {
  review: string;
};

type ReflectionRunResult = {
  finalOutput: unknown;
};

type ReflectionRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<ReflectionRunResult>;
};

type ReflectionOpenAIModule = {
  runReflectionOpenAI: (
    options?: {
      env?: NodeJS.ProcessEnv;
      runner?: ReflectionRunner;
    },
  ) => Promise<ReflectionOpenAIResult>;
};

type RunnerRunMock = (
  agent: Agent,
  input: string,
  options?: { maxTurns?: number },
) => Promise<ReflectionRunResult>;

async function loadReflectionOpenAIModule(): Promise<ReflectionOpenAIModule> {
  const modulePath: string = "./reflextion-openai.ts";
  const loadedModule: unknown = await import(modulePath);
  const typedModule: ReflectionOpenAIModule =
    loadedModule as ReflectionOpenAIModule;
  return typedModule;
}

function createTestEnv(): NodeJS.ProcessEnv {
  return {
    CODEX_AUTH_FILE: "/tmp/auth.json",
    CODEX_BACKEND_BASE_URL: "https://example.test/backend-api/codex",
    CODEX_BACKEND_MODEL: "test-model",
  };
}

function createRunnerMock(mockRun: RunnerRunMock): ReflectionRunner {
  return {
    run: mockRun,
  };
}

test("runReflectionOpenAI returns { review } from FactChecker output", async (): Promise<void> => {
  const reflectionModule: ReflectionOpenAIModule =
    await loadReflectionOpenAIModule();
  const calledAgents: Array<string> = [];
  const runner = createRunnerMock(
    async (
      agent: Agent,
      _input: string,
      options?: { maxTurns?: number },
    ): Promise<ReflectionRunResult> => {
      calledAgents.push(agent.name);
      assert.equal(options?.maxTurns, 6);
      if (agent.name === "DraftWriter") {
        return { finalOutput: "draft paragraph" };
      }
      return { finalOutput: "ACCURATE: facts look correct." };
    },
  );

  const result: ReflectionOpenAIResult =
    await reflectionModule.runReflectionOpenAI({
      env: createTestEnv(),
      runner,
    });
  assert.deepEqual(result, { review: "ACCURATE: facts look correct." });
  assert.deepEqual(calledAgents, ["DraftWriter", "FactChecker"]);
});

test("runReflectionOpenAI throws when final review text is empty", async (): Promise<void> => {
  const reflectionModule: ReflectionOpenAIModule =
    await loadReflectionOpenAIModule();
  const runner = createRunnerMock(
    async (agent: Agent): Promise<ReflectionRunResult> => {
      if (agent.name === "DraftWriter") {
        return { finalOutput: "draft paragraph" };
      }
      return { finalOutput: "   " };
    },
  );

  await assert.rejects(
    async (): Promise<ReflectionOpenAIResult> =>
      reflectionModule.runReflectionOpenAI({
        env: createTestEnv(),
        runner,
      }),
    /OpenAI reflection workflow completed without a text response\./,
  );
});

test("runReflectionOpenAI throws controlled error when reviewer finalOutput is undefined", async (): Promise<void> => {
  const reflectionModule: ReflectionOpenAIModule =
    await loadReflectionOpenAIModule();
  const runner = createRunnerMock(
    async (agent: Agent): Promise<ReflectionRunResult> => {
      if (agent.name === "DraftWriter") {
        return { finalOutput: "draft paragraph" };
      }
      return { finalOutput: undefined };
    },
  );

  await assert.rejects(
    async (): Promise<ReflectionOpenAIResult> =>
      reflectionModule.runReflectionOpenAI({
        env: createTestEnv(),
        runner,
      }),
    /OpenAI reflection workflow completed without a text response\./,
  );
});

test("runReflectionOpenAI stringifies non-string draft output before review", async (): Promise<void> => {
  const reflectionModule: ReflectionOpenAIModule =
    await loadReflectionOpenAIModule();
  let capturedReviewInput: string = "";
  const runner = createRunnerMock(
    async (agent: Agent, input: string): Promise<ReflectionRunResult> => {
      if (agent.name === "DraftWriter") {
        return { finalOutput: { value: "draft paragraph" } };
      }
      capturedReviewInput = input;
      return { finalOutput: "review paragraph" };
    },
  );

  const result: ReflectionOpenAIResult =
    await reflectionModule.runReflectionOpenAI({
      env: createTestEnv(),
      runner,
    });
  assert.equal(result.review, "review paragraph");
  assert.match(capturedReviewInput, /"value": "draft paragraph"/);
});
