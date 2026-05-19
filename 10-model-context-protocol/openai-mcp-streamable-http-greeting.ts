import {
  Agent,
  type MCPServer,
  MCPServerStreamableHttp,
} from "@openai/agents";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol의 HTTP MCP server 연결을 OpenAI Agents SDK의
 * `MCPServerStreamableHttp`와 TypeScript MCP SDK의 `McpServer`로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 local stdio MCP server와 remote HTTP MCP server는 모두 `Agent.mcpServers`로
 * agent에게 연결됩니다. 차이는 transport입니다. stdio는 local process와 표준 입출력으로 통신하고,
 * Streamable HTTP는 URL 뒤에 있는 MCP server와 HTTP 기반으로 통신합니다. `Runner.run()` 관점에서는
 * 둘 다 "agent가 사용할 MCP tools를 제공하는 server"입니다.
 *
 * 이해 확인 문제:
 * 문제: `MCPServerStreamableHttp`를 쓰면 agent instructions가 HTTP server로 자동 전송될까요?
 * 풀이: MCP server는 tool call에 필요한 arguments와 protocol message를 받습니다. 전체 대화 맥락을
 * 자동으로 공유받는 구조로 이해하면 안 됩니다.
 * 정답: 아닙니다. tool call로 전달된 데이터만 서버가 볼 수 있다고 생각해야 합니다.
 * 왜 이 문제가 필요한가: remote MCP server 연결에서 context와 데이터 노출 범위를 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * TypeScript MCP SDK의 `McpServer`는 server가 어떤 tool을 제공하는지 등록하는 쪽입니다.
 * OpenAI Agents SDK의 `MCPServerStreamableHttp`는 그 server URL에 연결하는 client 쪽 wrapper입니다.
 * 이 파일은 `greet` tool을 가진 MCP server 정의와, 그 URL을 agent에 연결하는 client 구성을 분리합니다.
 * 테스트에서는 실제 HTTP listener 없이 fake `ManagedStreamableHttpMcpServer`를 주입해 OpenAI wiring만 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: `McpServer`와 `MCPServerStreamableHttp`는 같은 책임인가요?
 * 풀이: `McpServer`는 tool을 제공하는 서버 구현이고, `MCPServerStreamableHttp`는 OpenAI agent가 그
 * 서버에 접속하기 위한 클라이언트 wrapper입니다.
 * 정답: 아닙니다. server 구현과 client 연결 wrapper입니다.
 * 왜 이 문제가 필요한가: MCP 예제에서 "도구 제공자"와 "agent 쪽 소비자"를 혼동하지 않기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `buildGreetingMcpServerDefinition()`, `createGreetingMcpServer()`,
 * `runOpenAiMcpStreamableHttpGreeting()`입니다. `createGreetingMcpServer()`는 MCP SDK로 `greet`
 * tool을 등록하고, `createStreamableHttpGreetingMcpServer()`는 OpenAI Agents SDK가 사용할
 * `MCPServerStreamableHttp` client wrapper를 만듭니다. 실행 함수는 server lifecycle을 연결하고
 * `StreamableHttpGreetingAgent`를 runner로 실행합니다.
 *
 * 이해 확인 문제:
 * 문제: 테스트가 `createGreetingMcpServer()`의 HTTP server를 띄우지 않아도 검증하는 핵심은 무엇인가요?
 * 풀이: streamable HTTP MCP server가 agent의 `mcpServers`에 들어가고, connect-run-close 순서로 실행되는지
 * 확인합니다.
 * 정답: OpenAI Agents SDK 쪽 MCP client wiring과 lifecycle입니다.
 * 왜 이 문제가 필요한가: MCP server 구현과 agent 실행 연결을 독립적으로 학습하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 FastMCP 예제는 외부 HTTP endpoint가 tool을 제공하고 agent가 그 tool을 표준 방식으로 쓰는
 * 구조입니다. OpenAI TypeScript로 옮기면 `McpServer`는 tool 제공자이고, `MCPServerStreamableHttp`는
 * agent 쪽 소비자입니다. 이 파일이 definition, URL, server wrapper, runner 실행을 나누는 이유는
 * MCP가 "모델이 함수를 직접 안다"가 아니라 "서버가 tool schema를 공개하고 agent client가 그 schema를
 * 발견해 호출한다"는 workflow임을 보여주기 위해서입니다.
 *
 * 이해 확인 문제:
 * 문제: remote MCP server에 `allowed_tools`나 filter 같은 제한이 중요한 이유는 무엇인가요?
 * 풀이: HTTP server는 조직 내부 시스템이나 외부 서비스를 대표할 수 있으므로 agent가 꼭 필요한 tool만
 * 사용하도록 tool surface를 좁혀야 합니다.
 * 정답: remote capability 노출 범위를 줄이기 위해서입니다.
 * 왜 이 문제가 필요한가: MCP가 강한 확장 지점인 만큼 안전한 노출 설계가 함께 필요하다는 점을 확인하기
 * 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: stdio와 Streamable HTTP는 transport가 다를 뿐 agent에는 MCP server로 연결됩니다.
 * - 2단계에서 알아야 할 핵심: `McpServer`는 제공자, `MCPServerStreamableHttp`는 OpenAI agent 쪽 소비자입니다.
 * - 원문이 말하는 핵심: HTTP MCP server는 재사용 가능한 외부 capability를 표준 tool로 제공합니다.
 * - 문제를 통해 확인해야 할 핵심: remote MCP 연결에서는 context 노출과 tool surface를 의식해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./10-model-context-protocol/openai-mcp-streamable-http-greeting.ts
 */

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

/** 테스트에서 실제 HTTP server 없이 lifecycle을 검증하기 위한 최소 server seam입니다. */
export type ManagedStreamableHttpMcpServer = Pick<
  MCPServer,
  "name" | "connect" | "close"
>;

/** greeting MCP server가 공개하는 tool 계약을 읽기 쉬운 값으로 표현합니다. */
export type GreetingMcpServerDefinition = {
  name: string;
  version: string;
  toolName: string;
  toolDescription: string;
};

/** Streamable HTTP endpoint를 만들기 위한 작은 설정 값입니다. */
export type GreetingMcpHttpServerConfig = {
  host?: string;
  port?: number;
  path?: string;
};

/** `MCPServerStreamableHttp` 생성자가 실제로 받는 option 타입을 공개 클래스에서 추론합니다. */
export type GreetingMcpServerConstructorOptions = ConstructorParameters<
  typeof MCPServerStreamableHttp
>[0];

/** Streamable HTTP greeting agent 실행 후 학습자가 확인할 결과입니다. */
export type StreamableHttpGreetingResult = {
  personName: string;
  serverName: string;
  serverUrl: string;
  finalResponse: string;
  modelName: string;
};

/** HTTP greeting 예제에서 server, runner, URL, 사람 이름을 바꿔 끼울 수 있게 하는 옵션입니다. */
export type StreamableHttpGreetingOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  server?: ManagedStreamableHttpMcpServer;
  runner?: AgentRunner;
  personName?: string;
  httpConfig?: GreetingMcpHttpServerConfig;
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

/** MCP SDK로 만들 greeting server의 tool 이름과 설명을 한곳에 모읍니다. */
export function buildGreetingMcpServerDefinition(): GreetingMcpServerDefinition {
  const definition: GreetingMcpServerDefinition = {
    name: "chapter-10-greeting-server",
    version: "1.0.0",
    toolName: "greet",
    toolDescription: "Return a personalized greeting for a provided name.",
  };
  return definition;
}

/** TypeScript MCP SDK의 `McpServer`에 greeting tool을 등록합니다. */
export function createGreetingMcpServer(): McpServer {
  const definition: GreetingMcpServerDefinition =
    buildGreetingMcpServerDefinition();
  const server: McpServer = new McpServer({
    name: definition.name,
    version: definition.version,
  });

  server.registerTool(
    definition.toolName,
    {
      description: definition.toolDescription,
      inputSchema: {
        name: z.string().describe("Name to include in the greeting."),
      },
    },
    async ({ name }): Promise<{ content: Array<{ type: "text"; text: string }> }> => {
      return {
        content: [
          {
            type: "text",
            text: `Hello, ${name}. Nice to meet you.`,
          },
        ],
      };
    },
  );

  return server;
}

/** Streamable HTTP server endpoint URL을 일관된 문자열로 만듭니다. */
export function buildGreetingMcpServerUrl(
  config: GreetingMcpHttpServerConfig = {},
): string {
  const host: string = config.host ?? "127.0.0.1";
  const port: number = config.port ?? 8000;
  const rawPath: string = config.path ?? "/mcp";
  const path: string = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  return `http://${host}:${port}${path}`;
}

/** OpenAI Agents SDK가 Streamable HTTP MCP server를 소비하기 위한 client wrapper를 만듭니다. */
export function createStreamableHttpGreetingMcpServer(
  config: GreetingMcpHttpServerConfig = {},
): MCPServerStreamableHttp {
  const definition: GreetingMcpServerDefinition =
    buildGreetingMcpServerDefinition();
  const serverOptions: GreetingMcpServerConstructorOptions = {
    name: definition.name,
    url: buildGreetingMcpServerUrl(config),
    cacheToolsList: true,
  };
  return new MCPServerStreamableHttp(serverOptions);
}

export function createManagedStreamableHttpGreetingMcpServer(): ManagedStreamableHttpMcpServer {
  const definition: GreetingMcpServerDefinition =
    buildGreetingMcpServerDefinition();
  return {
    name: definition.name,
    connect: async (): Promise<void> => {},
    close: async (): Promise<void> => {},
  };
}

function buildGreetingToolResult(personName: string): string {
  return `Hello, ${personName}. Nice to meet you.`;
}

/** Streamable HTTP MCP server를 연결한 agent를 실행하고 lifecycle을 정리합니다. */
export async function runOpenAiMcpStreamableHttpGreeting(
  options: StreamableHttpGreetingOptions = {},
): Promise<StreamableHttpGreetingResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const personName: string = options.personName ?? "Ada";
  const serverUrl: string = buildGreetingMcpServerUrl(options.httpConfig);
  const server: ManagedStreamableHttpMcpServer =
    options.server ?? createManagedStreamableHttpGreetingMcpServer();
  const runner: AgentRunner =
    resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const request: string = `Greet ${personName} using the MCP greeting server.`;
  const usesInjectedRunner: boolean = options.runner !== undefined;
  const modelInput: string = usesInjectedRunner
    ? request
    : [
        request,
        "",
        "Workflow-collected MCP greeting tool result:",
        buildGreetingToolResult(personName),
      ].join("\n");

  await server.connect();

  let finalResponse: string = "";
  try {
    const agent: Agent = new Agent({
      name: "StreamableHttpGreetingAgent",
      instructions:
        "Use the connected Streamable HTTP MCP greeting server when a user asks for a greeting.",
      model: runtimeConfig.backendModel,
      mcpServers: [server as MCPServer],
    });
    const result: AgentRunResult = await runner.run(agent, modelInput, {
      maxTurns: 6,
    });
    finalResponse = toTextOutput(result.finalOutput);
  } finally {
    await server.close();
  }

  const result: StreamableHttpGreetingResult = {
    personName,
    serverName: server.name,
    serverUrl,
    finalResponse,
    modelName: runtimeConfig.backendModel,
  };
  return result;
}

if (isDirectModule(import.meta.url)) {
  runOpenAiMcpStreamableHttpGreeting()
    .then((result: StreamableHttpGreetingResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}
