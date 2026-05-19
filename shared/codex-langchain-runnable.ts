import { RunnableLambda } from "@langchain/core/runnables";

import {
  createCodexOAuthRunner,
  type CodexOAuthRuntimeConfig,
} from "./codex-oauth-agent-runner.ts";

export type CodexPromptRunner = {
  runPrompt: (
    prompt: string,
    options?: { instructions?: string; modelName?: string },
  ) => Promise<string>;
};

export type CodexRunnableModelOptions = {
  runner?: CodexPromptRunner;
  instructions?: string;
};

type ChatMessageLike = {
  content: unknown;
  _getType?: () => string;
};

type ChatPromptValueLike = {
  toChatMessages: () => Array<ChatMessageLike>;
};

export function createCodexRunnableModel(
  config: CodexOAuthRuntimeConfig,
  options: CodexRunnableModelOptions = {},
): RunnableLambda<unknown, string> {
  const runner: CodexPromptRunner =
    options.runner ?? createCodexOAuthRunner(config);

  return RunnableLambda.from(
    async (input: unknown): Promise<string> =>
      runner.runPrompt(serializeCodexRunnableInput(input), {
        instructions: options.instructions,
        modelName: config.backendModel,
      }),
  );
}

export function serializeCodexRunnableInput(input: unknown): string {
  if (isChatPromptValue(input)) {
    return input
      .toChatMessages()
      .map((message: ChatMessageLike): string => {
        const role: string = message._getType?.().toUpperCase() || "MESSAGE";
        return `${role}:\n${serializeMessageContent(message.content)}`;
      })
      .join("\n\n");
  }

  return serializeMessageContent(input);
}

function isChatPromptValue(input: unknown): input is ChatPromptValueLike {
  return (
    typeof input === "object" &&
    input !== null &&
    "toChatMessages" in input &&
    typeof (input as { toChatMessages?: unknown }).toChatMessages === "function"
  );
}

function serializeMessageContent(content: unknown): string {
  if (typeof content === "string") {
    return content;
  }
  if (Array.isArray(content)) {
    return content
      .map((part: unknown): string => serializeMessageContent(part))
      .join("\n");
  }
  if (typeof content === "object" && content !== null && "text" in content) {
    const text: unknown = (content as { text?: unknown }).text;
    return typeof text === "string" ? text : JSON.stringify(content);
  }
  return JSON.stringify(content) ?? "";
}
