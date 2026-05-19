import type { Agent } from "@openai/agents";
import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

const DEFAULT_CODEX_BACKEND_BASE_URL: string =
  "https://chatgpt.com/backend-api/codex";
const DEFAULT_CODEX_BACKEND_MODEL: string = "gpt-5.5";
const DEFAULT_CODEX_REQUEST_TIMEOUT_MS: number = 120_000;
const CODEX_RESPONSES_BETA_HEADER: string = "responses=experimental";
const CODEX_REASONING_INCLUDE: Array<string> = ["reasoning.encrypted_content"];
const DEFAULT_CODEX_INSTRUCTIONS: string =
  "Follow the serialized agent task exactly. Return only the final answer.";

export type CodexOAuthRuntimeConfig = {
  codexExecutablePath: string;
  authFilePath: string;
  backendBaseUrl: string;
  backendModel: string;
  sessionUser?: string;
  requestTimeoutMs: number;
};

export type AgentRunResult = {
  finalOutput: unknown;
};

export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

export type CodexOAuthRuntimeConfigResolverOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  env?: NodeJS.ProcessEnv;
};

export type CodexOAuthRuntimeResolverOptions =
  CodexOAuthRuntimeConfigResolverOptions & {
    runner?: AgentRunner;
  };

export type CodexOAuthRuntime = {
  runtimeConfig: CodexOAuthRuntimeConfig;
  runner: AgentRunner;
};

export type CodexOAuthCredentials = {
  accessToken: string;
  refreshToken: string;
  accountId: string;
};

export type CodexOAuthCommandOptions = {
  cwd: string;
  timeoutMs: number;
};

export type CodexOAuthCommandResult = {
  stdout: string;
  stderr: string;
};

export type CodexOAuthCommandExecutor = (
  command: string,
  args: Array<string>,
  options: CodexOAuthCommandOptions,
) => Promise<CodexOAuthCommandResult>;

export type CodexOAuthAgentRunnerDependencies = {
  commandExecutor?: CodexOAuthCommandExecutor;
  readAuthFile?: (path: string) => Promise<string>;
  fetchResponse?: (url: string, init: RequestInit) => Promise<Response>;
};

type CodexResponsesRequestBody = {
  model: string;
  store: false;
  stream: true;
  instructions: string;
  input: Array<CodexResponsesInputMessage>;
  text: { verbosity: "low" };
  include: Array<string>;
  prompt_cache_key?: string;
};

type CodexResponsesInputMessage = {
  role: "user";
  content: Array<CodexResponsesInputText>;
};

type CodexResponsesInputText = {
  type: "input_text";
  text: string;
};

type CodexBackendError = {
  error?: {
    code?: string;
    type?: string;
    message?: string;
    plan_type?: string;
    resets_at?: number;
  };
};

/**
 * 환경 변수를 Codex OAuth 런타임 설정으로 해석하는 shared 저수준 함수입니다.
 *
 * Codex backend URL, 모델 fallback, OAuth auth file, timeout 규칙을 한곳에 보존합니다.
 * 챕터 예제는 주입 설정을 먼저 존중하는 `resolveCodexOAuthRuntimeConfig()`를 사용합니다.
 */
export function buildCodexOAuthRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
): CodexOAuthRuntimeConfig {
  return {
    codexExecutablePath: env.CODEX_BIN?.trim() || "codex",
    authFilePath: resolveAuthFilePath(env.CODEX_AUTH_FILE, env.HOME),
    backendBaseUrl:
      env.CODEX_BACKEND_BASE_URL?.trim() || DEFAULT_CODEX_BACKEND_BASE_URL,
    backendModel:
      env.CODEX_BACKEND_MODEL?.trim() ||
      env.CODEX_MODEL?.trim() ||
      DEFAULT_CODEX_BACKEND_MODEL,
    sessionUser: env.CODEX_SESSION_USER?.trim() || undefined,
    requestTimeoutMs: parseRequestTimeout(env.CODEX_REQUEST_TIMEOUT_MS),
  };
}

/**
 * 1~20장 Codex OAuth 예제가 사용하는 런타임 설정 중앙 진입점입니다.
 *
 * 테스트나 상위 workflow가 `runtimeConfig`를 넘기면 그대로 사용하고, 없을 때만 env를 읽어
 * 기본 설정을 조립합니다. 캐싱하지 않으므로 호출 시점의 환경 변수 변경이 그대로 반영됩니다.
 */
export function resolveCodexOAuthRuntimeConfig(
  options: CodexOAuthRuntimeConfigResolverOptions = {},
): CodexOAuthRuntimeConfig {
  return options.runtimeConfig ?? buildCodexOAuthRuntimeConfig(options.env);
}

/**
 * 모델 실행에 필요한 Codex OAuth 설정과 runner를 함께 해결합니다.
 *
 * `runner` 주입을 우선해 테스트가 실제 모델 호출 없이 동작하게 하고, runner가 없을 때만
 * resolved config로 Codex OAuth runner를 만듭니다.
 */
export function resolveCodexOAuthRuntime(
  options: CodexOAuthRuntimeResolverOptions = {},
): CodexOAuthRuntime {
  const runtimeConfig: CodexOAuthRuntimeConfig =
    resolveCodexOAuthRuntimeConfig(options);
  return {
    runtimeConfig,
    runner: options.runner ?? createCodexOAuthRunner(runtimeConfig),
  };
}

/**
 * 해석이 끝난 런타임 설정으로 실제 Codex OAuth runner를 생성합니다.
 *
 * 챕터 workflow에서는 보통 `resolveCodexOAuthRuntime()`을 통해 이 factory를 간접 사용합니다.
 */
export function createCodexOAuthRunner(
  config: CodexOAuthRuntimeConfig,
): CodexOAuthAgentRunner {
  return new CodexOAuthAgentRunner(config);
}

export async function executeCodexCommand(
  command: string,
  args: Array<string>,
  options: CodexOAuthCommandOptions,
): Promise<CodexOAuthCommandResult> {
  return new Promise<CodexOAuthCommandResult>(
    (
      resolveCommand: (value: CodexOAuthCommandResult) => void,
      rejectCommand: (reason?: unknown) => void,
    ): void => {
      const childProcess = execFile(
        command,
        args,
        {
          cwd: options.cwd,
          encoding: "utf8",
          maxBuffer: 10 * 1024 * 1024,
          timeout: options.timeoutMs,
        },
        (
          error: Error | null,
          stdout: string | Buffer,
          stderr: string | Buffer,
        ): void => {
          if (error) {
            rejectCommand(error);
            return;
          }

          resolveCommand({
            stdout: String(stdout),
            stderr: String(stderr),
          });
        },
      );
      childProcess.stdin?.end();
    },
  );
}

export function parseCodexOAuthCredentials(
  rawAuthFile: string,
): CodexOAuthCredentials {
  const parsed: unknown = JSON.parse(rawAuthFile);
  if (!parsed || typeof parsed !== "object" || !("tokens" in parsed)) {
    throw new Error(
      "Codex ChatGPT OAuth credentials are missing. Run `codex login` before running these examples.",
    );
  }

  const tokens: unknown = (parsed as { tokens?: unknown }).tokens;
  if (!tokens || typeof tokens !== "object") {
    throw new Error(
      "Codex ChatGPT OAuth credentials are missing. Run `codex login` before running these examples.",
    );
  }

  const accessToken: unknown = (tokens as { access_token?: unknown })
    .access_token;
  const refreshToken: unknown = (tokens as { refresh_token?: unknown })
    .refresh_token;
  const accountId: unknown = (tokens as { account_id?: unknown }).account_id;

  if (
    typeof accessToken !== "string" ||
    !accessToken.trim() ||
    typeof refreshToken !== "string" ||
    !refreshToken.trim() ||
    typeof accountId !== "string" ||
    !accountId.trim()
  ) {
    throw new Error(
      "Codex ChatGPT OAuth credentials are missing. Run `codex login` before running these examples.",
    );
  }

  return {
    accessToken,
    refreshToken,
    accountId,
  };
}

export class CodexOAuthAgentRunner implements AgentRunner {
  private readonly config: CodexOAuthRuntimeConfig;

  private readonly commandExecutor: CodexOAuthCommandExecutor;

  private readonly readAuthFile: (path: string) => Promise<string>;

  private readonly fetchResponse: (
    url: string,
    init: RequestInit,
  ) => Promise<Response>;

  public constructor(
    config: CodexOAuthRuntimeConfig,
    dependencies: CodexOAuthAgentRunnerDependencies = {},
  ) {
    this.config = config;
    this.commandExecutor = dependencies.commandExecutor ?? executeCodexCommand;
    this.readAuthFile =
      dependencies.readAuthFile ??
      (async (path: string): Promise<string> => readFile(path, "utf8"));
    this.fetchResponse =
      dependencies.fetchResponse ??
      (async (url: string, init: RequestInit): Promise<Response> =>
        fetch(url, init));
  }

  public async run(
    agent: Agent,
    input: string,
    options: { maxTurns?: number } = {},
  ): Promise<AgentRunResult> {
    const prompt: string = buildCodexAgentPrompt(agent, input, options);
    const finalOutput: string = await this.runPrompt(prompt, {
      instructions: readStaticInstructions(agent),
      modelName: this.readAgentModel(agent),
    });
    return { finalOutput };
  }

  public async runPrompt(
    prompt: string,
    options: { instructions?: string; modelName?: string } = {},
  ): Promise<string> {
    await this.refreshCodexLogin();

    const credentials: CodexOAuthCredentials = parseCodexOAuthCredentials(
      await this.readAuthFile(this.config.authFilePath),
    );
    const response: Response = await this.sendCodexBackendRequest(
      prompt,
      options.instructions ?? DEFAULT_CODEX_INSTRUCTIONS,
      options.modelName ?? this.config.backendModel,
      credentials,
    );
    await assertSuccessfulCodexResponse(response);

    return normalizeCodexOutput(await collectCodexOutputText(response));
  }

  private async refreshCodexLogin(): Promise<void> {
    try {
      const { codexExecutablePath: executablePath } = this.config;
      const result: CodexOAuthCommandResult = await this.commandExecutor(
        executablePath,
        ["login", "status"],
        {
          cwd: process.cwd(),
          timeoutMs: this.config.requestTimeoutMs,
        },
      );
      const loginStatus: string = `${result.stdout}\n${result.stderr}`;
      if (!/ChatGPT/i.test(loginStatus)) {
        throw new Error("Codex login status is not ChatGPT OAuth.");
      }
    } catch (error) {
      throw new Error(
        "Codex ChatGPT OAuth login is required. Run `codex login` before running these examples.",
        { cause: error },
      );
    }
  }

  private async sendCodexBackendRequest(
    prompt: string,
    instructions: string,
    modelName: string,
    credentials: CodexOAuthCredentials,
  ): Promise<Response> {
    const abortController: AbortController = new AbortController();
    const timeout: NodeJS.Timeout = setTimeout(
      (): void => abortController.abort(),
      this.config.requestTimeoutMs,
    );

    try {
      return await this.fetchResponse(
        resolveCodexResponsesUrl(this.config.backendBaseUrl),
        {
          method: "POST",
          headers: buildCodexHeaders(credentials, this.config.sessionUser),
          body: JSON.stringify(
            buildCodexResponsesRequestBody(
              prompt,
              instructions,
              modelName,
              this.config.sessionUser,
            ),
          ),
          signal: abortController.signal,
        },
      );
    } catch (error) {
      if (abortController.signal.aborted) {
        throw new Error("Codex backend request timed out.", { cause: error });
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private readAgentModel(agent: Agent): string {
    const model: unknown = agent.model;
    return typeof model === "string" && model.trim()
      ? model
      : this.config.backendModel;
  }
}

export function buildCodexAgentPrompt(
  agent: Agent,
  input: string,
  options: { maxTurns?: number } = {},
): string {
  const instructions: string = readStaticInstructions(agent);
  const maxTurnsLine: string =
    options.maxTurns === undefined
      ? "No max turn limit was supplied by the workflow."
      : `The workflow requested at most ${options.maxTurns} turns.`;
  const toolNames: string =
    agent.tools.length === 0
      ? "No SDK tools were attached."
      : agent.tools.map((tool): string => tool.name).join(", ");

  return [
    `Agent name: ${agent.name}`,
    "Agent instructions:",
    instructions,
    "Available SDK tool names:",
    toolNames,
    "Workflow execution note:",
    maxTurnsLine,
    "User input:",
    input,
    "Return only the final answer that the workflow should receive as finalOutput.",
  ].join("\n\n");
}

function resolveAuthFilePath(
  configuredPath: string | undefined,
  configuredHome: string | undefined,
): string {
  const authFilePath: string | undefined = configuredPath?.trim();
  if (!authFilePath) {
    return join(configuredHome?.trim() || homedir(), ".config", "codex", "auth.json");
  }
  if (authFilePath === "~") {
    return configuredHome?.trim() || homedir();
  }
  if (authFilePath.startsWith("~/")) {
    return join(configuredHome?.trim() || homedir(), authFilePath.slice(2));
  }
  return authFilePath;
}

function parseRequestTimeout(value: string | undefined): number {
  const parsed: number = Number(value?.trim());
  if (Number.isFinite(parsed) && parsed > 0) {
    return parsed;
  }
  return DEFAULT_CODEX_REQUEST_TIMEOUT_MS;
}

function resolveCodexResponsesUrl(baseUrl: string): string {
  const normalized: string = baseUrl.trim().replace(/\/+$/, "");
  if (normalized.endsWith("/codex/responses")) {
    return normalized;
  }
  if (normalized.endsWith("/codex")) {
    return `${normalized}/responses`;
  }
  return `${normalized}/codex/responses`;
}

function buildCodexHeaders(
  credentials: CodexOAuthCredentials,
  sessionUser: string | undefined,
): Headers {
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${credentials.accessToken}`);
  headers.set("chatgpt-account-id", credentials.accountId);
  headers.set("originator", "pi");
  headers.set("User-Agent", "adp-codex-oauth-runner");
  headers.set("OpenAI-Beta", CODEX_RESPONSES_BETA_HEADER);
  headers.set("accept", "text/event-stream");
  headers.set("content-type", "application/json");

  if (sessionUser) {
    headers.set("session_id", sessionUser);
    headers.set("x-client-request-id", sessionUser);
  }

  return headers;
}

function buildCodexResponsesRequestBody(
  prompt: string,
  instructions: string,
  modelName: string,
  sessionUser: string | undefined,
): CodexResponsesRequestBody {
  const body: CodexResponsesRequestBody = {
    model: modelName,
    store: false,
    stream: true,
    instructions,
    input: [
      {
        role: "user",
        content: [{ type: "input_text", text: prompt }],
      },
    ],
    text: { verbosity: "low" },
    include: CODEX_REASONING_INCLUDE,
  };

  if (sessionUser) {
    body.prompt_cache_key = sessionUser;
  }

  return body;
}

async function assertSuccessfulCodexResponse(
  response: Response,
): Promise<void> {
  if (response.ok) {
    return;
  }

  const message: string = await readCodexErrorMessage(response);
  if (response.status === 401 || response.status === 403) {
    throw new Error(
      `Codex backend rejected the OAuth token. Run \`codex login\` again. ${message}`,
    );
  }

  throw new Error(message);
}

async function readCodexErrorMessage(response: Response): Promise<string> {
  const rawError: string = await response.text();
  if (!rawError.trim()) {
    return (
      response.statusText ||
      `Codex backend request failed with ${response.status}.`
    );
  }

  try {
    const parsed: CodexBackendError = JSON.parse(rawError);
    const error = parsed.error;
    if (!error) {
      return rawError;
    }

    const code: string = error.code || error.type || "";
    if (
      /usage_limit_reached|usage_not_included|rate_limit_exceeded/i.test(code)
    ) {
      const plan: string = error.plan_type
        ? ` (${error.plan_type.toLowerCase()} plan)`
        : "";
      const retryHint: string =
        error.resets_at === undefined
          ? ""
          : ` Try again in ~${Math.max(
              0,
              Math.round((error.resets_at * 1000 - Date.now()) / 60_000),
            )} min.`;
      return `You have hit your ChatGPT usage limit${plan}.${retryHint}`.trim();
    }

    return error.message || rawError;
  } catch {
    return rawError;
  }
}

async function collectCodexOutputText(response: Response): Promise<string> {
  const eventStream: string = await response.text();
  let outputText = "";

  for (const rawEvent of eventStream.split(/\n\n+/)) {
    const eventData: string = rawEvent
      .split(/\n/)
      .filter((line: string): boolean => line.startsWith("data:"))
      .map((line: string): string => line.slice(5).trim())
      .join("\n")
      .trim();

    if (!eventData || eventData === "[DONE]") {
      continue;
    }

    const event: unknown = JSON.parse(eventData);
    if (!event || typeof event !== "object") {
      continue;
    }

    const eventType: unknown = (event as { type?: unknown }).type;
    if (eventType === "response.output_text.delta") {
      const delta: unknown = (event as { delta?: unknown }).delta;
      outputText += typeof delta === "string" ? delta : "";
      continue;
    }

    if (eventType === "response.output_text.done" && !outputText) {
      const text: unknown = (event as { text?: unknown }).text;
      outputText = typeof text === "string" ? text : outputText;
      continue;
    }

    if (eventType === "response.failed" || eventType === "error") {
      throw new Error(readCodexStreamError(event));
    }
  }

  return outputText;
}

function readCodexStreamError(event: object): string {
  const response: unknown = (event as { response?: unknown }).response;
  if (response && typeof response === "object") {
    const error: unknown = (response as { error?: unknown }).error;
    if (error && typeof error === "object") {
      const message: unknown = (error as { message?: unknown }).message;
      if (typeof message === "string" && message.trim()) {
        return message;
      }
    }
  }

  const message: unknown = (event as { message?: unknown }).message;
  return typeof message === "string" && message.trim()
    ? message
    : "Codex backend stream failed.";
}

function normalizeCodexOutput(output: string): string {
  return output.trim();
}

function readStaticInstructions(agent: Agent): string {
  if (typeof agent.instructions !== "string") {
    throw new Error(
      `${agent.name} uses dynamic instructions that cannot be serialized for codex backend execution.`,
    );
  }

  return agent.instructions;
}
