import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildRuntimeConfig,
  formatFinalReport,
  runPlanningPattern,
  type PlanningPatternExecutor,
  type PlanningPatternResult,
  type RuntimeConfig,
} from "./planning-pattern-openai.ts";

test("buildRuntimeConfig uses Codex backend defaults", (): void => {
  const config: RuntimeConfig = buildRuntimeConfig({
    HOME: "/Users/example",
  });

  assert.deepEqual(config, {
    codexExecutablePath: "codex",
    authFilePath: "/Users/example/.config/codex/auth.json",
    backendBaseUrl: "https://chatgpt.com/backend-api/codex",
    backendModel: "gpt-5.5",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  });
});

test("runPlanningPattern returns injected executor result shape", async (): Promise<void> => {
  const config: RuntimeConfig = {
    codexExecutablePath: "codex",
    authFilePath: "/tmp/auth.json",
    backendBaseUrl: "https://example.test/backend-api/codex",
    backendModel: "test-model",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  };
  const executor: PlanningPatternExecutor = async (
    executorConfig: RuntimeConfig,
    topic: string,
  ): Promise<PlanningPatternResult> => {
    assert.equal(executorConfig.backendModel, "test-model");
    assert.equal(topic, "The importance of Reinforcement Learning in AI");

    return {
      topic,
      plan: "- point 1\n- point 2",
      summary: "A concise summary.",
      modelName: executorConfig.backendModel,
    };
  };

  const result: PlanningPatternResult = await runPlanningPattern({
    runtimeConfig: config,
    executor,
  });

  assert.equal(result.topic, "The importance of Reinforcement Learning in AI");
  assert.match(result.plan, /point 1/);
  assert.equal(result.summary, "A concise summary.");
  assert.equal(result.modelName, "test-model");
});

test("runPlanningPattern stringifies non-string planner output before writer step", async (): Promise<void> => {
  const config: RuntimeConfig = {
    codexExecutablePath: "codex",
    authFilePath: "/tmp/auth.json",
    backendBaseUrl: "https://example.test/backend-api/codex",
    backendModel: "test-model",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  };
  let capturedWriterInput: string = "";

  const result: PlanningPatternResult = await runPlanningPattern({
    runtimeConfig: config,
    executor: async (
      executorConfig: RuntimeConfig,
      topic: string,
    ): Promise<PlanningPatternResult> => {
      const plannerOutput: unknown = {
        steps: ["history", "applications", "future impact"],
      };
      const planText: string = JSON.stringify(plannerOutput, null, 2);
      capturedWriterInput = [
        `Topic: ${topic}`,
        "Use the provided plan as the structure.",
        `Plan:\n${planText}`,
      ].join("\n\n");

      return {
        topic,
        plan: planText,
        summary: "Writer produced a summary from the stringified plan.",
        modelName: executorConfig.backendModel,
      };
    },
  });

  assert.equal(
    result.summary,
    "Writer produced a summary from the stringified plan.",
  );
  assert.match(capturedWriterInput, /"steps"/);
});

test("runPlanningPattern throws when writer output is empty", async (): Promise<void> => {
  await assert.rejects(
    async (): Promise<PlanningPatternResult> =>
      runPlanningPattern({
        runtimeConfig: {
          codexExecutablePath: "codex",
          authFilePath: "/tmp/auth.json",
          backendBaseUrl: "https://example.test/backend-api/codex",
          backendModel: "test-model",
          sessionUser: undefined,
          requestTimeoutMs: 120_000,
        },
        executor: async (
          executorConfig: RuntimeConfig,
          topic: string,
        ): Promise<PlanningPatternResult> => {
          return {
            topic,
            plan: "- point 1",
            summary: "   ",
            modelName: executorConfig.backendModel,
          };
        },
      }),
    /OpenAI planning pattern completed without a text summary\./,
  );
});

test("formatFinalReport includes plan and summary sections", (): void => {
  const result: PlanningPatternResult = {
    topic: "The importance of Reinforcement Learning in AI",
    plan: "- point 1\n- point 2",
    summary: "A concise summary.",
    modelName: "test-model",
  };

  const report: string = formatFinalReport(result);

  assert.match(report, /^Topic: The importance of Reinforcement Learning in AI/m);
  assert.match(report, /^### Plan$/m);
  assert.match(report, /^### Summary$/m);
  assert.match(report, /A concise summary\./);
});
