import assert from "node:assert/strict";
import { test } from "node:test";

import {
  createCodexRunnableModel,
  serializeCodexRunnableInput,
  type CodexPromptRunner,
} from "./codex-langchain-runnable.ts";
import type { CodexOAuthRuntimeConfig } from "./codex-oauth-agent-runner.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "gpt-test",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("serializeCodexRunnableInput preserves LangChain chat prompt messages", (): void => {
  const serialized: string = serializeCodexRunnableInput({
    toChatMessages: (): Array<{ _getType: () => string; content: string }> => [
      { _getType: (): string => "system", content: "Classify the request." },
      { _getType: (): string => "human", content: "Book me a hotel." },
    ],
  });

  assert.equal(
    serialized,
    "SYSTEM:\nClassify the request.\n\nHUMAN:\nBook me a hotel.",
  );
});

test("createCodexRunnableModel delegates prompt text to Codex backend runner", async (): Promise<void> => {
  const prompts: Array<string> = [];
  const runner: CodexPromptRunner = {
    runPrompt: async (prompt: string): Promise<string> => {
      prompts.push(prompt);
      return "booker";
    },
  };

  const model = createCodexRunnableModel(TEST_CONFIG, {
    runner,
    instructions: "Return one routing label.",
  });
  const output: string = await model.invoke("Route: Book me a hotel.");

  assert.equal(output, "booker");
  assert.deepEqual(prompts, ["Route: Book me a hotel."]);
});
