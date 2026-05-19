# 08 Memory Management

이 단원은 agent가 현재 대화의 맥락과 과거 상호작용의 지식을 어떻게 기억하고 다시 사용하는지 배우는 단원입니다.

PDF 기준 범위:

- Chapter 8 시작: the Agentic Design Patterns book 132쪽
- Chapter 8 끝: the Agentic Design Patterns book 153쪽
- Chapter 9 시작: the Agentic Design Patterns book 154쪽

## 학습 순서

1. 먼저 short-term memory와 long-term memory의 차이를 이해합니다.
2. 그다음 Session, State, MemoryService가 각각 어떤 책임을 갖는지 구분합니다.
3. ADK의 `output_key`, `state_delta`, `MemoryService` 개념을 OpenAI TypeScript 코드에서 어떻게 명시적으로 표현하는지 읽습니다.
4. 마지막으로 procedural memory가 agent instructions를 갱신해 다음 행동을 바꾸는 흐름을 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI session memory 코드](./openai-session-memory.ts) / [설명](./docs/openai-session-memory-explanation.md)
- [OpenAI state scratchpad 코드](./openai-state-scratchpad.ts) / [설명](./docs/openai-state-scratchpad-explanation.md)
- [OpenAI long-term memory 코드](./openai-long-term-memory.ts) / [설명](./docs/openai-long-term-memory-explanation.md)
- [OpenAI procedural memory 코드](./openai-procedural-memory.ts) / [설명](./docs/openai-procedural-memory-explanation.md)
- [Chapter 8 학습 문제 30개](./docs/chapter-8-study-questions.md)

실행 기본값은 루트 `.env`의 `API_KEY`, `BASE_URL`, `MODEL`을 사용합니다. `BASE_URL`과 `MODEL`이 없으면 GLM 학습용 기본값을 사용합니다.

학습을 위해 OpenAI 예제 4개는 GLM 실행 준비 코드를 각 파일 안에 반복해서 둡니다. 따라서 한 파일만 열어도 `.env` 읽기, `OpenAIProvider`, `Runner`, 출력 문자열화, CLI 실행 보호 흐름을 함께 볼 수 있습니다.

## 단원 핵심

- short-term memory는 현재 session의 최근 conversation history입니다.
- state는 현재 session 안에서 작업 진행, 선호, 임시 flag를 담는 scratchpad입니다.
- long-term memory는 session 밖에 남는 검색 가능한 지식 저장소입니다.
- procedural memory는 agent가 앞으로 어떻게 행동할지 정하는 instructions와 규칙입니다.
- 중요한 것은 메모리를 저장하는 일뿐 아니라, 필요한 순간에 검색해 현재 context로 다시 넣는 일입니다.
