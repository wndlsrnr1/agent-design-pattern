import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolveCliInput,
  runMultimodalMultistepReasoningWorkflow,
  type RuntimeConfig,
  type RunMultimodalMultistepReasoningWorkflowResult,
} from "./multimodal-multistep-reasoning.workflow.ts";

test("resolveCliInput returns image URL", (): void => {
  const cliInput: string | undefined = resolveCliInput([
    "node",
    "script.ts",
    "https://example.com/image.png",
  ]);
  assert.equal(cliInput, "https://example.com/image.png");
});

test("runMultimodalMultistepReasoningWorkflow returns all reasoning stages", async (): Promise<void> => {
  const result: RunMultimodalMultistepReasoningWorkflowResult =
    await runMultimodalMultistepReasoningWorkflow({
      imageUrl: "https://example.com/image.png",
      runtimeConfig: {
        codexExecutablePath: "codex",
        authFilePath: "/tmp/auth.json",
        backendBaseUrl: "https://example.test/backend-api/codex",
        backendModel: "test-model",
        sessionUser: undefined,
        requestTimeoutMs: 120_000,
      },
      workflowRunner:
        async (): Promise<RunMultimodalMultistepReasoningWorkflowResult> => {
          return {
            imageUrl: "https://example.com/image.png",
            extractedText: "label A, label B",
            labelMapping: "A -> row1, B -> row2",
            tableInterpretation: "row2 exceeds threshold",
            finalConclusion: "alert required",
            modelName: "test-model",
          };
        },
    });

  assert.match(result.tableInterpretation, /threshold/);
  assert.equal(result.finalConclusion, "alert required");
});
