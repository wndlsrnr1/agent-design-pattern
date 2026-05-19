# 15 Inter-Agent Communication (A2A)

이 단원은 서로 다른 프레임워크나 실행 환경에 있는 agent가 Agent Card, task, artifact, streaming update, security metadata를 통해 어떻게 협업하는지 배우는 단원입니다.

PDF 기준 범위:

- Chapter 15 시작: the Agentic Design Patterns book 231쪽
- Chapter 15 끝: the Agentic Design Patterns book 245쪽
- Chapter 16 시작: the Agentic Design Patterns book 246쪽

## 학습 순서

1. 먼저 Agent Card가 remote agent의 이름, URL, capability, skill, 인증 방식을 어떻게 공개하는지 읽습니다.
2. 그다음 JSON-RPC 스타일 task request/response에서 message part, task state, artifact가 어떤 역할을 하는지 확인합니다.
3. long-running task를 위해 streaming update가 status와 artifact delta를 순서 있게 전달하는 방식을 읽습니다.
4. 마지막으로 secure delegation에서 credential 원문을 모델 입력과 결과에서 제거하고 audit log를 남기는 경계를 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI A2A Agent Card discovery 코드](./openai-a2a-agent-card-discovery.ts) / [설명](./docs/openai-a2a-agent-card-discovery-explanation.md)
- [OpenAI A2A task request/response 코드](./openai-a2a-task_response.ts) / [설명](./docs/openai-a2a-task_response-explanation.md)
- [OpenAI A2A streaming updates 코드](./openai-a2a-streaming-updates.ts) / [설명](./docs/openai-a2a-streaming-updates-explanation.md)
- [OpenAI A2A secure delegation 코드](./openai-a2a-secure-delegation.ts) / [설명](./docs/openai-a2a-secure-delegation-explanation.md)
- [Chapter 15 학습 문제 30개](./docs/chapter-15-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- Agent Card는 remote agent의 공개 계약이며 내부 prompt나 tool 구현을 노출하지 않습니다.
- A2A task는 `submitted`, `working`, `completed`, `failed` 같은 상태와 artifact를 가진 작업 단위입니다.
- streaming update는 polling 없이 status와 partial artifact를 순서대로 받을 수 있게 합니다.
- credential 원문은 Agent Card, model prompt, result object에 넣지 않고 transport boundary에서 다룹니다.
- 이 장의 예제는 실제 HTTP 서버, 외부 A2A SDK, 모델 호출 없이 fake client와 fake runner로 검증할 수 있습니다.
