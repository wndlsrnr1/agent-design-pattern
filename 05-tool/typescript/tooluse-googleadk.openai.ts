import {
  Agent,
  type Session,
} from "@openai/agents";
import { randomUUID } from "node:crypto";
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
} from "../../shared/codex-oauth-agent-runner.ts";

/**
 * Run:
 * node --env-file=.env --experimental-strip-types ./05-tool/typescript/tooluse-googleadk.openai.ts
 */

export type OpenAISearchSessionRouting = {
  appName: string;
  userId: string;
  sessionId: string;
};

export type OpenAISearchRuntimeConfig = CodexOAuthRuntimeConfig & {
  sessionRouting: OpenAISearchSessionRouting;
};

function resolveOpenAISearchRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
): OpenAISearchRuntimeConfig {
  return {
    ...resolveCodexOAuthRuntimeConfig({ env }),
    sessionRouting: {
      appName: "Google Search_agent",
      userId: env.CODEX_SEARCH_USER_ID?.trim() || randomUUID(),
      sessionId: env.CODEX_SEARCH_SESSION_ID?.trim() || randomUUID(),
    },
  };
}

function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

export function runSimulatedSearch(query: string): string {
  const normalizedQuery: string = query.trim();
  if (!normalizedQuery) {
    throw new Error("Search query is empty.");
  }

  return `Search results for '${normalizedQuery}': top headlines mention rapid model releases, enterprise AI deployment, and regulation updates.`;
}

export async function runOpenAISearchAgent(
  query: string,
  config: OpenAISearchRuntimeConfig = resolveOpenAISearchRuntimeConfig(process.env),
  runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner,
): Promise<string> {
  const searchResult: string = runSimulatedSearch(query);
  const searchAgent: Agent = new Agent({
    name: "basic_search_agent",
    model: config.backendModel,
    instructions: [
      "You are a search result presenter.",
      "Use the provided local simulated_search output.",
      "Return only the search output as plain text.",
    ].join("\n"),
  });

  const runResult = await runner.run(
    searchAgent,
    [
      `User query: ${query}`,
      `Session: ${config.sessionRouting.appName}:${config.sessionRouting.userId}:${config.sessionRouting.sessionId}`,
      `Local simulated_search output: ${searchResult}`,
    ].join("\n"),
    { maxTurns: 3 },
  );
  const finalText: string = toTextOutput(runResult.finalOutput).trim();
  if (finalText.length === 0) {
    throw new Error("OpenAI search agent completed without a text response.");
  }

  return finalText;
}

function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
): boolean {
  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }
  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAISearchAgent("what's the latest ai news?")
    .then((responseText: string): void => {
      console.log("Agent Response:", responseText);
    })
    .catch((error: unknown): void => {
      const message: string = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
