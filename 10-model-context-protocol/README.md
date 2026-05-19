# 10 Model Context Protocol

이 단원은 agent가 외부 시스템, 데이터, 도구를 일관된 방식으로 발견하고 호출하기 위해 Model Context Protocol을 어떻게 사용하는지 배우는 단원입니다.

PDF 기준 범위:

- Chapter 10 시작: the Agentic Design Patterns book 167쪽
- Chapter 10 끝: the Agentic Design Patterns book 182쪽
- Chapter 11 시작: the Agentic Design Patterns book 183쪽

## 학습 순서

1. 먼저 MCP가 function calling보다 넓은 표준 연결 방식이라는 점을 이해합니다.
2. 그다음 MCP의 client-server 구조와 tools, resources, prompts의 책임을 구분합니다.
3. OpenAI Agents SDK에서 `MCPServer`, `MCPServerStdio`, `MCPServerStreamableHttp`, `getAllMcpTools()`가 각각 어떤 위치에 있는지 읽습니다.
4. 마지막으로 server lifecycle과 tool surface 제한이 agent 안전성에 왜 중요한지 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI MCP tool discovery 코드](./openai-mcp-tool-discovery.ts) / [설명](./docs/openai-mcp-tool-discovery-explanation.md)
- [OpenAI MCP stdio filesystem 코드](./openai-mcp-stdio-filesystem.ts) / [설명](./docs/openai-mcp-stdio-filesystem-explanation.md)
- [실제 stdio greeting MCP server 코드](./greeting-mcp-stdio-server.ts)
- [OpenAI MCP stdio greeting 코드](./openai-mcp-stdio-greeting.ts)
- [OpenAI MCP streamable HTTP greeting 코드](./openai-mcp-streamable-http-greeting.ts) / [설명](./docs/openai-mcp-streamable-http-greeting-explanation.md)
- [Chapter 10 학습 문제 30개](./docs/chapter-10-study-questions.md)

실행 기본값은 루트 `.env`의 `API_KEY`, `BASE_URL`, `MODEL`을 사용합니다. `BASE_URL`과 `MODEL`이 없으면 GLM 학습용 기본값을 사용합니다.

학습을 위해 OpenAI 예제들은 GLM 실행 준비 코드를 각 파일 안에 반복해서 둡니다. 따라서 한 파일만 열어도 `.env` 읽기, `OpenAIProvider`, `Runner`, MCP server 연결, 출력 문자열화, CLI 실행 보호 흐름을 함께 볼 수 있습니다. stdio greeting 예제는 local process로 직접 실행되는 MCP server이고, Streamable HTTP greeting 예제는 URL endpoint 뒤의 MCP server를 소비하는 흐름입니다.

## 단원 핵심

- MCP는 LLM-powered application이 외부 tool과 resource를 표준 방식으로 발견하고 호출하게 해 주는 client-server protocol입니다.
- function calling은 앱 안에 미리 정의한 함수를 직접 노출하는 방식이고, MCP는 재사용 가능한 server가 capability를 공개하는 방식입니다.
- `MCPServerStdio`는 local process 기반 server에 연결하고, `MCPServerStreamableHttp`는 HTTP endpoint 기반 server에 연결합니다.
- `getAllMcpTools()`는 MCP server의 tool schema를 OpenAI Agents SDK function tool wrapper로 변환합니다.
- agent에게 모든 capability를 열어 두지 말고 filter, allowed tools, lifecycle 정리로 tool surface를 좁혀야 합니다.
