import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../../../shared/codex-oauth-agent-runner.ts";

export type ReflectionOpenAIConfig = CodexOAuthRuntimeConfig & {
  subject: string;
};

export type ReflectionOpenAIResult = {
  review: string;
};

export type RunReflectionOpenAIOptions = {
  env?: NodeJS.ProcessEnv;
  runner?: AgentRunner;
  subject?: string;
};

function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

function buildReflectionOpenAIConfig(
  env: NodeJS.ProcessEnv = process.env,
  subject: string = "Python factorial function",
): ReflectionOpenAIConfig {
  return {
    ...resolveCodexOAuthRuntimeConfig({ env }),
    subject,
  };
}

function isRunReflectionOpenAIOptions(
  value: NodeJS.ProcessEnv | RunReflectionOpenAIOptions,
): value is RunReflectionOpenAIOptions {
  return (
    typeof value === "object" &&
    value !== null &&
    ("env" in value || "runner" in value || "subject" in value)
  );
}

function normalizeReflectionOptions(
  optionsOrEnv: NodeJS.ProcessEnv | RunReflectionOpenAIOptions,
): RunReflectionOpenAIOptions {
  if (isRunReflectionOpenAIOptions(optionsOrEnv)) {
    return optionsOrEnv;
  }
  return { env: optionsOrEnv };
}

export async function runReflectionOpenAI(
  optionsOrEnv: NodeJS.ProcessEnv | RunReflectionOpenAIOptions = process.env,
): Promise<ReflectionOpenAIResult> {
  const options: RunReflectionOpenAIOptions =
    normalizeReflectionOptions(optionsOrEnv);
  const config: ReflectionOpenAIConfig = buildReflectionOpenAIConfig(
    options.env ?? process.env,
    options.subject,
  );
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig: config, runner: options.runner }).runner;
  const runOptions: { maxTurns: number } = { maxTurns: 6 };

  const draftWriter: Agent = new Agent({
    name: "DraftWriter",
    model: config.backendModel,
    instructions:
      "Write a short, informative paragraph about the user's subject.",
  });
  const factChecker: Agent = new Agent({
    name: "FactChecker",
    model: config.backendModel,
    instructions: [
      "You are a meticulous fact-checker.",
      "Read the draft content provided by the user.",
      "Carefully verify the factual accuracy of all claims.",
      "Respond with a concise final review text.",
    ].join("\n"),
  });

  const draftInput: string = `Subject: ${config.subject}\nGenerate the draft paragraph.`;
  const draftOutput: unknown = (
    await runner.run(draftWriter, draftInput, runOptions)
  ).finalOutput;
  const draftText: string = toTextOutput(draftOutput);

  const reviewInput: string = `Subject: ${config.subject}\nReview this draft for factual accuracy:\n${draftText}`;
  const reviewOutput: unknown = (
    await runner.run(factChecker, reviewInput, runOptions)
  ).finalOutput;
  const review: string = toTextOutput(reviewOutput).trim();

  if (review.length === 0) {
    throw new Error(
      "OpenAI reflection workflow completed without a text response.",
    );
  }

  return { review };
}

function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
): boolean {
  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }
  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

if (isDirectModule(import.meta.url)) {
  void runReflectionOpenAI({ env: process.env })
    .then((result: ReflectionOpenAIResult): void => {
      console.log(result);
    })
    .catch((error: unknown): void => {
      const message: string = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
