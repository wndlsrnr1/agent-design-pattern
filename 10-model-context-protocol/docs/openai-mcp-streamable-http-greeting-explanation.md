# OpenAI MCP Streamable HTTP Greeting 코드 설명

확인한 범위: `10-model-context-protocol/openai-mcp-streamable-http-greeting.ts`의 `buildGreetingMcpServerDefinition`, `createGreetingMcpServer`, `createStreamableHttpGreetingMcpServer`, `runOpenAiMcpStreamableHttpGreeting`입니다. 이 코드는 Streamable HTTP MCP server 소비 흐름을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 MCP server는 transport가 달라도 `Agent.mcpServers`로 연결됩니다. stdio server는 local process와 표준 입출력으로 통신하고, Streamable HTTP server는 URL로 접근합니다. agent loop 입장에서는 둘 다 tool schema를 공개하고 tool call을 처리하는 외부 capability 제공자입니다.

이 단계의 핵심 요약 3줄

- MCP는 transport와 tool 계약을 분리합니다.
- `MCPServerStreamableHttp`는 HTTP endpoint 기반 MCP server에 연결합니다.
- agent는 연결된 MCP server의 tools를 실행 중 사용할 수 있습니다.

### 이해 확인 문제
문제:
Streamable HTTP MCP server를 쓰면 전체 대화 context가 server로 자동 전달되는가?

풀이:
remote MCP server는 tool call에 담긴 arguments와 protocol message를 봅니다. 전체 대화가 자동 공유된다고 생각하면 데이터 노출 범위를 잘못 판단하게 됩니다.

정답:
아니다. tool call로 전달된 데이터 중심으로 보아야 한다.

왜 이 문제가 필요한가:
remote MCP 연결에서는 context 노출과 보안 경계를 특히 조심해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일에는 두 종류의 MCP 객체가 나옵니다. TypeScript MCP SDK의 `McpServer`는 `greet` tool을 등록하는 server 구현입니다. OpenAI Agents SDK의 `MCPServerStreamableHttp`는 agent가 HTTP MCP endpoint에 연결하기 위한 client wrapper입니다. `buildGreetingMcpServerUrl()`은 기본 endpoint를 `http://127.0.0.1:8000/mcp`로 정규화합니다.

이 단계의 핵심 요약 3줄

- `McpServer`는 tool 제공자입니다.
- `MCPServerStreamableHttp`는 agent 쪽 소비자입니다.
- URL과 server lifecycle은 agent 실행 전에 준비되어야 합니다.

### 이해 확인 문제
문제:
`createGreetingMcpServer()`와 `createStreamableHttpGreetingMcpServer()`의 책임 차이는 무엇인가?

풀이:
`createGreetingMcpServer()`는 MCP SDK server에 tool을 등록합니다. `createStreamableHttpGreetingMcpServer()`는 OpenAI agent가 그 server URL에 접속하도록 client wrapper를 만듭니다.

정답:
하나는 server 구현, 다른 하나는 agent 쪽 HTTP MCP client wrapper다.

왜 이 문제가 필요한가:
MCP provider와 MCP consumer를 구분해야 코드의 방향을 정확히 읽을 수 있기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildGreetingMcpServerDefinition()`는 server 이름, version, tool 이름, 설명을 제공합니다. `createGreetingMcpServer()`는 `McpServer`를 만들고 `greet` tool을 등록합니다. `runOpenAiMcpStreamableHttpGreeting()`는 `MCPServerStreamableHttp` 또는 fake server를 연결하고 `StreamableHttpGreetingAgent`를 runner로 실행합니다. 테스트는 실제 HTTP listener 없이 server가 agent의 `mcpServers`에 들어가는지와 lifecycle 순서를 확인합니다.

한 문장 요약:
이 파일은 HTTP MCP server가 제공하는 tool을 OpenAI agent가 소비하는 쪽 wiring을 보여줍니다.

### 이해 확인 문제
문제:
테스트에서 `serverUrl`이 결과에 포함되는 이유는 무엇인가?

풀이:
Streamable HTTP MCP는 URL endpoint가 연결 계약의 핵심입니다. 결과에 URL을 남기면 agent가 어떤 remote server를 대상으로 구성되었는지 확인할 수 있습니다.

정답:
HTTP MCP 연결 대상 endpoint를 학습자가 확인하게 하기 위해서다.

왜 이 문제가 필요한가:
stdio와 달리 HTTP MCP에서는 endpoint 식별이 연결 이해의 핵심이기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

교재의 FastMCP 예제는 agent가 HTTP server에 있는 reusable tool을 호출하는 패턴입니다. 이 파일은 그 구조를 TypeScript 쪽 제공자와 OpenAI agent 쪽 소비자로 나누어 보여줍니다. `McpServer`는 tool schema와 handler를 공개하고, `MCPServerStreamableHttp`는 agent가 그 server에 연결하도록 합니다. 실행 함수는 lifecycle을 지키며 runner seam으로 네트워크 없는 검증도 가능하게 합니다.

### 이해 확인 문제
문제:
HTTP MCP server를 agent에 연결할 때 tool surface를 좁혀야 하는 이유는 무엇인가?

풀이:
HTTP MCP server는 내부 시스템이나 외부 서비스 capability를 노출할 수 있습니다. agent가 목적과 무관한 tool까지 보게 되면 위험한 action이나 혼란이 늘어납니다.

정답:
필요한 capability만 노출해 위험과 혼란을 줄이기 위해서다.

왜 이 문제가 필요한가:
MCP의 확장성과 안전한 사용 경계를 함께 이해해야 하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: MCP는 transport가 달라도 agent에는 server tool 제공자로 연결됩니다.
- 2단계에서 알아야 할 핵심: `McpServer`는 제공자, `MCPServerStreamableHttp`는 소비자입니다.
- 원문이 말하는 핵심: HTTP MCP server는 reusable external capability를 표준 tool로 제공합니다.
- 문제를 통해 확인해야 할 핵심: remote MCP에서는 endpoint, context 노출, tool surface 제한이 중요합니다.
