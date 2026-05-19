# OpenAI MCP Tool Discovery 코드 설명

확인한 범위: `10-model-context-protocol/openai-mcp-tool-discovery.ts`의 `CatalogMcpServer`, `createReadOnlyToolFilter`, `runOpenAiMcpToolDiscovery`입니다. 이 코드는 MCP tool discovery를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 어떤 모델을 쓰고 어떤 instructions와 tools를 제공할지 담습니다. 일반 function tool은 코드 안에서 직접 정의하지만, MCP tool은 외부 server가 `listTools()`로 공개합니다. `Runner.run()`은 agent loop를 실행할 때 이런 tool들을 모델이 호출 가능한 형태로 전달합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 실행 규칙과 tool 연결점을 담습니다.
- MCP server는 외부 capability를 표준 tool schema로 공개합니다.
- `Runner.run()`은 agent loop에서 공개된 tools를 사용할 수 있게 합니다.

### 이해 확인 문제
문제:
`Agent`가 MCP server에 연결되면 server 내부 구현 전체를 모델이 알게 되는가?

풀이:
모델은 server 내부 코드가 아니라 MCP가 공개한 tool schema와 설명을 봅니다. 공개하지 않은 함수나 데이터 구조는 agent의 tool 목록에 들어가지 않습니다.

정답:
아니다. `listTools()`로 공개된 tool만 모델이 사용할 수 있다.

왜 이 문제가 필요한가:
MCP를 내부 코드 공유가 아니라 표준화된 capability 공개 방식으로 이해해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`MCPServer`는 `connect()`, `listTools()`, `callTool()`, `close()`를 가진 client-side 계약입니다. `getAllMcpTools()`는 MCP tool 정의를 OpenAI Agents SDK의 function tool wrapper로 바꿉니다. 이 예제는 `NoopTrace` 안에서 `getAllMcpTools()`를 호출합니다. SDK의 MCP tool 변환이 tracing span을 만들기 때문에, standalone 테스트에서도 trace context가 필요하기 때문입니다.

이 단계의 핵심 요약 3줄

- `listTools()`는 MCP tool schema를 돌려줍니다.
- `getAllMcpTools()`는 그 schema를 SDK function tool로 변환합니다.
- static filter는 현재 agent run에 노출할 tool surface를 좁힙니다.

### 이해 확인 문제
문제:
`createReadOnlyToolFilter()`가 `write_project_note`를 숨기는 위치는 raw tool 목록인가, function tool 변환 결과인가?

풀이:
raw tool 목록은 server가 제공하는 capability 원본입니다. filter는 `getAllMcpTools()`가 agent에게 줄 function tool 목록을 만들 때 적용됩니다.

정답:
function tool 변환 결과에서 숨긴다.

왜 이 문제가 필요한가:
서버가 가진 capability와 특정 agent run에서 허용된 capability를 구분하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`CatalogMcpServer`는 네트워크 없이 MCP server 계약을 보여주는 fake server입니다. 기본 tool은 `read_project_note`, `write_project_note`, `summarize_project_notes`입니다. `runOpenAiMcpToolDiscovery()`는 server를 연결하고 raw tools를 읽은 뒤 `Agent`와 `RunContext`를 만들고 `getAllMcpTools()`로 function tool 이름을 얻습니다. runner를 주입하면 실제 agent 실행까지 이어갈 수 있지만, 테스트는 discovery와 filtering만 검증합니다.

한 문장 요약:
이 파일은 MCP server가 공개한 tool schema가 OpenAI Agents SDK function tool로 변환되는 흐름을 보여줍니다.

### 이해 확인 문제
문제:
`rawToolNames`와 `functionToolNames`가 다를 수 있는 이유는 무엇인가?

풀이:
`rawToolNames`는 server가 공개한 전체 목록이고, `functionToolNames`는 filter와 SDK 변환을 거쳐 agent에게 노출된 목록입니다.

정답:
filter가 적용되면 function tool 목록이 더 좁아질 수 있기 때문이다.

왜 이 문제가 필요한가:
MCP discovery는 단순 목록 조회가 아니라 agent에게 안전하게 노출할 도구 집합을 고르는 과정이기도 하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

교재의 MCP 개념은 agent가 외부 시스템과 연결될 때 매번 custom integration을 만들지 않도록 표준 protocol을 둔다는 생각입니다. 이 파일에서는 그 생각이 `MCPServer`와 `getAllMcpTools()`로 나타납니다. server는 tool schema를 공개하고, SDK는 그 schema를 function tool wrapper로 바꿉니다. filter는 외부 capability를 모두 열지 않고 현재 목적에 맞는 tool만 노출하도록 돕습니다.

### 이해 확인 문제
문제:
MCP가 function calling보다 넓은 추상화라고 말할 수 있는 이유를 이 파일 기준으로 설명하라.

풀이:
function calling은 앱 안의 함수를 직접 등록하는 방식에 가깝습니다. 이 파일의 MCP server는 외부 server가 tool schema를 공개하고 SDK가 이를 발견해 function tool wrapper로 변환합니다.

정답:
MCP는 외부 server의 capability 발견, 변환, 호출, filtering까지 포함하기 때문이다.

왜 이 문제가 필요한가:
10장의 핵심인 MCP와 일반 tool calling의 차이를 코드 구조로 확인하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Agent`는 MCP server를 통해 외부 tool을 사용할 수 있습니다.
- 2단계에서 알아야 할 핵심: `getAllMcpTools()`가 MCP tool schema를 SDK function tool로 바꿉니다.
- 원문이 말하는 핵심: MCP는 외부 capability를 표준 방식으로 발견하고 호출하게 해 줍니다.
- 문제를 통해 확인해야 할 핵심: raw capability와 agent에게 허용된 tool surface는 다릅니다.
