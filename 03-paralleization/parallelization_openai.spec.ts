import assert from "node:assert/strict";
import { test } from "node:test";

import {
  runOpenAIWorkflow,
  type OpenAIConfig,
  type OpenAIWorkflowResult,
  type ResearchSummary,
} from "./parallelization_openai.ts";

test("runOpenAIWorkflow returns executor result shape", async (): Promise<void> => {
  const config: OpenAIConfig = {
    codexExecutablePath: "codex",
    authFilePath: "/tmp/auth.json",
    backendBaseUrl: "https://example.test/backend-api/codex",
    backendModel: "test-model",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  };

  const result: OpenAIWorkflowResult = await runOpenAIWorkflow(
    config,
    async (executorConfig: OpenAIConfig): Promise<OpenAIWorkflowResult> => {
      assert.equal(executorConfig.backendModel, "test-model");

      const summaries: Array<ResearchSummary> = [
        {
          topic: "renewable energy sources",
          summary: "summary-a",
          outputKey: "renewable_energy_result",
        },
        {
          topic: "electric vehicle technology",
          summary: "summary-b",
          outputKey: "ev_technology_result",
        },
        {
          topic: "carbon capture methods",
          summary: "summary-c",
          outputKey: "carbon_capture_result",
        },
      ];

      const injectedResult: OpenAIWorkflowResult = {
        summaries,
        mergedReport: "merged-report",
        modelName: executorConfig.backendModel,
      };
      return injectedResult;
    },
  );

  assert.equal(result.summaries.length, 3);
  assert.equal(result.mergedReport, "merged-report");
  assert.equal(result.modelName, "test-model");
});

test("runOpenAIWorkflow propagates executor failures", async (): Promise<void> => {
  const config: OpenAIConfig = {
    codexExecutablePath: "codex",
    authFilePath: "/tmp/auth.json",
    backendBaseUrl: "https://example.test/backend-api/codex",
    backendModel: "test-model",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  };

  await assert.rejects(
    async (): Promise<OpenAIWorkflowResult> =>
      runOpenAIWorkflow(config, async (): Promise<OpenAIWorkflowResult> => {
        throw new Error("executor failure");
      }),
    /executor failure/,
  );
});
