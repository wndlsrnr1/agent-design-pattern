/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol에서 "tool을 제공하는 실제 stdio MCP server"를
 * 가장 작은 greeting 예제로 보여주는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * MCP server는 모델이 직접 실행하는 함수가 아니라, client가 protocol message로 tool 목록을 발견하고
 * tool call을 보내는 별도 통신 상대입니다. stdio transport에서는 stdout이 JSON-RPC 응답 채널이므로
 * 일반 로그를 stdout에 찍으면 protocol message와 섞일 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: stdio MCP server에서 `console.log()`로 실행 로그를 남기면 왜 위험할까요?
 * 풀이: stdout은 MCP JSON-RPC 메시지가 지나가는 통신 채널입니다. 로그가 섞이면 client가 protocol
 * message를 해석하지 못할 수 있습니다.
 * 정답: stdout은 protocol 전용 채널로 보호해야 하기 때문입니다.
 * 왜 이 문제가 필요한가: stdio MCP server는 일반 CLI 프로그램과 출력 규칙이 다르다는 점을 익히기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * TypeScript MCP SDK의 `McpServer`는 tool schema와 tool handler를 등록하는 server 구현입니다.
 * `StdioServerTransport`는 그 server를 표준 입출력에 연결해, 외부 MCP client가 local process로
 * 실행하고 호출할 수 있게 합니다.
 *
 * 이해 확인 문제:
 * 문제: `McpServer`만 만들고 `StdioServerTransport`에 연결하지 않으면 외부 client가 tool을 호출할 수 있을까요?
 * 풀이: server 정의는 메모리 안에 있을 뿐이고, transport 연결이 있어야 client와 JSON-RPC로 통신합니다.
 * 정답: 호출할 수 없습니다.
 * 왜 이 문제가 필요한가: MCP에서 server 정의와 transport 연결을 구분하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `GreetingStdioMcpServerDefinition`, `GreetingReplyPolicy`,
 * `createGreetingStdioMcpServer()`, `runGreetingStdioMcpServer()`입니다. `reply_to_hello` tool은
 * `{ message: string }`을 받고, message가 `hello`이면 text content로 `hi`를 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: `reply_to_hello` tool이 반환하는 MCP content type은 무엇인가요?
 * 풀이: agent나 MCP client가 읽을 수 있는 tool 결과는 content 배열 안의 text block으로 반환됩니다.
 * 정답: `{ type: "text", text: "hi" }`입니다.
 * 왜 이 문제가 필요한가: MCP tool handler의 반환 모양을 직접 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제는 "가짜 server seam"이 아니라 실제 MCP SDK server를 local stdio process로 실행합니다.
 * OpenAI Agents SDK의 `MCPServerStdio` 같은 client wrapper는 이 파일을 command로 실행하고,
 * MCP protocol을 통해 `reply_to_hello` tool을 발견하고 호출합니다.
 *
 * 이해 확인 문제:
 * 문제: OpenAI agent 쪽 파일이 이 server 파일을 직접 import해서 tool handler를 호출하나요?
 * 풀이: stdio MCP 흐름에서는 server 파일을 별도 process로 실행하고 protocol로 통신합니다.
 * 정답: 아닙니다. command로 실행한 process와 MCP protocol로 통신합니다.
 * 왜 이 문제가 필요한가: function call과 MCP stdio process 연결의 차이를 구분하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: stdio MCP server의 stdout은 JSON-RPC 통신 채널입니다.
 * - 2단계에서 알아야 할 핵심: `McpServer`는 tool 제공자이고 `StdioServerTransport`는 process 통신입니다.
 * - 원문이 말하는 핵심: MCP server는 reusable tool capability를 protocol로 공개합니다.
 * - 문제를 통해 확인해야 할 핵심: `hello` 입력은 실제 MCP tool call 결과 `hi`로 돌아옵니다.
 *
 * Run:
 * node --experimental-strip-types ./10-model-context-protocol/greeting-mcp-stdio-server.ts
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { z } from "zod";

/** greeting stdio MCP server가 공개하는 tool 계약입니다. */
export type GreetingStdioMcpServerDefinition = {
  name: string;
  version: string;
  toolName: string;
  toolDescription: string;
  inputMessageDescription: string;
  acceptedMessage: string;
  successResponse: string;
  fallbackResponse: string;
};

/** MCP tool result의 text block을 명시적으로 표현합니다. */
export type GreetingToolTextContent = {
  type: "text";
  text: string;
};

/** `reply_to_hello` tool이 MCP client에게 돌려주는 protocol result입니다. */
export type GreetingToolResult = {
  content: Array<GreetingToolTextContent>;
};

/** MCP SDK server 이름, version, tool 이름을 한곳에 모읍니다. */
export function buildGreetingStdioMcpServerDefinition(): GreetingStdioMcpServerDefinition {
  const definition: GreetingStdioMcpServerDefinition = {
    name: "chapter-10-stdio-greeting-server",
    version: "1.0.0",
    toolName: "reply_to_hello",
    toolDescription: "Return hi when the provided message is hello.",
    inputMessageDescription: "Message that should be hello.",
    acceptedMessage: "hello",
    successResponse: "hi",
    fallbackResponse: "This MCP tool only replies hi to hello.",
  };
  return definition;
}

/** greeting domain rule을 MCP transport handler 밖에서 읽을 수 있게 분리합니다. */
export class GreetingReplyPolicy {
  private readonly definition: GreetingStdioMcpServerDefinition;

  public constructor(
    definition: GreetingStdioMcpServerDefinition =
      buildGreetingStdioMcpServerDefinition(),
  ) {
    this.definition = definition;
  }

  public replyTo(rawMessage: string): string {
    const normalizedMessage: string = rawMessage.trim().toLowerCase();
    if (normalizedMessage === this.definition.acceptedMessage) {
      return this.definition.successResponse;
    }

    return this.definition.fallbackResponse;
  }
}

/** TypeScript MCP SDK의 `McpServer`에 `reply_to_hello` tool을 등록합니다. */
export function createGreetingStdioMcpServer(): McpServer {
  const definition: GreetingStdioMcpServerDefinition =
    buildGreetingStdioMcpServerDefinition();
  const replyPolicy: GreetingReplyPolicy = new GreetingReplyPolicy(definition);
  const server: McpServer = new McpServer({
    name: definition.name,
    version: definition.version,
  });

  server.registerTool(
    definition.toolName,
    {
      description: definition.toolDescription,
      inputSchema: {
        message: z.string().describe(definition.inputMessageDescription),
      },
    },
    async ({ message }): Promise<GreetingToolResult> => {
      const result: GreetingToolResult = {
        content: [
          {
            type: "text",
            text: replyPolicy.replyTo(message),
          },
        ],
      };
      return result;
    },
  );

  return server;
}

/** greeting MCP server를 stdio transport에 연결해 실제 local MCP server process로 실행합니다. */
export async function runGreetingStdioMcpServer(): Promise<void> {
  const server: McpServer = createGreetingStdioMcpServer();
  const transport: StdioServerTransport = new StdioServerTransport();
  await server.connect(transport);
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 server가 실행되지 않게 합니다. */
function isDirectModule(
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

/** stdio server 실행 중 생긴 오류는 stdout이 아니라 stderr로만 보고합니다. */
function reportStdioServerError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

if (isDirectModule(import.meta.url)) {
  runGreetingStdioMcpServer().catch(reportStdioServerError);
}
