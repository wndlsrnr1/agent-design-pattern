import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolveCliInput,
  runInformationProcessingWorkflow,
  type RuntimeConfig,
  type RunInformationProcessingWorkflowResult,
} from "./information-processing.workflow.ts";

test("resolveCliInput returns first CLI argument", (): void => {
  const cliInput: string | undefined = resolveCliInput([
    "node",
    "script.ts",
    "https://example.com",
  ]);
  assert.equal(cliInput, "https://example.com");
});

test("runInformationProcessingWorkflow returns runner result", async (): Promise<void> => {
  const result: RunInformationProcessingWorkflowResult =
    await runInformationProcessingWorkflow({
      sourceUrl: "https://example.com",
      runtimeConfig: {
        codexExecutablePath: "codex",
        authFilePath: "/tmp/auth.json",
        backendBaseUrl: "https://example.test/backend-api/codex",
        backendModel: "test-model",
        sessionUser: undefined,
        requestTimeoutMs: 120_000,
      },
      workflowRunner:
        async (): Promise<RunInformationProcessingWorkflowResult> => {
          return {
            sourceUrl: "https://example.com",
            extractedText: "extracted",
            summary: "summary",
            entities: [{ name: "Seoul", type: "location" }],
            knowledgeBaseFindings: [
              {
                entity: "Seoul",
                snippet: "Capital of Korea",
                sourceUrl: "https://kb.local/seoul",
              },
            ],
            finalReport: "report",
            modelName: "test-model",
          };
        },
    });

  assert.equal(result.finalReport, "report");
  assert.equal(result.entities.length, 1);
});
