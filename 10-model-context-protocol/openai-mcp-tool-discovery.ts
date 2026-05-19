import {
  Agent,
  createMCPToolStaticFilter,
  getAllMcpTools,
  type MCPServer,
  type MCPToolFilterStatic,
  NoopTrace,
  RunContext,
  type Tool,
  withTrace,
} from "@openai/agents";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol의 tool discovery를 OpenAI Agents SDK의
 * `MCPServer`, `getAllMcpTools()`, `Agent.mcpServers`로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 instructions와 tools뿐 아니라 `mcpServers`도 가질 수 있습니다.
 * 일반 `tool()`은 코드 안에 직접 정의한 function tool이고, MCP server는 바깥 시스템이 노출하는
 * tool 목록을 표준 프로토콜로 발견하게 해 줍니다. `Runner.run()`은 실행 시점에 agent가 가진
 * function tools와 MCP에서 변환된 tools를 함께 모델에 전달할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: MCP server를 agent에 연결하면 모델이 서버의 모든 내부 함수를 자동으로 볼까요?
 * 풀이: 모델은 서버 내부 구현을 보는 것이 아니라 MCP server가 `listTools()`로 공개한 tool 정의만 봅니다.
 * 정답: 아닙니다. 공개된 MCP tool 정의만 사용할 수 있습니다.
 * 왜 이 문제가 필요한가: MCP의 핵심이 "내부 코드 공유"가 아니라 "표준화된 tool 발견과 호출 계약"임을
 * 먼저 구분해야 하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * `MCPServer`는 `connect()`, `listTools()`, `callTool()`, `close()`를 제공하는 클라이언트 쪽 계약입니다.
 * `getAllMcpTools()`는 MCP tool 정의를 OpenAI Agents SDK의 function tool 형태로 변환합니다.
 * `createMCPToolStaticFilter()`로 만든 filter는 agent 실행 context와 함께 적용될 때 특정 tool만
 * 모델에게 노출하도록 제한합니다. 이 파일은 실제 외부 서버 대신 fake MCP server를 사용해 discovery와
 * filtering을 네트워크 없이 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: `listTools()` 결과와 `getAllMcpTools()` 결과는 같은 객체인가요?
 * 풀이: `listTools()`는 MCP protocol의 tool 정의이고, `getAllMcpTools()`는 그것을 Agents SDK가 실행할
 * 수 있는 function tool wrapper로 변환한 결과입니다.
 * 정답: 같은 객체가 아닙니다. 하나는 MCP 정의, 하나는 SDK function tool입니다.
 * 왜 이 문제가 필요한가: MCP tool discovery와 Agent가 실제로 호출하는 tool wrapper 사이의 단계를
 * 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `CatalogMcpServer`, `McpToolDiscoveryResult`,
 * `runOpenAiMcpToolDiscovery()`입니다. `createCatalogMcpServer()`는 읽기, 쓰기, 요약 tool을 노출하는
 * fake MCP server를 만들고, `runOpenAiMcpToolDiscovery()`는 server lifecycle을 연결한 뒤
 * `getAllMcpTools()`로 agent가 사용할 function tool 이름을 확인합니다. 테스트는 fake server와
 * static filter를 통해 read-only tool surface가 좁혀지는지 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 `write_project_note`가 filter로 숨겨져도 raw MCP tool 목록에는 남아 있나요?
 * 풀이: raw 목록은 서버가 가진 원래 공개 목록이고, filter는 agent에게 변환해 노출할 function tool
 * 목록에 적용됩니다.
 * 정답: 남아 있습니다. 숨겨지는 것은 agent에게 전달되는 function tool 목록입니다.
 * 왜 이 문제가 필요한가: 서버 capability와 현재 agent run에서 허용된 capability를 구분하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 MCP는 agent가 외부 시스템과 연결되는 표준 어댑터입니다. OpenAI Agents SDK에서는 이 생각이
 * `Agent.mcpServers`와 `getAllMcpTools()`에 드러납니다. MCP server는 자신이 제공하는 tool schema를
 * 내놓고, SDK는 그 schema를 function tool wrapper로 바꿔 agent loop에 넣습니다. 그래서 이 파일은
 * 서버 발견, tool 변환, filter 적용, lifecycle 정리를 분리해서 보여줍니다. 이렇게 읽으면 MCP는
 * 단순 function calling보다 넓은 "동적 discovery와 재사용 가능한 서버 연결" 패턴으로 보입니다.
 *
 * 이해 확인 문제:
 * 문제: MCP tool filter를 두는 이유는 무엇인가요?
 * 풀이: 서버가 많은 capability를 제공하더라도 현재 agent가 꼭 필요한 tool만 보게 만들어 위험과 혼란을
 * 줄이기 위해서입니다.
 * 정답: 현재 run의 tool surface를 좁히기 위해서입니다.
 * 왜 이 문제가 필요한가: MCP 연결은 강력하지만, agent에게 노출하는 capability는 의도적으로 제한해야
 * 한다는 설계 감각을 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent.mcpServers`는 외부 MCP server의 tool을 agent loop에 연결합니다.
 * - 2단계에서 알아야 할 핵심: `getAllMcpTools()`는 MCP tool 정의를 SDK function tool로 바꿉니다.
 * - 원문이 말하는 핵심: MCP는 tool과 외부 system 연결을 표준화해 discovery와 재사용성을 높입니다.
 * - 문제를 통해 확인해야 할 핵심: 서버 capability와 agent에게 허용된 tool surface는 다릅니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./10-model-context-protocol/openai-mcp-tool-discovery.ts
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
    options?: { maxTurns?: number; context?: Record<string, string> },
  ) => Promise<AgentRunResult>;
};

/** 이 예제가 쓰는 MCP tool input schema의 최소 구조입니다. */
export type McpToolInputSchema = {
  type: "object";
  properties: Record<string, unknown>;
  required: Array<string>;
  additionalProperties: boolean;
};

/** OpenAI SDK의 MCP tool 구조와 호환되는, 학습용 최소 tool 정의입니다. */
export type McpToolDefinition = {
  name: string;
  description?: string;
  inputSchema: McpToolInputSchema;
};

/** fake MCP server가 tool call 결과로 돌려주는 텍스트 content 구조입니다. */
export type McpToolCallContent = Array<{
  type: string;
  text: string;
}>;

/** fake catalog MCP server를 만들 때 바꿔 끼울 수 있는 구성입니다. */
export type CatalogMcpServerOptions = {
  name?: string;
  tools?: Array<McpToolDefinition>;
  toolFilter?: MCPToolFilterStatic;
};

/** MCP discovery 예제가 학습자에게 보여주는 최종 결과입니다. */
export type McpToolDiscoveryResult = {
  serverName: string;
  rawToolNames: Array<string>;
  functionToolNames: Array<string>;
  connected: boolean;
  closed: boolean;
  modelName: string;
  finalResponse?: string;
};

/** discovery 실행에서 fake server, runner, prompt를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type McpToolDiscoveryOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  server?: MCPServer;
  runner?: AgentRunner;
  prompt?: string;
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

/** Chapter 10 discovery 예제가 기본으로 노출하는 MCP tool 정의입니다. */
export function buildDefaultCatalogTools(): Array<McpToolDefinition> {
  const tools: Array<McpToolDefinition> = [
    {
      name: "read_project_note",
      description: "Read a study note from the chapter workspace.",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string" },
        },
        required: ["title"],
        additionalProperties: false,
      },
    },
    {
      name: "write_project_note",
      description: "Write a study note into the chapter workspace.",
      inputSchema: {
        type: "object",
        properties: {
          title: { type: "string" },
          content: { type: "string" },
        },
        required: ["title", "content"],
        additionalProperties: false,
      },
    },
    {
      name: "summarize_project_notes",
      description: "Summarize available study notes without changing files.",
      inputSchema: {
        type: "object",
        properties: {
          topic: { type: "string" },
        },
        required: ["topic"],
        additionalProperties: false,
      },
    },
  ];
  return tools;
}

/** 읽기 전용 학습 run에서 write tool을 숨기기 위한 static MCP filter입니다. */
export function createReadOnlyToolFilter(): MCPToolFilterStatic {
  const filter: MCPToolFilterStatic | undefined = createMCPToolStaticFilter({
    allowed: ["read_project_note", "summarize_project_notes"],
  });
  return filter ?? {};
}

/** 외부 서버 없이 MCP discovery 계약을 테스트하기 위한 fake MCP server입니다. */
export class CatalogMcpServer implements MCPServer {
  cacheToolsList: boolean = false;
  toolFilter?: MCPToolFilterStatic;
  connected: boolean = false;
  closed: boolean = false;

  private readonly serverName: string;
  private readonly toolDefinitions: Array<McpToolDefinition>;

  constructor(options: CatalogMcpServerOptions = {}) {
    this.serverName = options.name ?? "chapter-10-catalog";
    this.toolDefinitions = options.tools ?? buildDefaultCatalogTools();
    this.toolFilter = options.toolFilter;
  }

  get name(): string {
    return this.serverName;
  }

  async connect(): Promise<void> {
    this.connected = true;
    this.closed = false;
  }

  async close(): Promise<void> {
    this.closed = true;
  }

  async listTools(): Promise<Array<McpToolDefinition>> {
    return this.toolDefinitions;
  }

  async callTool(
    toolName: string,
    args: Record<string, unknown> | null,
  ): Promise<McpToolCallContent> {
    const title: string = typeof args?.title === "string" ? args.title : "note";
    const content: McpToolCallContent = [
      {
        type: "text",
        text: `${toolName} handled ${title}`,
      },
    ];
    return content;
  }

  async invalidateToolsCache(): Promise<void> {
    return;
  }
}

export function createCatalogMcpServer(
  options: CatalogMcpServerOptions = {},
): CatalogMcpServer {
  return new CatalogMcpServer(options);
}

/** MCP server discovery 결과를 OpenAI Agents SDK function tool 목록으로 변환해 보여줍니다. */
export async function runOpenAiMcpToolDiscovery(
  options: McpToolDiscoveryOptions = {},
): Promise<McpToolDiscoveryResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const server: MCPServer = options.server ?? createCatalogMcpServer();
  const runner: AgentRunner | undefined = options.runner;
  const prompt: string =
    options.prompt ??
    "List which MCP tools are available and explain which are read-only.";

  await server.connect();

  let rawTools: Array<McpToolDefinition> = [];
  let functionTools: Array<Tool> = [];
  let finalResponse: string | undefined;

  try {
    rawTools = await server.listTools();
    const agent: Agent = new Agent({
      name: "McpDiscoveryAgent",
      instructions:
        "Explain MCP tool discovery and use only tools exposed by the connected MCP server.",
      model: runtimeConfig.backendModel,
      mcpServers: [server],
    });
    const runContext: RunContext<Record<string, string>> = new RunContext({
      chapter: "10",
      pattern: "model-context-protocol",
    });

    functionTools = await withTrace(
      new NoopTrace(),
      async (): Promise<Array<Tool>> =>
        getAllMcpTools({
          mcpServers: [server],
          runContext,
          agent,
        }),
    );

    if (runner) {
      const result: AgentRunResult = await runner.run(agent, prompt, {
        maxTurns: 4,
        context: runContext.context,
      });
      finalResponse = toTextOutput(result.finalOutput);
    }
  } finally {
    await server.close();
  }

  const result: McpToolDiscoveryResult = {
    serverName: server.name,
    rawToolNames: rawTools.map((tool: McpToolDefinition): string => tool.name),
    functionToolNames: functionTools.map((tool: Tool): string => tool.name),
    connected: true,
    closed: true,
    modelName: runtimeConfig.backendModel,
    finalResponse,
  };
  return result;
}

if (isDirectModule(import.meta.url)) {
  runOpenAiMcpToolDiscovery({
    runner: resolveCodexOAuthRuntime().runner,
  })
    .then((result: McpToolDiscoveryResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}
