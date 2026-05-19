# OpenAI Session Memory 코드 설명

확인한 범위: `08-memory-management/openai-session-memory.ts`의 `SessionMemoryRouting`, `SessionMemoryResult`, `SessionRunOptions`, `buildRecentHistorySessionInputCallback`, `runOpenAiSessionMemory`입니다. 이 코드는 PDF 132-137쪽의 Session과 short-term memory 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 이름, instructions, model 같은 실행 규칙을 담습니다. 하지만 `Agent` 자체가 대화 기록을 계속 기억하는 저장소는 아닙니다. 실제 실행은 `Runner.run(agent, input, options)`가 맡고, 이 호출의 결과로 `finalOutput`이 나옵니다.

대화 기록을 이어가려면 `Runner.run()`의 options에 `Session`을 연결해야 합니다. 같은 session을 다시 넘기면 SDK는 같은 conversation thread의 history를 기준으로 다음 입력을 구성할 수 있습니다. 그래서 short-term memory를 이해하려면 먼저 `Agent`와 `Runner.run()`의 역할, 그리고 session이 agent 밖에 놓인 실행 옵션이라는 점을 구분해야 합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 실행 규칙이고, `Runner.run()`은 실제 agent loop를 시작합니다.
- `finalOutput`은 이번 실행의 최종 결과이지 history 저장소가 아닙니다.
- 대화 history는 같은 `Session`을 `Runner.run()`에 넘길 때 이어집니다.

### 이해 확인 문제
문제:
같은 `Agent` 인스턴스를 두 번 실행하면 첫 번째 user message가 두 번째 실행에 자동으로 포함될까요?

풀이:
`Agent`는 instructions와 model 설정을 담지만 conversation history를 저장하지 않습니다. 이전 message를 다음 실행에 포함하려면 같은 `Session`을 `Runner.run()` options에 넘겨야 합니다.

정답:
자동으로 포함되지 않습니다. 같은 `Session`을 명시적으로 넘겨야 합니다.

왜 이 문제가 필요한가:
short-term memory가 agent 정의가 아니라 session wiring에서 생긴다는 점을 확인하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일의 핵심 SDK 개념은 `MemorySession`과 `sessionInputCallback`입니다. `MemorySession`은 OpenAI Agents SDK가 제공하는 in-memory `Session` 구현체이고, `AgentInputItem`은 user message, assistant output 같은 history item의 공통 형태입니다.

`sessionInputCallback`은 저장된 history와 새 입력을 받아 이번 모델 호출에 넣을 item 목록을 반환합니다. 이 예제의 `buildRecentHistorySessionInputCallback(historyLimit)`은 오래된 history를 줄이되 새 입력은 보존합니다. GLM-compatible Chat Completions 설정은 `createGlmRunner()`가 담당하고, 테스트에서는 같은 계약을 가진 fake `AgentRunner`를 넣어 네트워크 없이 session 재사용을 검증합니다.

이 단계의 핵심 요약 3줄

- `MemorySession`은 한 conversation thread의 history 저장소입니다.
- `sessionInputCallback`은 이번 model call에 포함할 history를 고릅니다.
- history trimming을 해도 새 입력은 반드시 보존해야 합니다.

### 이해 확인 문제
문제:
`sessionInputCallback`이 오래된 history뿐 아니라 현재 `newItems`까지 버리면 어떤 문제가 생기나요?

풀이:
모델은 현재 사용자가 무엇을 요청했는지 보지 못합니다. history를 줄이더라도 현재 turn의 입력은 이번 실행의 핵심 입력입니다.

정답:
현재 요청이 모델 입력에서 사라져 올바른 답변을 만들 수 없습니다.

왜 이 문제가 필요한가:
context window를 관리할 때도 현재 입력 보존이 session callback의 기본 계약임을 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`SessionRunOptions`는 prompts, runtimeConfig, runner, session, routing, historyLimit, sessionInputCallback을 받습니다. 이 옵션 덕분에 실제 실행에서는 `createGlmRunner()`와 `MemorySession`을 쓰고, 테스트에서는 fake runner와 test session을 넣을 수 있습니다.

`runOpenAiSessionMemory(options): Promise<SessionMemoryResult>`는 `ShortTermMemoryAgent`를 만들고 각 prompt마다 같은 `session`을 `runner.run()`에 넘깁니다. callback을 따로 주지 않으면 `buildRecentHistorySessionInputCallback(historyLimit)`으로 최근 history만 남기는 기본 callback을 만듭니다. 각 실행의 `finalOutput`은 `toTextOutput()`으로 문자열화되어 `turns`에 쌓이고, 마지막에는 `session.getItems()`로 저장된 item 수를 확인해 `persistedItemCount`로 반환합니다.

`SessionMemoryRouting`은 appName, userId, sessionId를 분리해 같은 앱 안에서도 어떤 사용자의 어떤 thread인지 드러냅니다. 이 routing 정보는 ADK의 app/user/session 구분을 OpenAI 예제에서 읽히는 TypeScript 타입으로 옮긴 부분입니다.

한 문장 요약:
같은 `MemorySession`을 여러 `Runner.run()` 호출에 재사용하고, `sessionInputCallback`으로 최근 history만 모델 입력에 남기는 short-term memory 예제입니다.

### 이해 확인 문제
문제:
이 예제에서 대화가 이어지려면 prompt마다 무엇을 같은 객체로 넘겨야 하나요?

풀이:
새 `MemorySession`을 매번 만들면 각 run이 다른 thread처럼 분리됩니다. 같은 thread로 이어가려면 같은 session 객체를 재사용해야 합니다.

정답:
같은 `Session` 또는 `MemorySession` 객체입니다.

왜 이 문제가 필요한가:
session memory의 핵심이 agent 생성이 아니라 session 재사용이라는 점을 코드 수준에서 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

8장의 short-term memory는 현재 대화의 최근 맥락을 다음 추론에 다시 넣는 능력입니다. OpenAI Agents SDK에서는 이 능력이 `Agent` 안에 감춰져 있지 않고, `Runner.run()` 호출의 `session`과 `sessionInputCallback` 옵션으로 드러납니다. 따라서 이 파일은 agent, runner, session, callback을 분리해서 보여줍니다.

이 구조를 이해하면 "agent가 기억한다"라는 표현을 더 정확히 볼 수 있습니다. 기억은 agent 객체가 혼자 보유하는 마법 같은 상태가 아니라, session에 저장된 `AgentInputItem`을 다음 모델 호출에 다시 포함시키는 workflow입니다. 동시에 context window가 있으므로 저장된 모든 history를 무조건 넣지 않고, callback으로 이번 호출에 필요한 최근 history와 새 입력을 선택합니다.

### 이해 확인 문제
문제:
`historyLimit`을 너무 크게 잡으면 어떤 tradeoff가 생기나요?

풀이:
더 많은 과거 맥락을 볼 수 있지만, 모델 입력이 길어지고 context window와 비용 부담이 커집니다.

정답:
맥락 보존은 좋아지지만 입력 길이, 비용, 처리 부담이 커집니다.

왜 이 문제가 필요한가:
memory management가 단순 저장이 아니라 이번 run에 넣을 context를 선택하는 문제임을 이해하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Agent`는 규칙이고 대화 기록은 `Session`이 맡습니다.
- 2단계에서 알아야 할 핵심: `MemorySession`은 저장소이고 `sessionInputCallback`은 입력 필터입니다.
- 원문이 말하는 핵심: Session은 chat thread의 history를 관리하는 short-term memory입니다.
- 문제를 통해 확인해야 할 핵심: 같은 session 재사용과 새 입력 보존이 가장 중요합니다.
