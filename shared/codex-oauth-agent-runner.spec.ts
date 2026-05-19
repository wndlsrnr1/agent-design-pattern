import { Agent } from "@openai/agents";
import assert from "node:assert/strict";
import { execPath } from "node:process";
import { test } from "node:test";

import {
  buildCodexAgentPrompt,
  buildCodexOAuthRuntimeConfig,
  CodexOAuthAgentRunner,
  executeCodexCommand,
  parseCodexOAuthCredentials,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
  type AgentRunner,
  type CodexOAuthCommandExecutor,
  type CodexOAuthCommandOptions,
  type CodexOAuthCommandResult,
  type CodexOAuthRuntimeConfig,
} from "./codex-oauth-agent-runner.ts";

type RecordedCommand = {
  command: string;
  args: Array<string>;
  options: CodexOAuthCommandOptions;
};

type RecordedRequest = {
  url: string;
  init: RequestInit;
};

function createTestConfig(): CodexOAuthRuntimeConfig {
  return {
    codexExecutablePath: "codex",
    authFilePath: "/tmp/codex-auth.json",
    backendBaseUrl: "https://chatgpt.com/backend-api/codex",
    backendModel: "gpt-test",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  };
}

function createAuthFile(): string {
  return JSON.stringify({
    auth_mode: "chatgpt",
    tokens: {
      access_token: "access-token",
      refresh_token: "refresh-token",
      account_id: "account-123",
    },
  });
}

function createSseResponse(chunks: Array<string>, status: number = 200): Response {
  return new Response(chunks.join(""), {
    status,
    headers: { "content-type": "text/event-stream" },
  });
}

test("buildCodexOAuthRuntimeConfig uses direct Codex backend defaults", (): void => {
  const config: CodexOAuthRuntimeConfig = buildCodexOAuthRuntimeConfig({
    HOME: "/Users/example",
  });

  assert.deepEqual(config, {
    codexExecutablePath: "codex",
    authFilePath: "/Users/example/.config/codex/auth.json",
    backendBaseUrl: "https://chatgpt.com/backend-api/codex",
    backendModel: "gpt-5.5",
    sessionUser: undefined,
    requestTimeoutMs: 120_000,
  });
});

test("buildCodexOAuthRuntimeConfig reads explicit Codex backend settings", (): void => {
  const config: CodexOAuthRuntimeConfig = buildCodexOAuthRuntimeConfig({
    CODEX_BIN: "/usr/local/bin/codex",
    CODEX_AUTH_FILE: "/workspace/auth.json",
    CODEX_BACKEND_BASE_URL: "https://example.test/backend-api/codex/responses",
    CODEX_BACKEND_MODEL: "gpt-custom",
    CODEX_SESSION_USER: "chapter-run",
    CODEX_REQUEST_TIMEOUT_MS: "3000",
  });

  assert.deepEqual(config, {
    codexExecutablePath: "/usr/local/bin/codex",
    authFilePath: "/workspace/auth.json",
    backendBaseUrl: "https://example.test/backend-api/codex/responses",
    backendModel: "gpt-custom",
    sessionUser: "chapter-run",
    requestTimeoutMs: 3_000,
  });
});

test("buildCodexOAuthRuntimeConfig keeps CODEX_MODEL as backend model fallback", (): void => {
  const config: CodexOAuthRuntimeConfig = buildCodexOAuthRuntimeConfig({
    HOME: "/Users/example",
    CODEX_MODEL: "gpt-legacy",
  });

  assert.equal(config.backendModel, "gpt-legacy");
});

test("resolveCodexOAuthRuntimeConfig returns injected runtime config", (): void => {
  const injectedConfig: CodexOAuthRuntimeConfig = createTestConfig();
  const resolvedConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig({
    runtimeConfig: injectedConfig,
    env: {
      HOME: "/Users/ignored",
      CODEX_BACKEND_MODEL: "gpt-ignored",
    },
  });

  assert.equal(resolvedConfig, injectedConfig);
});

test("resolveCodexOAuthRuntimeConfig reads env without caching", (): void => {
  const firstConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig({
    env: {
      HOME: "/Users/example",
      CODEX_BACKEND_MODEL: "gpt-first",
    },
  });
  const secondConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig({
    env: {
      HOME: "/Users/example",
      CODEX_BACKEND_MODEL: "gpt-second",
    },
  });

  assert.equal(firstConfig.backendModel, "gpt-first");
  assert.equal(secondConfig.backendModel, "gpt-second");
  assert.notEqual(firstConfig, secondConfig);
});

test("resolveCodexOAuthRuntime returns injected runner first", (): void => {
  const injectedConfig: CodexOAuthRuntimeConfig = createTestConfig();
  const injectedRunner: AgentRunner = {
    run: async (): Promise<{ finalOutput: string }> => ({
      finalOutput: "injected",
    }),
  };

  const runtime = resolveCodexOAuthRuntime({
    runtimeConfig: injectedConfig,
    runner: injectedRunner,
  });

  assert.equal(runtime.runtimeConfig, injectedConfig);
  assert.equal(runtime.runner, injectedRunner);
});

test("resolveCodexOAuthRuntime creates runner from resolved config", (): void => {
  const runtime = resolveCodexOAuthRuntime({
    env: {
      HOME: "/Users/example",
      CODEX_BACKEND_MODEL: "gpt-runtime",
    },
  });

  assert.equal(runtime.runtimeConfig.backendModel, "gpt-runtime");
  assert.ok(runtime.runner instanceof CodexOAuthAgentRunner);
});

test("parseCodexOAuthCredentials reads Codex auth tokens", (): void => {
  const credentials = parseCodexOAuthCredentials(createAuthFile());

  assert.deepEqual(credentials, {
    accessToken: "access-token",
    refreshToken: "refresh-token",
    accountId: "account-123",
  });
});

test("parseCodexOAuthCredentials rejects incomplete Codex auth files", (): void => {
  assert.throws(
    (): ReturnType<typeof parseCodexOAuthCredentials> =>
      parseCodexOAuthCredentials(JSON.stringify({ tokens: {} })),
    /Codex ChatGPT OAuth credentials are missing/,
  );
});

test("executeCodexCommand closes child stdin so CLI processes can finish", async (): Promise<void> => {
  const result: CodexOAuthCommandResult = await executeCodexCommand(
    execPath,
    [
      "-e",
      "process.stdin.resume(); process.stdin.on('end', () => console.log('stdin closed'));",
    ],
    {
      cwd: process.cwd(),
      timeoutMs: 1_000,
    },
  );

  assert.equal(result.stdout.trim(), "stdin closed");
});

test("CodexOAuthAgentRunner refreshes login status before direct backend request", async (): Promise<void> => {
  const recordedCommands: Array<RecordedCommand> = [];
  const recordedRequests: Array<RecordedRequest> = [];
  const commandExecutor: CodexOAuthCommandExecutor = async (
    command: string,
    args: Array<string>,
    options: CodexOAuthCommandOptions,
  ): Promise<CodexOAuthCommandResult> => {
    recordedCommands.push({ command, args, options });
    return { stdout: "Logged in using ChatGPT", stderr: "" };
  };
  const runner = new CodexOAuthAgentRunner(createTestConfig(), {
    commandExecutor,
    readAuthFile: async (): Promise<string> => createAuthFile(),
    fetchResponse: async (url: string, init: RequestInit): Promise<Response> => {
      recordedRequests.push({ url, init });
      return createSseResponse([
        'data: {"type":"response.output_text.delta","delta":"hello"}\n\n',
        'data: {"type":"response.completed","response":{"status":"completed"}}\n\n',
      ]);
    },
  });

  const output: string = await runner.runPrompt("Say hello.");

  assert.equal(output, "hello");
  assert.deepEqual(recordedCommands.map((command): Array<string> => command.args), [
    ["login", "status"],
  ]);
  assert.equal(recordedRequests.length, 1);
});

test("CodexOAuthAgentRunner sends Codex backend headers and Responses body", async (): Promise<void> => {
  let recordedRequest: RecordedRequest | undefined;
  const config: CodexOAuthRuntimeConfig = {
    ...createTestConfig(),
    backendBaseUrl: "https://example.test/backend-api/codex",
    sessionUser: "stable-session",
  };
  const runner = new CodexOAuthAgentRunner(config, {
    commandExecutor: async (): Promise<CodexOAuthCommandResult> => ({
      stdout: "Logged in using ChatGPT",
      stderr: "",
    }),
    readAuthFile: async (): Promise<string> => createAuthFile(),
    fetchResponse: async (url: string, init: RequestInit): Promise<Response> => {
      recordedRequest = { url, init };
      return createSseResponse([
        'data: {"type":"response.output_text.delta","delta":"final"}\n\n',
        'data: {"type":"response.completed","response":{"status":"completed"}}\n\n',
      ]);
    },
  });

  const output: string = await runner.runPrompt("Return final.");

  assert.equal(output, "final");
  assert.equal(
    recordedRequest?.url,
    "https://example.test/backend-api/codex/responses",
  );
  const headers = new Headers(recordedRequest?.init.headers);
  assert.equal(headers.get("authorization"), "Bearer access-token");
  assert.equal(headers.get("chatgpt-account-id"), "account-123");
  assert.equal(headers.get("originator"), "pi");
  assert.equal(headers.get("openai-beta"), "responses=experimental");
  assert.equal(headers.get("accept"), "text/event-stream");
  assert.equal(headers.get("content-type"), "application/json");
  assert.equal(headers.get("session_id"), "stable-session");
  assert.equal(headers.get("x-client-request-id"), "stable-session");

  const body = JSON.parse(String(recordedRequest?.init.body));
  assert.deepEqual(body, {
    model: "gpt-test",
    store: false,
    stream: true,
    instructions:
      "Follow the serialized agent task exactly. Return only the final answer.",
    input: [
      {
        role: "user",
        content: [{ type: "input_text", text: "Return final." }],
      },
    ],
    text: { verbosity: "low" },
    include: ["reasoning.encrypted_content"],
    prompt_cache_key: "stable-session",
  });
});

test("CodexOAuthAgentRunner builds finalOutput from an Agent boundary", async (): Promise<void> => {
  let requestBody = "";
  const runner = new CodexOAuthAgentRunner(createTestConfig(), {
    commandExecutor: async (): Promise<CodexOAuthCommandResult> => ({
      stdout: "Logged in using ChatGPT",
      stderr: "",
    }),
    readAuthFile: async (): Promise<string> => createAuthFile(),
    fetchResponse: async (_url: string, init: RequestInit): Promise<Response> => {
      requestBody = String(init.body);
      return createSseResponse([
        'data: {"type":"response.output_text.delta","delta":"agent response"}\n\n',
        'data: {"type":"response.completed","response":{"status":"completed"}}\n\n',
      ]);
    },
  });
  const agent = new Agent({
    name: "ContractAgent",
    instructions: "Return strict JSON.",
    model: "gpt-test",
  });

  const result = await runner.run(agent, "Create the contract.", {
    maxTurns: 2,
  });

  assert.equal(result.finalOutput, "agent response");
  const body = JSON.parse(requestBody);
  assert.equal(body.instructions, "Return strict JSON.");
  const serializedPrompt: string = body.input[0].content[0].text;
  assert.match(serializedPrompt, /Agent name: ContractAgent/);
  assert.match(serializedPrompt, /Return strict JSON\./);
  assert.match(serializedPrompt, /Create the contract\./);
  assert.match(serializedPrompt, /at most 2 turns/);
});

test("CodexOAuthAgentRunner maps Codex backend usage limit errors", async (): Promise<void> => {
  const runner = new CodexOAuthAgentRunner(createTestConfig(), {
    commandExecutor: async (): Promise<CodexOAuthCommandResult> => ({
      stdout: "Logged in using ChatGPT",
      stderr: "",
    }),
    readAuthFile: async (): Promise<string> => createAuthFile(),
    fetchResponse: async (): Promise<Response> =>
      new Response(
        JSON.stringify({
          error: {
            code: "usage_limit_reached",
            message: "usage limit",
            plan_type: "plus",
          },
        }),
        { status: 429 },
      ),
  });

  await assert.rejects(
    () => runner.runPrompt("Say hello."),
    /You have hit your ChatGPT usage limit \(plus plan\)\./,
  );
});

test("CodexOAuthAgentRunner maps unauthorized backend errors", async (): Promise<void> => {
  const runner = new CodexOAuthAgentRunner(createTestConfig(), {
    commandExecutor: async (): Promise<CodexOAuthCommandResult> => ({
      stdout: "Logged in using ChatGPT",
      stderr: "",
    }),
    readAuthFile: async (): Promise<string> => createAuthFile(),
    fetchResponse: async (): Promise<Response> =>
      new Response(JSON.stringify({ error: { message: "unauthorized" } }), {
        status: 401,
      }),
  });

  await assert.rejects(
    () => runner.runPrompt("Say hello."),
    /Codex backend rejected the OAuth token/,
  );
});

test("buildCodexAgentPrompt rejects dynamic instructions", (): void => {
  const agent = new Agent({
    name: "DynamicAgent",
    instructions: (): string => "Dynamic",
    model: "gpt-test",
  });

  assert.throws(
    (): string => buildCodexAgentPrompt(agent, "input"),
    /DynamicAgent uses dynamic instructions/,
  );
});
