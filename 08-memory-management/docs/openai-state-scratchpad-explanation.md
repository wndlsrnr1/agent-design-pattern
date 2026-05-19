# OpenAI State Scratchpad 코드 설명

확인한 범위: `08-memory-management/openai-state-scratchpad.ts`의 `MemoryState`, `StateScratchpadRunContext`, `LoginStateDelta`, `applyLoginStateDelta`, `createLogUserLoginTool`, `runOpenAiStateScratchpad`입니다. 이 코드는 PDF 137-141쪽의 State, `output_key`, `state_delta` 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent<TContext>`는 agent 실행 중 tool이 접근할 수 있는 context 타입을 가질 수 있습니다. `Runner.run(agent, input, { context })`로 넘긴 context는 TypeScript 실행 환경 안에 있는 로컬 객체입니다. 모델에게 자동으로 보이는 prompt가 아니라, tool handler가 읽고 바꿀 수 있는 작업 데이터입니다.

또한 `tool()`은 모델이 호출할 수 있는 도구의 이름, 설명, parameters schema, execute 함수를 묶습니다. execute 함수는 `RunContext<TContext>`를 통해 run context에 접근할 수 있습니다. 그래서 OpenAI Agents SDK에서 state scratchpad를 만들 때는 "모델이 보는 입력"과 "tool이 보는 local state"를 분리해서 생각해야 합니다.

이 단계의 핵심 요약 3줄

- `Agent<TContext>`는 tool 실행 context의 타입을 명시할 수 있습니다.
- `Runner.run(..., { context })`의 context는 로컬 실행 데이터입니다.
- 모델이 state를 보려면 input이나 tool result로 명시적으로 전달해야 합니다.

### 이해 확인 문제
문제:
`context.state`에 `"user:login_count"`가 들어 있으면 모델이 그 값을 prompt에서 자동으로 볼 수 있나요?

풀이:
context는 tool handler를 위한 로컬 객체입니다. 모델에게 보이려면 해당 값을 input에 쓰거나 tool 결과로 반환해야 합니다.

정답:
자동으로 볼 수 없습니다.

왜 이 문제가 필요한가:
local state와 model-visible input을 구분해야 OpenAI SDK의 state scratchpad 구조를 오해하지 않기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

원문은 ADK의 `session.state`를 key-value scratchpad로 설명합니다. final response를 저장하는 간단한 경로는 `output_key`, tool이나 event가 복잡한 상태 변화를 기록하는 경로는 `ToolContext.state`나 `state_delta`입니다.

이 OpenAI 예제에는 ADK의 `output_key`가 그대로 없으므로, 같은 책임을 명시적인 TypeScript 코드로 표현합니다. `MemoryState`는 session state 모양을 드러내고, `createLogUserLoginTool()`은 zod parameters와 typed context를 사용해 login 관련 state delta를 반영합니다. `runOpenAiStateScratchpad()`는 agent의 `finalOutput`을 받은 뒤 `state.last_greeting`에 직접 저장해 output_key에 해당하는 흐름을 보여줍니다.

이 단계의 핵심 요약 3줄

- ADK의 state는 key-value scratchpad입니다.
- OpenAI 예제에서는 `MemoryState`와 typed tool context가 scratchpad 역할을 합니다.
- tool state delta와 final output 저장은 서로 다른 갱신 경로입니다.

### 이해 확인 문제
문제:
`last_greeting` 저장과 `"user:login_count"` 증가는 왜 같은 책임이 아닌가요?

풀이:
`last_greeting`은 agent 최종 출력 텍스트를 state에 보존하는 일입니다. `"user:login_count"`는 login tool이 실행되며 사용자의 활동 상태를 기록하는 일입니다.

정답:
하나는 final output 저장이고, 다른 하나는 tool 기반 state delta입니다.

왜 이 문제가 필요한가:
ADK의 `output_key`와 `state_delta`가 OpenAI 예제에서 어떻게 분리되어 표현되는지 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`MemoryState`는 `"user:login_count"`, `task_status`, `last_greeting`, `"user:last_login_ts"`, `"temp:validation_needed"`를 가집니다. `user:`와 `temp:` prefix를 타입에 직접 드러내 원문의 state key scope 감각을 학습자가 볼 수 있게 합니다.

`applyLoginStateDelta(state, now): LoginStateDelta`는 login 횟수를 늘리고, 작업 상태를 `"active"`로 바꾸며, timestamp와 임시 검증 flag를 기록합니다. 전체 state를 반환하지 않고 이번 tool 실행으로 바뀐 값 묶음인 `LoginStateDelta`를 반환하므로 변경 추적이 분명합니다.

`createLogUserLoginTool()`은 `tool()`과 zod schema로 `log_user_login` tool을 만들고, execute 함수에서 `RunContext<StateScratchpadRunContext>`의 state를 갱신합니다. `runOpenAiStateScratchpad(options): Promise<StateScratchpadResult>`는 `StateScratchpadAgent`를 실행하고, final greeting을 `state.last_greeting`에 저장한 뒤 최종 state와 delta를 반환합니다.

한 문장 요약:
이 파일은 ADK의 state scratchpad, `output_key`, `state_delta`를 OpenAI Agents SDK의 typed context, tool, 명시적 state update로 표현합니다.

### 이해 확인 문제
문제:
`applyLoginStateDelta()`가 반환하는 값은 전체 state인가요, 이번 변화 묶음인가요?

풀이:
함수 이름과 반환 타입이 `LoginStateDelta`이고, login tool이 바꾼 key만 담습니다. 전체 state는 별도의 `state` 객체에 유지됩니다.

정답:
이번 변화 묶음입니다.

왜 이 문제가 필요한가:
state 전체와 state delta를 구분해야 tool 기반 상태 변경을 정확히 추적할 수 있습니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

8장의 state scratchpad는 대화 history와 다릅니다. history가 user와 assistant가 주고받은 message 목록이라면, state는 workflow가 다음 판단을 위해 보관하는 key-value 작업 상태입니다. OpenAI Agents SDK에서는 이 state를 `Runner.run()`의 typed context와 tool execute 함수로 연결합니다.

이 파일의 모양은 일부러 숨김이 적습니다. login tool은 context 안의 `MemoryState`를 바꾸고 `LoginStateDelta`를 반환합니다. agent 실행의 `finalOutput`은 곧바로 state가 되지 않으므로 `state.last_greeting`에 따로 저장합니다. 이렇게 나누면 학습자는 "tool이 만든 상태 변화"와 "모델 최종 출력을 state에 보존하는 단계"를 분리해서 볼 수 있습니다.

### 이해 확인 문제
문제:
runner가 `finalOutput`을 반환했는데도 `state.last_greeting = greeting`을 따로 하는 이유는 무엇인가요?

풀이:
`finalOutput`은 이번 실행의 반환값이고, state는 다음 workflow 단계가 다시 읽을 저장소입니다. 저장소에 남기려면 명시적인 대입이 필요합니다.

정답:
final output을 이후 단계에서 쓸 state로 보존하기 위해서입니다.

왜 이 문제가 필요한가:
모델 출력이 state에 자동 저장된다고 오해하지 않도록 하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `context`는 tool이 쓰는 로컬 실행 데이터이고 모델 입력과 다릅니다.
- 2단계에서 알아야 할 핵심: OpenAI 예제는 ADK state update를 `MemoryState`, `tool()`, typed context로 보여줍니다.
- 원문이 말하는 핵심: state는 `output_key`나 `state_delta`처럼 추적 가능한 경로로 갱신해야 합니다.
- 문제를 통해 확인해야 할 핵심: tool delta와 final output 저장은 서로 다릅니다.
