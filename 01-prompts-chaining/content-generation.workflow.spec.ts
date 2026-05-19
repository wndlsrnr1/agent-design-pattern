import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolveCliInput,
  runContentGenerationWorkflow,
  type RunContentGenerationWorkflowResult,
  type RuntimeConfig,
} from "./content-generation.workflow.ts";

test("resolveCliInput parses user interest", (): void => {
  const cliInput: string | undefined = resolveCliInput([
    "node",
    "script.ts",
    "AI",
    "research",
  ]);
  assert.equal(cliInput, "AI research");
});

test("runContentGenerationWorkflow returns full draft outputs", async (): Promise<void> => {
  const result: RunContentGenerationWorkflowResult =
    await runContentGenerationWorkflow({
      userInterest: "AI research",
      runtimeConfig: {
        codexExecutablePath: "codex",
        authFilePath: "/tmp/auth.json",
        backendBaseUrl: "https://example.test/backend-api/codex",
        backendModel: "test-model",
        sessionUser: undefined,
        requestTimeoutMs: 120_000,
      },
      workflowRunner: async (): Promise<RunContentGenerationWorkflowResult> => {
        return {
          userInterest: "AI research",
          ideas: ["idea1", "idea2"],
          selectedIdea: "idea1",
          outline: ["intro", "body"],
          sections: ["intro section", "body section"],
          refinedDraft: "final draft",
          modelName: "test-model",
        };
      },
    });

  assert.equal(result.selectedIdea, "idea1");
  assert.equal(result.sections.length, 2);
});
