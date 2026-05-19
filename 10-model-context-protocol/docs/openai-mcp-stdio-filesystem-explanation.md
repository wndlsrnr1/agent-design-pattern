# OpenAI MCP Stdio Filesystem 코드 설명

확인한 범위: `10-model-context-protocol/openai-mcp-stdio-filesystem.ts`의 `buildFilesystemMcpServerConfig`, `createFilesystemMcpServer`, `runOpenAiMcpStdioFilesystem`입니다. 이 코드는 local stdio MCP filesystem 연결을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 `mcpServers` 배열을 통해 MCP server를 사용할 수 있습니다. 하지만 MCP server는 단순 객체가 아니라 외부 process나 endpoint와 통신하는 연결입니다. 그래서 `Runner.run()` 전에 `connect()`가 필요하고, 실행 후에는 `close()`로 정리해야 합니다.

이 단계의 핵심 요약 3줄

- `Agent.mcpServers`는 외부 MCP server를 agent loop에 연결합니다.
- MCP server lifecycle은 호출자가 관리합니다.
- `Runner.run()`은 연결된 MCP tools를 agent 실행에 사용할 수 있습니다.

### 이해 확인 문제
문제:
`new Agent({ mcpServers: [server] })`만 호출하면 server lifecycle 관리가 끝나는가?

풀이:
agent는 server 참조를 갖지만 server 연결을 자동으로 준비하거나 정리하지 않습니다. 실행 함수가 `connect()`와 `close()`를 호출해야 합니다.

정답:
아니다. `connect()`와 `close()`가 별도로 필요하다.

왜 이 문제가 필요한가:
MCP server를 일반 function tool과 다르게 lifecycle이 있는 외부 연결로 이해해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`MCPServerStdio`는 local command를 실행하고 JSON-RPC over stdio로 MCP server와 통신합니다. 이 파일의 `buildFilesystemMcpServerConfig()`는 `npx -y @modelcontextprotocol/server-filesystem <folder>` 형태의 command를 만듭니다. target folder는 filesystem capability의 경계입니다. 테스트는 실제 process를 띄우지 않고 `ManagedMcpServer` seam으로 lifecycle 순서를 검증합니다.

이 단계의 핵심 요약 3줄

- `MCPServerStdio`는 local process 기반 MCP client wrapper입니다.
- `command`와 `args`가 어떤 MCP server를 띄울지 결정합니다.
- filesystem server의 folder path는 capability 범위를 제한합니다.

### 이해 확인 문제
문제:
filesystem MCP server 설정에서 folder path를 명시하는 이유는 무엇인가?

풀이:
agent가 local filesystem 전체를 다룰 수 있게 하면 위험합니다. folder path를 command argument로 넣어 server가 접근할 root를 제한합니다.

정답:
agent가 접근할 파일 시스템 범위를 제한하기 위해서다.

왜 이 문제가 필요한가:
MCP는 강력한 외부 capability 연결이므로 권한 경계를 명확히 해야 하기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildFilesystemMcpServerConfig()`는 server 이름, command, args, folder path, cache 설정을 돌려줍니다. `createFilesystemMcpServer()`는 그 설정으로 `MCPServerStdio`를 만듭니다. `runOpenAiMcpStdioFilesystem()`는 server를 연결하고 `FilesystemMcpAgent`를 만든 뒤 runner로 실행합니다. finally 블록에서 `server.close()`를 호출해 성공과 실패 모두에서 연결을 정리합니다.

한 문장 요약:
이 파일은 local filesystem MCP server를 OpenAI agent에 연결하는 command 구성과 lifecycle 흐름을 보여줍니다.

### 이해 확인 문제
문제:
테스트의 fake `ManagedMcpServer`가 실제 MCP tool call을 하지 않아도 검증하는 것은 무엇인가?

풀이:
fake server는 실제 filesystem을 건드리지 않지만 같은 server 객체가 agent에 들어가고, `connect -> run -> close` 순서가 지켜지는지 확인합니다.

정답:
OpenAI Agents SDK 쪽 server wiring과 lifecycle 순서다.

왜 이 문제가 필요한가:
외부 process 없이도 중요한 통합 계약을 테스트할 수 있어야 하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

교재의 filesystem MCP 예제는 agent가 외부 환경을 다룰 수 있게 하는 확장 패턴입니다. OpenAI Agents SDK로 옮기면 이 패턴은 `MCPServerStdio` 설정, server lifecycle, `Agent.mcpServers`, `Runner.run()`으로 나뉩니다. 이 분리는 학습자가 MCP를 단순 함수 호출이 아니라 외부 process를 안전하게 연결하는 workflow로 이해하게 해 줍니다.

### 이해 확인 문제
문제:
`close()`가 finally에 있어야 하는 이유를 MCP 관점에서 설명하라.

풀이:
MCP server는 외부 process나 connection을 사용할 수 있습니다. agent 실행 중 오류가 나도 연결을 정리해야 다음 실행이나 시스템 자원에 영향을 덜 줍니다.

정답:
실행 성공 여부와 상관없이 MCP server resource를 정리하기 위해서다.

왜 이 문제가 필요한가:
MCP server lifecycle 관리가 agent 실행 품질과 안정성에 직접 연결되기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: MCP server는 연결과 정리가 필요한 외부 통신 상대입니다.
- 2단계에서 알아야 할 핵심: `MCPServerStdio`는 command와 args로 local MCP server를 실행합니다.
- 원문이 말하는 핵심: filesystem MCP는 agent에게 파일 시스템 capability를 표준 tool로 제공합니다.
- 문제를 통해 확인해야 할 핵심: capability 범위와 lifecycle 정리가 핵심 설계 포인트입니다.
