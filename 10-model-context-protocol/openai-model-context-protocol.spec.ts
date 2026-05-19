/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol OpenAI 예제들을 네트워크 없이 검증하는 테스트입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * 테스트는 실제 모델 응답 품질을 확인하는 도구가 아니라 코드의 공개 계약을 고정하는 안전장치입니다.
 * MCP 예제에서는 외부 process, HTTP endpoint, 모델 호출이 모두 비용과 불안정성을 만들 수 있으므로,
 * 먼저 fake server와 fake runner로 "어떤 객체가 agent에 연결되는가"를 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 테스트가 GLM 모델의 실제 답변 품질을 검증하나요?
 * 풀이: 테스트 runner는 실제 네트워크 호출 대신 정해진 finalOutput을 돌려줍니다.
 * 정답: 아닙니다. OpenAI Agents SDK wiring과 lifecycle 계약을 검증합니다.
 * 왜 이 문제가 필요한가: 외부 서비스 품질 검증과 코드 계약 검증을 구분해야 안정적인 학습 테스트를
 * 만들 수 있기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * MCP server는 `connect()`, `listTools()`, `callTool()`, `close()` 같은 lifecycle과 tool discovery
 * 계약을 갖습니다. 하지만 모든 테스트가 실제 MCP server를 띄울 필요는 없습니다. 이 파일은 fake
 * `CatalogMcpServer`, fake `ManagedMcpServer`, fake `ManagedStreamableHttpMcpServer`를 써서
 * discovery, filtering, connect-run-close 순서를 각각 분리해 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: fake server를 쓰면 테스트 가치가 사라질까요?
 * 풀이: 실제 server 동작 전체는 확인하지 못하지만, agent에 server가 전달되는지와 lifecycle 순서는
 * 정확히 확인할 수 있습니다.
 * 정답: 아닙니다. 외부 의존성 없이 wiring 계약을 검증하는 가치가 있습니다.
 * 왜 이 문제가 필요한가: MCP 예제를 안전하게 단위 테스트하려면 무엇을 fake로 대체할 수 있는지 알아야
 * 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 테스트는 세 흐름을 고정합니다. 첫째, tool discovery는 raw MCP tool 목록과 SDK function
 * tool 목록을 비교합니다. 둘째, static filter는 write tool을 숨기고 read-only tool만 남깁니다.
 * 셋째, stdio와 Streamable HTTP 예제는 server를 먼저 connect하고 runner 실행 후 close하는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: `write_project_note`가 filter 뒤 function tool 목록에서 빠지는 테스트는 무엇을 보여주나요?
 * 풀이: 서버가 가진 capability와 현재 agent run에 허용된 tool surface가 다를 수 있음을 보여줍니다.
 * 정답: MCP tool surface를 실행 맥락별로 좁힐 수 있다는 점입니다.
 * 왜 이 문제가 필요한가: MCP는 강력한 외부 연결이므로 허용 도구를 좁히는 설계 감각이 중요하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Chapter 10 테스트의 목표는 "MCP server를 실제로 띄우지 않고도 OpenAI 예제의 핵심 연결 계약을
 * 믿을 수 있게 만드는 것"입니다. fake runner는 모델 호출을 막고, fake server는 process와 HTTP
 * 연결을 막습니다. 대신 tests는 runtime config 기본값, tool discovery, tool filtering, stdio
 * command 구성, streamable HTTP URL 구성, agent.mcpServers 연결, lifecycle cleanup을 좁고 빠르게
 * 검증합니다. 이렇게 하면 교재의 MCP 개념을 OpenAI TypeScript 코드로 옮길 때 흔들리기 쉬운 경계가
 * 테스트로 남습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 테스트 파일이 실제 외부 server 실행을 생략해도 꼭 확인하는 공통 흐름은 무엇인가요?
 * 풀이: server를 agent에 넣고, connect 후 runner를 실행하고, finally 흐름에서 close하는 순서입니다.
 * 정답: connect-run-close lifecycle과 agent MCP wiring입니다.
 * 왜 이 문제가 필요한가: MCP server는 단순 함수가 아니라 정리해야 하는 외부 resource이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 테스트는 실제 모델 품질보다 코드 계약을 빠르게 고정합니다.
 * - 2단계에서 알아야 할 핵심: fake server와 fake runner로 외부 의존성 없이 MCP wiring을 확인합니다.
 * - 원문이 말하는 핵심: MCP는 agent와 외부 capability를 표준 server 계약으로 연결합니다.
 * - 문제를 통해 확인해야 할 핵심: tool discovery, filtering, lifecycle은 각각 독립적으로 검증할 수 있습니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CodexOAuthRuntimeConfig } from "../shared/codex-oauth-agent-runner.ts";

import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

import {
  buildGreetingStdioMcpServerConfig,
  runOpenAiMcpStdioGreeting,
  type AgentRunner as GreetingStdioAgentRunner,
  type ManagedGreetingStdioMcpServer,
} from "./openai-mcp-stdio-greeting.ts";
import {
  GreetingReplyPolicy,
  type GreetingToolResult,
} from "./greeting-mcp-stdio-server.ts";
import {
  createCatalogMcpServer,
  createReadOnlyToolFilter,
  runOpenAiMcpToolDiscovery,
} from "./openai-mcp-tool-discovery.ts";
import {
  buildFilesystemMcpServerConfig,
  runOpenAiMcpStdioFilesystem,
  type AgentRunner as StdioAgentRunner,
  type ManagedMcpServer,
} from "./openai-mcp-stdio-filesystem.ts";
import {
  buildGreetingMcpServerDefinition,
  buildGreetingMcpServerUrl,
  runOpenAiMcpStreamableHttpGreeting,
  type AgentRunner as HttpAgentRunner,
  type ManagedStreamableHttpMcpServer,
} from "./openai-mcp-streamable-http-greeting.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/auth.json",
  backendBaseUrl: "https://example.test/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

async function callGreetingStdioTool(message: string): Promise<GreetingToolResult> {
  const config = buildGreetingStdioMcpServerConfig();
  const transport = new StdioClientTransport({
    command: config.command,
    args: config.args,
    stderr: "pipe",
  });
  const client = new Client({
    name: "chapter-10-greeting-test-client",
    version: "1.0.0",
  });

  try {
    await client.connect(transport);
    const result = await client.callTool({
      name: "reply_to_hello",
      arguments: {
        message,
      },
    });
    return result as GreetingToolResult;
  } finally {
    await client.close();
  }
}

test("runOpenAiMcpToolDiscovery lists raw MCP tools and converted function tools", async (): Promise<void> => {
  const server = createCatalogMcpServer();

  const result = await runOpenAiMcpToolDiscovery({
    runtimeConfig: TEST_CONFIG,
    server,
  });

  assert.equal(result.serverName, "chapter-10-catalog");
  assert.deepEqual(result.rawToolNames, [
    "read_project_note",
    "write_project_note",
    "summarize_project_notes",
  ]);
  assert.deepEqual(result.functionToolNames, result.rawToolNames);
  assert.equal(result.connected, true);
  assert.equal(result.closed, true);
});

test("runOpenAiMcpToolDiscovery hides tools blocked by a static MCP tool filter", async (): Promise<void> => {
  const server = createCatalogMcpServer({
    toolFilter: createReadOnlyToolFilter(),
  });

  const result = await runOpenAiMcpToolDiscovery({
    runtimeConfig: TEST_CONFIG,
    server,
  });

  assert.deepEqual(result.rawToolNames, [
    "read_project_note",
    "write_project_note",
    "summarize_project_notes",
  ]);
  assert.deepEqual(result.functionToolNames, [
    "read_project_note",
    "summarize_project_notes",
  ]);
});

test("buildFilesystemMcpServerConfig describes the planned stdio server command", (): void => {
  const config = buildFilesystemMcpServerConfig({
    folderPath: "/tmp/adp-mcp-managed-files",
  });

  assert.equal(config.name, "chapter-10-filesystem");
  assert.equal(config.command, "npx");
  assert.deepEqual(config.args, [
    "-y",
    "@modelcontextprotocol/server-filesystem",
    "/tmp/adp-mcp-managed-files",
  ]);
  assert.equal(config.cacheToolsList, true);
});

test("runOpenAiMcpStdioFilesystem connects, runs, and closes the stdio MCP server", async (): Promise<void> => {
  const events: Array<string> = [];
  const server: ManagedMcpServer = {
    name: "test-filesystem",
    connect: async (): Promise<void> => {
      events.push("connect");
    },
    close: async (): Promise<void> => {
      events.push("close");
    },
  };
  const runner: StdioAgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      events.push(`run:${agent.name}:${String(input)}`);
      assert.equal(agent.mcpServers[0], server);
      return {
        finalOutput: "The folder contains sample.txt.",
      };
    },
  };

  const result = await runOpenAiMcpStdioFilesystem({
    runtimeConfig: TEST_CONFIG,
    server,
    runner,
    request: "Show me the folder contents.",
  });

  assert.deepEqual(events, [
    "connect",
    "run:FilesystemMcpAgent:Show me the folder contents.",
    "close",
  ]);
  assert.equal(result.finalResponse, "The folder contains sample.txt.");
  assert.equal(result.serverName, "test-filesystem");
});

test("buildGreetingStdioMcpServerConfig describes the local greeting stdio server command", (): void => {
  const config = buildGreetingStdioMcpServerConfig({
    serverPath: "/tmp/greeting-mcp-stdio-server.ts",
  });

  assert.equal(config.name, "chapter-10-stdio-greeting");
  assert.equal(config.command, "node");
  assert.deepEqual(config.args, [
    "--experimental-strip-types",
    "/tmp/greeting-mcp-stdio-server.ts",
  ]);
  assert.equal(config.cacheToolsList, true);
});

test("GreetingReplyPolicy replies hi to hello-like messages", (): void => {
  const policy = new GreetingReplyPolicy();

  assert.equal(policy.replyTo("hello"), "hi");
  assert.equal(policy.replyTo("  HELLO  "), "hi");
});

test("GreetingReplyPolicy returns fallback text to non-hello messages", (): void => {
  const policy = new GreetingReplyPolicy();

  assert.equal(
    policy.replyTo("good morning"),
    "This MCP tool only replies hi to hello.",
  );
});

test("greeting stdio MCP server returns hi when the tool receives exact hello", async (): Promise<void> => {
  const result: GreetingToolResult = await callGreetingStdioTool("hello");

  assert.deepEqual(result.content, [
    {
      type: "text",
      text: "hi",
    },
  ]);
});

test("greeting stdio MCP server treats whitespace and case as hello", async (): Promise<void> => {
  const result: GreetingToolResult = await callGreetingStdioTool("  HELLO  ");

  assert.deepEqual(result.content, [
    {
      type: "text",
      text: "hi",
    },
  ]);
});

test("greeting stdio MCP server returns fallback text for non-hello messages", async (): Promise<void> => {
  const result: GreetingToolResult = await callGreetingStdioTool("good morning");

  assert.deepEqual(result.content, [
    {
      type: "text",
      text: "This MCP tool only replies hi to hello.",
    },
  ]);
});

test("runOpenAiMcpStdioGreeting passes a stdio greeting MCP server into the agent", async (): Promise<void> => {
  const events: Array<string> = [];
  const server: ManagedGreetingStdioMcpServer = {
    name: "test-stdio-greeting",
    connect: async (): Promise<void> => {
      events.push("connect");
    },
    close: async (): Promise<void> => {
      events.push("close");
    },
  };
  const runner: GreetingStdioAgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      events.push(`run:${agent.name}:${String(input)}`);
      assert.equal(agent.mcpServers[0], server);
      return {
        finalOutput: "hi",
      };
    },
  };

  const result = await runOpenAiMcpStdioGreeting({
    runtimeConfig: TEST_CONFIG,
    server,
    runner,
  });

  assert.deepEqual(events, [
    "connect",
    "run:StdioGreetingAgent:hello",
    "close",
  ]);
  assert.equal(result.finalResponse, "hi");
  assert.equal(result.request, "hello");
  assert.equal(result.serverName, "test-stdio-greeting");
});

test("buildGreetingMcpServerDefinition registers a greeting tool contract", (): void => {
  const definition = buildGreetingMcpServerDefinition();

  assert.equal(definition.name, "chapter-10-greeting-server");
  assert.equal(definition.toolName, "greet");
  assert.match(definition.toolDescription, /personalized greeting/);
});

test("buildGreetingMcpServerUrl normalizes streamable HTTP endpoints", (): void => {
  assert.equal(
    buildGreetingMcpServerUrl({ host: "127.0.0.1", port: 8123, path: "/mcp" }),
    "http://127.0.0.1:8123/mcp",
  );
});

test("runOpenAiMcpStreamableHttpGreeting passes a streamable HTTP MCP server into the agent", async (): Promise<void> => {
  const events: Array<string> = [];
  const server: ManagedStreamableHttpMcpServer = {
    name: "test-http-greeting",
    connect: async (): Promise<void> => {
      events.push("connect");
    },
    close: async (): Promise<void> => {
      events.push("close");
    },
  };
  const runner: HttpAgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      events.push(`run:${agent.name}:${String(input)}`);
      assert.equal(agent.mcpServers[0], server);
      return {
        finalOutput: "Hello, Ada. Nice to meet you.",
      };
    },
  };

  const result = await runOpenAiMcpStreamableHttpGreeting({
    runtimeConfig: TEST_CONFIG,
    server,
    runner,
    personName: "Ada",
  });

  assert.deepEqual(events, [
    "connect",
    "run:StreamableHttpGreetingAgent:Greet Ada using the MCP greeting server.",
    "close",
  ]);
  assert.equal(result.finalResponse, "Hello, Ada. Nice to meet you.");
  assert.equal(result.serverUrl, "http://127.0.0.1:8000/mcp");
});
