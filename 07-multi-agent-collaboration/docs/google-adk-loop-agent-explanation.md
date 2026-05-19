# Google ADK LoopAgent Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 123-124쪽의 Google ADK `LoopAgent` 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드를 이해하려면 먼저 "반복"과 "종료 조건"을 알아야 합니다. 반복은 같은 절차를 여러 번 실행하는 것입니다. 예를 들어 물이 끓을 때까지 1분마다 온도를 확인하는 일을 생각하면 됩니다. 계속 확인하되, 온도가 목표에 도달하면 멈춥니다.

프로그램에서도 반복은 항상 멈출 조건이 있어야 안전합니다. 조건이 없으면 끝없이 실행될 수 있습니다. 이 예시에서는 `status`라는 상태값이 `"completed"`인지 확인하고, 완료 상태라면 loop를 멈추는 신호를 냅니다.

또 하나 필요한 개념은 state입니다. state는 실행 중 바뀌는 현재 상황의 기록입니다. 여기서는 session state 안의 `status` 값이 현재 작업이 끝났는지 아닌지를 알려줍니다. 초보자가 헷갈리기 쉬운 점은 "agent가 말로 completed라고 출력하는 것"과 "session state에 status를 completed로 설정하는 것"이 다르다는 점입니다. 코드의 조건 검사는 state 값을 기준으로 합니다.

이 단계의 핵심 요약 3줄

- 반복은 같은 절차를 여러 번 실행하는 것입니다.
- 안전한 반복에는 종료 조건이 필요합니다.
- state는 실행 중 현재 상황을 저장하는 공간입니다.

### 이해 확인 문제
문제:
어떤 작업을 "완료될 때까지 반복"하려면 최소한 무엇이 필요할까요?

풀이:
1. 반복할 작업이 필요합니다.
2. 완료 여부를 확인할 기준이 필요합니다.
3. 완료되면 멈추는 신호가 필요합니다.

정답:
반복할 작업, 완료 여부를 나타내는 상태, 종료 조건이 필요합니다.

왜 이 문제가 필요한가:
LoopAgent 예시는 처리 단계와 조건 검사 단계를 반복하면서 종료 조건을 확인합니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

Google ADK의 `LoopAgent`는 하위 agent들을 반복 실행하는 orchestration agent입니다. PDF 설명에 따르면 `StatusPoller`라는 LoopAgent는 `ProcessingStep`과 `ConditionChecker`를 순서대로 실행하고, 최대 10번까지 반복합니다. 이때 `ConditionChecker`가 완료 상태를 발견하면 loop를 중단하도록 escalate event를 발생시킵니다.

`EventActions(escalate=True)`는 단순 출력이 아니라 orchestration에 영향을 주는 신호입니다. 본문 설명 기준으로는 condition이 충족됐을 때 loop를 종료하기 위해 escalate합니다. 반대로 condition이 충족되지 않으면 단순 content event를 yield해 loop가 계속됩니다.

이 예시에서 LLM agent와 custom agent의 역할은 다릅니다. `process_step`은 `LlmAgent`로, 어떤 작업을 수행하고 마지막 step이면 session state의 `status`를 `"completed"`로 설정하라는 instruction을 가집니다. `ConditionChecker`는 `BaseAgent`를 상속한 custom agent로, state를 읽어 완료 여부를 판단합니다.

이 단계의 핵심 요약 3줄

- `LoopAgent`는 하위 agent들을 반복 실행합니다.
- `ConditionChecker`는 session state를 읽고 loop 종료 여부를 판단합니다.
- `EventActions(escalate=True)`는 반복을 멈추게 하는 신호로 사용됩니다.

### 이해 확인 문제
문제:
LoopAgent에서 `max_iterations=10`은 어떤 안전장치인가요?

풀이:
1. 완료 조건이 늦게 충족되거나 충족되지 않을 수 있습니다.
2. 반복 횟수 제한이 없으면 계속 실행될 수 있습니다.
3. `max_iterations=10`은 최대 반복 횟수를 제한합니다.

정답:
loop가 무한히 돌지 않도록 최대 10번까지만 반복하게 하는 안전장치입니다.

왜 이 문제가 필요한가:
반복 workflow를 이해할 때 종료 조건과 반복 제한을 함께 봐야 합니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 123-124쪽의 LoopAgent 예시 전체입니다. 확인한 코드 블록은 imports, `ConditionChecker` class, `_run_async_impl`, state 조회, 완료 여부 분기, `process_step`, `poller = LoopAgent(...)`, 반복 동작 주석입니다.

먼저 import 블록은 비동기 실행과 ADK agent, event 관련 요소를 가져옵니다. `asyncio`는 비동기 실행을 위한 표준 모듈입니다. 이 코드 조각에서는 직접 실행부가 보이지 않지만, 비동기 agent workflow와 관련된 맥락을 보여줍니다. `LoopAgent`, `LlmAgent`, `BaseAgent`는 agent 종류이고, `Event`, `EventActions`는 실행 중 발생하는 출력과 제어 신호를 표현합니다.

`ConditionChecker`는 `BaseAgent`를 상속한 custom agent입니다. name은 `"ConditionChecker"`이고 description은 process가 complete인지 확인하고 loop stop을 signal한다고 설명합니다. `_run_async_impl`은 실제 동작을 정의합니다.

이 함수 안에서 `status = context.session.state.get("status", "pending")`를 실행합니다. session state에 `"status"`가 있으면 그 값을 읽고, 없으면 기본값으로 `"pending"`을 사용합니다. 그다음 `is_done = (status == "completed")`로 완료 여부를 Boolean 값으로 만듭니다.

분기는 단순하지만 중요합니다. `is_done`이 참이면 `yield Event(author=self.name, actions=EventActions(escalate=True))`를 실행합니다. 확인된 동작은 완료 상태일 때 escalate action이 담긴 event를 내보내는 것입니다. PDF 설명은 이 escalate가 loop 종료를 위한 신호라고 설명합니다.

`is_done`이 거짓이면 `yield Event(author=self.name, content="Condition not met, continuing loop.")`를 실행합니다. 즉 아직 완료되지 않았다는 event를 내보내고 loop는 계속될 수 있습니다.

`process_step`은 `LlmAgent`입니다. 이름은 `"ProcessingStep"`, 모델은 `"gemini-2.0-flash-exp"`입니다. instruction은 longer process의 한 단계로 작업을 수행하고, final step이면 session state의 `status`를 `"completed"`로 설정하라고 안내합니다. 확인된 코드상 실제 state 변경은 instruction에 맡겨져 있고, Python 코드가 직접 state를 바꾸는 부분은 보이지 않습니다.

`poller = LoopAgent(...)`는 반복 실행을 담당하는 agent를 만듭니다. 이름은 `"StatusPoller"`이고, `max_iterations=10`입니다. `sub_agents`에는 `process_step`과 `ConditionChecker()`가 들어갑니다. PDF 설명과 주석에 따르면 poller는 `process_step`을 실행하고 이어서 `ConditionChecker`를 실행하는 순서를 반복합니다. 반복은 `status`가 `"completed"`가 되거나 10번을 채울 때까지 이어집니다.

한 문장 요약:
이 코드는 작업 수행 agent와 상태 확인 agent를 LoopAgent 안에 넣어, session state가 completed가 될 때까지 최대 10번 반복하는 workflow를 구성합니다.

### 이해 확인 문제
문제:
처음 session state에 `status`가 없으면 `ConditionChecker`는 어떤 값으로 판단을 시작하나요?

풀이:
1. 코드는 `context.session.state.get("status", "pending")`를 사용합니다.
2. key가 없으면 두 번째 인자인 `"pending"`이 반환됩니다.
3. `"pending"`은 `"completed"`와 다르므로 완료 상태가 아닙니다.

정답:
`"pending"`으로 판단을 시작합니다.

왜 이 문제가 필요한가:
기본값이 있어야 상태가 아직 설정되지 않은 초기 반복도 안전하게 처리된다는 점을 이해할 수 있습니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음에는 `LoopAgent`, `EventActions`, `AsyncGenerator`, session state가 함께 나와서 복잡해 보입니다. 하지만 실제 구조는 "작업을 한 번 해보고, 끝났는지 확인하고, 아직이면 다시 반복한다"입니다.

기초적으로는 반복과 조건 검사가 핵심입니다. Google ADK 배경에서는 `LoopAgent`가 반복 실행을 맡고, `LlmAgent`인 `ProcessingStep`이 실제 처리 단계를 수행하며, custom agent인 `ConditionChecker`가 state를 읽어 종료 여부를 판단합니다. 이 둘을 하나의 LoopAgent 아래에 넣으면 반복 가능한 agent workflow가 됩니다.

데이터는 session state의 `status`로 흐릅니다. `ProcessingStep`은 instruction상 final step이면 `status`를 `"completed"`로 설정해야 합니다. 이후 `ConditionChecker`가 같은 state에서 `status`를 읽습니다. 값이 `"completed"`이면 escalate event를 yield해 loop 종료를 요청합니다. 값이 없거나 `"completed"`가 아니면 "조건이 충족되지 않았다"는 event를 내고 반복이 계속됩니다.

만약 `ProcessingStep`이 끝까지 status를 completed로 만들지 못하면 `max_iterations=10`이 반복 상한이 됩니다. 반대로 첫 번째 반복에서 status가 completed가 되면 ConditionChecker가 바로 escalate할 수 있습니다. 이 코드는 Chapter 7의 multi-agent collaboration 중 반복적 coordination을 보여주며, "LLM agent가 일을 하고 custom agent가 상태를 검사하는 역할 분리"로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 workflow에서 `ProcessingStep`과 `ConditionChecker`의 역할을 각각 한 줄로 쓰세요.

풀이:
1. `ProcessingStep`은 LLM agent로 작업을 수행합니다.
2. `ConditionChecker`는 custom agent로 state를 확인합니다.
3. 둘이 함께 반복 실행의 작업 단계와 판단 단계를 나눕니다.

정답:
`ProcessingStep`은 작업 수행, `ConditionChecker`는 완료 상태 확인과 loop 종료 신호 생성을 담당합니다.

왜 이 문제가 필요한가:
LoopAgent 구조는 하위 agent들의 역할 분리가 핵심이기 때문입니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: 반복에는 종료 조건과 상태값이 필요합니다.
- 2단계에서 알아야 할 핵심: `LoopAgent`는 하위 agent를 반복 실행하고, `EventActions(escalate=True)`는 종료 신호로 쓰입니다.
- 선택한 코드가 하는 핵심: 작업 agent와 조건 확인 agent를 반복 실행해 status가 completed가 될 때 멈춥니다.
- 문제를 통해 확인해야 할 핵심: session state의 `status` 값이 loop의 계속 여부를 결정합니다.
