import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolveCliInput,
  runComplexQueryAnsweringWorkflow,
  type RunComplexQueryAnsweringWorkflowResult,
  type RuntimeConfig,
} from "./complex-query-answering.workflow.ts";

test("resolveCliInput joins trailing arguments into one question", (): void => {
  const cliInput: string | undefined = resolveCliInput([
    "node",
    "script.ts",
    "what",
    "is",
    "new",
    "deal",
  ]);
  assert.equal(cliInput, "what is new deal");
});

test("runComplexQueryAnsweringWorkflow returns synthesized answer from runner", async (): Promise<void> => {
  const result: RunComplexQueryAnsweringWorkflowResult =
    await runComplexQueryAnsweringWorkflow({
      question: "sample question",
      runtimeConfig: {
        codexExecutablePath: "codex",
        authFilePath: "/tmp/auth.json",
        backendBaseUrl: "https://example.test/backend-api/codex",
        backendModel: "test-model",
        sessionUser: undefined,
        requestTimeoutMs: 120_000,
      },
      workflowRunner:
        async (): Promise<RunComplexQueryAnsweringWorkflowResult> => {
          return {
            originalQuestion: "sample question",
            subQuestions: ["cause?", "policy?"],
            causeResearch: "cause data",
            policyResearch: "policy data",
            synthesizedAnswer: "final answer",
            modelName: "test-model",
          };
        },
    });

  assert.equal(result.subQuestions.length, 2);
  assert.equal(result.synthesizedAnswer, "final answer");
});
