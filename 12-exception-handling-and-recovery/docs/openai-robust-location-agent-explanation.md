# OpenAI Robust Location Agent 코드 설명

확인한 범위: `12-exception-handling-and-recovery/openai-robust-location-agent.ts`의 `buildRobustLocationAgents()`, `runRobustLocationAgent()`, `RobustLocationState`, `LocationLookupProvider`입니다. 이 코드는 Google ADK의 `Agent`, `SequentialAgent` 기반 위치 조회 fallback 예제를 OpenAI Agents SDK TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 이름, instructions, model, tools를 가진 실행 단위입니다. `Runner.run(agent, input)`은 해당 agent를 실행하고 `finalOutput`을 반환합니다. 중요한 점은 `Runner.run()` 결과나 TypeScript local state가 다음 agent에게 자동 전달되지 않는다는 것입니다.

이 예제는 ADK `SequentialAgent`가 하던 순차 실행을 `Runner.run()` 세 번으로 명시합니다. `primary_handler`, `fallback_handler`, `response_agent`는 원본 이름과 역할을 유지하고, 실행 순서는 TypeScript workflow가 직접 관리합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 한 specialist의 역할 정의입니다.
- `Runner.run()`은 한 agent 실행의 경계입니다.
- 여러 agent를 순서대로 실행하려면 workflow code가 결과와 state를 다음 입력에 넣어야 합니다.

### 이해 확인 문제
문제:
OpenAI Agents SDK에서 `primary_handler`와 `fallback_handler`를 같은 파일에 정의하면 primary 결과가 fallback으로 자동 전달되나요?

풀이:
아닙니다. 두 agent 정의는 실행 순서나 state 전달을 자동으로 만들지 않습니다.

정답:
자동 전달되지 않습니다. `runRobustLocationAgent()`가 `Runner.run()` 순서와 input을 직접 구성해야 합니다.

왜 이 문제가 필요한가:
ADK `SequentialAgent`를 OpenAI Agents SDK로 옮길 때, 순차 흐름이 SDK 객체가 아니라 orchestration code에 있다는 점을 확인하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

원본 코드에서 핵심 state는 `state["primary_location_failed"]`와 `state["location_result"]`입니다. 이 예제에서는 이를 `RobustLocationState` 타입으로 표현합니다. tool 실행 중에는 `RunContext`의 `context.state`를 통해 값을 읽고 씁니다. response agent가 state를 설명해야 할 때는 state JSON을 `Runner.run()` input에 넣어 모델에게 보여 줍니다.

`LocationLookupProvider`는 실제 위치 API 대신 주입 가능한 조회 boundary입니다. 테스트에서는 fake provider가 primary 실패와 fallback 성공을 만들고, 실제 실행에서는 기본 provider가 간단한 학습용 값을 반환합니다.

이 단계의 핵심 요약 3줄

- local state는 TypeScript runtime이 소유합니다.
- tool은 `RunContext`를 통해 local state를 갱신합니다.
- 모델이 state 내용을 읽어야 하면 `Runner.run()` input에 명시해야 합니다.

### 이해 확인 문제
문제:
`state.location_result`를 TypeScript 객체에 저장했는데 response agent input에 넣지 않으면 어떤 문제가 생기나요?

풀이:
모델은 TypeScript 객체를 자동으로 볼 수 없습니다.

정답:
response agent가 위치 결과를 근거로 답할 수 없습니다.

왜 이 문제가 필요한가:
local state와 model-visible context를 구분해야 fallback workflow를 안정적으로 만들 수 있기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildRobustLocationAgents()`는 원본처럼 세 agent를 만듭니다. `primary_handler`는 `get_precise_location_info` tool을 가지고 정확한 주소 조회를 담당합니다. 실패하면 `primary_location_failed`를 `true`로 바꾸고 오류 메시지를 state에 남깁니다.

`fallback_handler`는 `state["primary_location_failed"]`가 `true`일 때만 `get_general_area_info` tool로 일반 지역 정보를 조회합니다. `response_agent`는 tool이 없고, 마지막 state를 읽어 사용자가 이해할 수 있는 최종 문장을 만듭니다.

한 문장 요약:
정확한 위치 조회가 실패하면 state에 실패를 기록하고, city 기반 fallback 조회 후 response agent가 최종 안내를 만드는 순차 recovery 예제입니다.

### 이해 확인 문제
문제:
이 예제에서 fallback 조회가 실행되어야 하는 조건은 무엇인가요?

풀이:
primary precise lookup이 실패해 `state["primary_location_failed"]`가 `true`가 되어야 합니다.

정답:
`state.primary_location_failed === true`일 때입니다.

왜 이 문제가 필요한가:
fallback은 항상 실행되는 두 번째 조회가 아니라 실패 상태에 반응하는 recovery branch이기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 exception handling을 모델의 사과 문장에 맡기지 않습니다. 먼저 primary tool boundary가 실패를 구조화해 state에 남깁니다. 그 다음 fallback agent는 그 state를 읽고 필요한 경우 일반 지역 정보를 조회합니다. 마지막 response agent는 최종 state를 model-visible input으로 받아 사용자에게 짧고 명확하게 설명합니다.

OpenAI Agents SDK 관점에서 이 구조는 세 가지 경계를 분리합니다. `Agent`는 specialist 역할을 담고, `tool()`은 외부 능력을 agent loop에 연결하며, `runRobustLocationAgent()`는 순차 실행과 state 전달을 소유합니다. 이 분리 덕분에 테스트는 실제 위치 API나 실제 모델 호출 없이 agent 이름, tool 연결, fallback 여부, 최종 응답 검증을 안정적으로 확인할 수 있습니다.

### 이해 확인 문제
문제:
fake `LocationLookupProvider`와 fake `AgentRunner`를 테스트에 넣으면 무엇을 검증할 수 있나요?

풀이:
외부 위치 API와 모델 응답 품질에 의존하지 않고 workflow 배선 자체를 검사할 수 있습니다.

정답:
primary 실패, fallback 호출, state 갱신, 최종 응답 검증을 네트워크 없이 테스트할 수 있습니다.

왜 이 문제가 필요한가:
exception recovery pattern은 외부 서비스 품질보다 실패를 다루는 구조가 먼저 안정적이어야 하기 때문입니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: OpenAI Agents SDK의 여러 agent는 workflow code가 순서대로 실행해야 합니다.
- 2단계에서 알아야 할 핵심: local state는 `context`, model-visible state는 `Runner.run()` input으로 전달합니다.
- 원문이 말하는 핵심: primary 실패를 확인한 뒤 fallback을 실행하고 최종 응답을 분리합니다.
- 문제를 통해 확인해야 할 핵심: 실패 상태, fallback 결과, 최종 사용자 응답이 각각 관찰 가능해야 합니다.
