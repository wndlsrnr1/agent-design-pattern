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
import { runSafeCalculator } from "../practice/tooluse-openai-calc.ts";

/**
 * Run:
 * node --env-file=.env --experimental-strip-types ./05-tool/typescript/tooluse-googleadk2.openai.ts
 */

export type OpenAICalculatorSessionRouting = {
  appName: string;
  userId: string;
  sessionId: string;
};

export type ConfigDTO = CodexOAuthRuntimeConfig & {
  sessionRouting: OpenAICalculatorSessionRouting;
};

function resolveOpenAICalculatorRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
): ConfigDTO {
  return {
    ...resolveCodexOAuthRuntimeConfig({ env }),
    sessionRouting: {
      appName: "calculator",
      userId: env.CODEX_CALCULATOR_USER_ID?.trim() || randomUUID(),
      sessionId: env.CODEX_CALCULATOR_SESSION_ID?.trim() || randomUUID(),
    },
  };
}

function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

export async function runExample(
  query: string,
  config: ConfigDTO = resolveOpenAICalculatorRuntimeConfig(process.env),
  runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner,
): Promise<string> {
  const calculatorResult: string = runSafeCalculator(query);
  const calculatorAgent: Agent = new Agent({
    name: "calculator_agent",
    model: config.backendModel,
    instructions: [
      "You are a calculator result presenter.",
      "Use the provided local safe_calculator result.",
      "Return only the result text, without markdown or explanation.",
    ].join("\n"),
  });

  const runResult = await runner.run(
    calculatorAgent,
    [
      `User request: ${query}`,
      `Session: ${config.sessionRouting.appName}:${config.sessionRouting.userId}:${config.sessionRouting.sessionId}`,
      `Local safe_calculator result: ${calculatorResult}`,
    ].join("\n"),
    { maxTurns: 3 },
  );
  const finalText: string = toTextOutput(runResult.finalOutput).trim();
  if (finalText.length === 0) {
    throw new Error("OpenAI calculator agent completed without a text response.");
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
  const config: ConfigDTO = resolveOpenAICalculatorRuntimeConfig(process.env);
  void runExample("Calculate the value of (5 + 7) * 3", config)
    .then((firstResult: string): Promise<string> => {
      console.log(`==> Final Agent Response: ${firstResult}`);
      return runExample("What is 10 factorial?", config);
    })
    .then((secondResult: string): void => {
      console.log(`==> Final Agent Response: ${secondResult}`);
    })
    .catch((error: unknown): void => {
      const message: string = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
