import {
  Agent,
  type MCPServer,
  MCPServerStdio,
} from "@openai/agents";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol의 실제 local greeting stdio server를 OpenAI Agents SDK의
 * `MCPServerStdio`와 `Agent.mcpServers`로 연결하는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 agent는 MCP server를 tool source로 사용할 수 있지만, stdio server process의
 * 실행과 정리는 호출자가 관리해야 합니다. `MCPServerStdio`는 command를 통해 server process를 띄우고,
 * agent는 `mcpServers`에 연결된 server의 tool을 agent loop 안에서 호출합니다.
 *
 * 이해 확인 문제:
 * 문제: `hello`라는 사용자 입력을 agent에게 넘기면 server 파일의 함수를 직접 import해서 실행할까요?
 * 풀이: stdio MCP 연결에서는 `MCPServerStdio`가 server command를 실행하고 protocol로 tool을 호출합니다.
 * 정답: 아닙니다. 별도 process와 MCP protocol로 통신합니다.
 * 왜 이 문제가 필요한가: OpenAI function tool과 MCP stdio server의 실행 경계를 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * `MCPServerStdio`의 핵심 설정은 `command`, `args`, `name`, `cacheToolsList`입니다. 이 예제는
 * `node --experimental-strip-types ./10-model-context-protocol/greeting-mcp-stdio-server.ts`를
 * local server command로 삼아, TypeScript 학습 파일을 별도 build 없이 실행합니다.
 *
 * 이해 확인 문제:
 * 문제: greeting server path를 `args`에 넣는 이유는 무엇인가요?
 * 풀이: `node` command가 어떤 MCP server 파일을 process로 실행할지 알아야 하기 때문입니다.
 * 정답: local stdio MCP server entrypoint를 지정하기 위해서입니다.
 * 왜 이 문제가 필요한가: stdio MCP 연결의 실제 실행 단위가 command와 args라는 점을 확인하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `GreetingStdioMcpServerConfig`, `buildGreetingStdioMcpServerConfig()`,
 * `createGreetingStdioMcpServerClient()`, `runOpenAiMcpStdioGreeting()`입니다. 실행 함수는 server를
 * connect한 뒤 `StdioGreetingAgent`를 실행하고, finally에서 close합니다. 기본 request는 `hello`입니다.
 *
 * 이해 확인 문제:
 * 문제: 테스트에서 fake server를 주입해도 무엇을 검증할 수 있나요?
 * 풀이: 실제 process 없이도 agent에 같은 server 객체가 들어가고 connect-run-close 순서가 지켜지는지
 * 검증할 수 있습니다.
 * 정답: OpenAI Agents SDK wiring과 lifecycle 순서입니다.
 * 왜 이 문제가 필요한가: 외부 process와 모델 호출을 분리해 안정적인 단위 테스트를 만들기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제는 "hello를 받으면 hi를 반환하는 실제 MCP server"와 "그 server를 OpenAI agent가 소비하는
 * client wrapper"를 분리합니다. server 구현은 `greeting-mcp-stdio-server.ts`에 있고, 이 파일은
 * server command 구성, lifecycle, agent 연결, runner 실행을 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: `finalResponse`가 `hi`가 되려면 agent instructions에서 무엇을 강조해야 하나요?
 * 풀이: agent가 MCP tool 결과를 그대로 최종 답변으로 내야 불필요한 설명이나 문장부호가 붙지 않습니다.
 * 정답: tool 결과 텍스트만 반환하라고 지시해야 합니다.
 * 왜 이 문제가 필요한가: agent loop가 tool result를 최종 사용자 답변으로 바꾸는 단계를 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: stdio MCP server lifecycle은 호출자가 관리합니다.
 * - 2단계에서 알아야 할 핵심: `MCPServerStdio`는 command와 args로 local MCP server를 실행합니다.
 * - 원문이 말하는 핵심: 실제 MCP server capability를 agent가 표준 tool처럼 사용할 수 있습니다.
 * - 문제를 통해 확인해야 할 핵심: `hello` request는 greeting MCP tool을 거쳐 `hi` 응답으로 이어집니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./10-model-context-protocol/openai-mcp-stdio-greeting.ts
 */

const DEFAULT_GREETING_REQUEST: string = "hello";

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** 테스트에서 실제 MCP process 없이 lifecycle을 검증하기 위한 최소 server seam입니다. */
export type ManagedGreetingStdioMcpServer = Pick<
  MCPServer,
  "name" | "connect" | "close"
>;

/** greeting stdio MCP server를 실행하기 위한 command 계약입니다. */
export type GreetingStdioMcpServerConfig = {
  name: string;
  command: string;
  args: Array<string>;
  serverPath: string;
  cacheToolsList: boolean;
};

/** `MCPServerStdio` 생성자가 실제로 받는 option 타입을 공개 클래스에서 추론합니다. */
export type GreetingStdioMcpServerConstructorOptions = ConstructorParameters<
  typeof MCPServerStdio
>[0];

/** stdio greeting agent 실행 후 학습자가 확인할 결과입니다. */
export type StdioGreetingResult = {
  request: string;
  serverName: string;
  serverPath: string;
  command: string;
  args: Array<string>;
  finalResponse: string;
  modelName: string;
};

/** stdio greeting 예제에서 server, runner, request를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type StdioGreetingOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  server?: ManagedGreetingStdioMcpServer;
  runner?: AgentRunner;
  request?: string;
  serverPath?: string;
};

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 CLI에 보여줄 수 있게 텍스트로 바꿉니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 예제가 실행되지 않게 합니다. */
export function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_TEST_CONTEXT !== undefined) {
    return false;
  }

  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }

  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

/** CLI 실행 중 생긴 오류를 학습자가 읽기 쉬운 한 줄 메시지로 보여줍니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/** greeting stdio MCP server entrypoint의 기본 절대 경로를 만듭니다. */
export function buildDefaultGreetingStdioMcpServerPath(
  cwd: string = process.cwd(),
): string {
  return resolve(
    cwd,
    "10-model-context-protocol",
    "greeting-mcp-stdio-server.ts",
  );
}

/** 실제 greeting MCP server process를 실행하기 위한 stdio 설정 값 객체입니다. */
export function buildGreetingStdioMcpServerConfig(options: {
  serverPath?: string;
  name?: string;
} = {}): GreetingStdioMcpServerConfig {
  const serverPath: string =
    options.serverPath ?? buildDefaultGreetingStdioMcpServerPath();
  const config: GreetingStdioMcpServerConfig = {
    name: options.name ?? "chapter-10-stdio-greeting",
    command: "node",
    args: ["--experimental-strip-types", serverPath],
    serverPath,
    cacheToolsList: true,
  };
  return config;
}

/** OpenAI Agents SDK가 실제 stdio greeting MCP server를 소비하기 위한 client wrapper를 만듭니다. */
export function createGreetingStdioMcpServerClient(
  config: GreetingStdioMcpServerConfig,
): MCPServerStdio {
  const serverOptions: GreetingStdioMcpServerConstructorOptions = {
    name: config.name,
    command: config.command,
    args: config.args,
    cacheToolsList: config.cacheToolsList,
  };
  return new MCPServerStdio(serverOptions);
}

/** greeting MCP server를 연결한 agent를 실행하고 lifecycle을 정리합니다. */
export async function runOpenAiMcpStdioGreeting(
  options: StdioGreetingOptions = {},
): Promise<StdioGreetingResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const serverConfig: GreetingStdioMcpServerConfig =
    buildGreetingStdioMcpServerConfig({
      serverPath: options.serverPath,
    });
  const server: ManagedGreetingStdioMcpServer =
    options.server ?? createGreetingStdioMcpServerClient(serverConfig);
  const runner: AgentRunner =
    resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const request: string = options.request ?? DEFAULT_GREETING_REQUEST;

  await server.connect();

  let finalResponse: string = "";
  try {
    const agent: Agent = new Agent({
      name: "StdioGreetingAgent",
      instructions:
        "Use the connected stdio MCP greeting server to answer the user's message. Call reply_to_hello with the user's exact message. Return only the tool result text, without punctuation or explanation.",
      model: runtimeConfig.backendModel,
      mcpServers: [server as MCPServer],
    });
    const result: AgentRunResult = await runner.run(agent, request, {
      maxTurns: 6,
    });
    finalResponse = toTextOutput(result.finalOutput);
  } finally {
    await server.close();
  }

  const result: StdioGreetingResult = {
    request,
    serverName: server.name,
    serverPath: serverConfig.serverPath,
    command: serverConfig.command,
    args: serverConfig.args,
    finalResponse,
    modelName: runtimeConfig.backendModel,
  };
  return result;
}

if (isDirectModule(import.meta.url)) {
  runOpenAiMcpStdioGreeting()
    .then((result: StdioGreetingResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}
