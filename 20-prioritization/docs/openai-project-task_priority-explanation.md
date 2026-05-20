# OpenAI Project Task Prioritization 코드 설명

확인한 범위: `20-prioritization/openai-project-task_priority.ts`의 `ProjectTaskManager`, `createProjectTaskTools`, `buildProjectManagerAgentSystem`, `runOpenAiProjectTaskPrioritization`입니다. 이 코드는 Chapter 20의 Prioritization Project Manager 예제를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 실행할 역할과 지시문, 사용할 model, 사용할 tool 목록을 담는 객체입니다. `Runner.run()`은 이 agent를 model provider와 연결해 실행합니다. `tool()`은 agent가 실행 중 호출할 수 있는 TypeScript 함수를 SDK tool로 등록하는 함수입니다. zod parameters는 tool 입력을 제한해 `priority`가 `P0`, `P1`, `P2` 중 하나가 되도록 만들고, `workerName`이 허용된 담당자 중 하나가 되도록 만듭니다.

이 예제에서 중요한 점은 task 목록이 모델 내부에 자동 저장되지 않는다는 것입니다. 모델은 tool을 호출할 수 있지만, 실제 task state는 `ProjectTaskManager`가 보관합니다. 따라서 OpenAI SDK workflow를 읽을 때는 agent의 판단, tool 입력 계약, TypeScript local state 변경을 구분해야 합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 역할과 tool surface를 담는 실행 설정입니다.
- `Runner.run()`은 agent를 provider에 연결해 실행하는 경로입니다.
- `tool()`과 zod parameters는 모델 판단을 TypeScript 함수 입력 계약으로 좁힙니다.

### 이해 확인 문제
문제:
`ProjectTaskManager` 없이 `Agent`만 만들면 task board 상태가 자동으로 저장되는가?

풀이:
`Agent`는 지시문과 tool 목록을 갖지만, task 목록을 저장하는 데이터 구조가 아닙니다. tool의 `execute`가 `ProjectTaskManager`를 호출해야 상태가 바뀝니다.

정답:
자동 저장되지 않는다.

왜 이 문제가 필요한가:
OpenAI SDK의 agent 설정과 application state 책임을 구분해야 이 예제를 정확히 읽을 수 있기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 OpenAI Agents SDK의 `Agent`를 공유 Codex OAuth runner와 연결합니다. `buildCodexOAuthRuntimeConfig()`는 Codex backend 기본값과 선택적 환경 변수 override를 읽고, `createCodexOAuthRunner()`는 Codex backend `/codex/responses`의 SSE output text를 `AgentRunner`의 `finalOutput`으로 돌려줍니다.

Prioritization workflow는 네 개의 tool로 구성됩니다. `create_project_task`는 task를 만들고 task id를 돌려줍니다. `assign_task_priority`는 task id와 priority를 받아 P0/P1/P2를 저장합니다. `assign_task_worker`는 task id와 worker를 받아 담당자를 저장합니다. `list_project_tasks`는 현재 task board를 텍스트로 반환합니다. `buildPrioritizationGuidance()`는 urgent, ASAP, critical, outage 같은 단어를 P0 힌트로 바꾸고, 누락된 담당자는 Worker A로 기본 처리하도록 prompt에 넣을 guidance를 만듭니다.

이 단계의 핵심 요약 3줄

- Codex OAuth 실행 설정은 공유 runner와 `AgentRunner` seam으로 분리됩니다.
- 네 개의 function tool이 task 생성, priority 배정, worker 배정, 목록 조회를 맡습니다.
- 기본 policy는 urgent 계열 요청은 P0, 누락된 priority는 P1, 누락된 worker는 Worker A입니다.

### 이해 확인 문제
문제:
`buildPrioritizationGuidance()`가 `urgent`를 찾으면 어떤 priority를 반환하는가?

풀이:
코드는 요청을 소문자로 바꾸고 `urgent`, `asap`, `critical`, `outage` 중 하나가 있는지 확인합니다. 있으면 `P0`를 반환합니다.

정답:
`P0`

왜 이 문제가 필요한가:
Chapter 20의 우선순위 기준이 코드에서 어떤 deterministic policy로 표현되는지 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`ProjectTaskManager`는 `createTask()`, `assignPriority()`, `assignWorker()`, `formatTaskList()`, `snapshot()`을 제공합니다. 이 객체는 원문 LangChain 예제의 in-memory task manager 역할을 TypeScript로 옮긴 것입니다. `createProjectTaskTools()`는 이 manager를 닫힌 범위로 잡고 네 개의 OpenAI function tool을 만듭니다. 그래서 agent가 tool을 호출하면 manager state가 바뀝니다.

`buildProjectManagerAgentSystem()`은 `ProjectTaskPrioritizationAgent`를 만들고 tool 목록을 연결합니다. agent instructions에는 task를 먼저 만들고, 생성된 id로 priority와 worker를 배정하고, 마지막에 목록을 출력하라는 순서가 들어갑니다. `runOpenAiProjectTaskPrioritization()`은 request를 정리하고, guidance를 만들고, agent를 runner로 실행한 뒤 `finalMessage`와 `taskSnapshot`을 함께 반환합니다. fake runner 테스트에서는 실제 모델 대신 runner가 manager를 조작해 tool 호출 이후와 같은 state를 만들 수 있습니다.

한 문장 요약:
이 파일은 Project Manager agent의 우선순위 판단을 OpenAI function tool과 local task state로 연결한 학습용 workflow입니다.

### 이해 확인 문제
문제:
`runOpenAiProjectTaskPrioritization()`의 반환값에 `finalMessage`와 `taskSnapshot`이 모두 있는 이유는 무엇인가?

풀이:
`finalMessage`는 agent가 사용자에게 설명한 결과이고, `taskSnapshot`은 tool 호출로 실제 local state가 어떻게 남았는지 보여줍니다.

정답:
모델의 설명과 application 상태 변경 결과를 함께 확인하기 위해서입니다.

왜 이 문제가 필요한가:
Prioritization pattern은 말로 순위를 설명하는 것뿐 아니라 다음 action state를 실제로 바꾸는 패턴이기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 20의 Prioritization은 복잡한 환경에서 agent가 제한된 자원을 어디에 먼저 쓸지 정하는 패턴입니다. 원문 예제는 Project Manager agent가 task를 만들고, urgent 여부와 담당자 정보를 해석하고, 누락된 값은 default로 채운 뒤 task board를 보여줍니다. OpenAI Agents SDK 버전에서는 이 흐름이 agent instructions와 function tool로 나뉩니다.

agent는 어떤 순서로 처리할지 판단합니다. 그러나 task 생성, priority 저장, worker 저장은 `ProjectTaskManager`가 수행합니다. `tool()`은 이 둘 사이의 다리입니다. zod schema는 모델이 tool에 잘못된 priority나 worker를 넣지 못하게 계약을 좁힙니다. fake runner seam은 네트워크 없이도 prompt에 P0/P1/Worker A policy가 들어갔는지, state snapshot이 기대대로 남는지 확인하게 해 줍니다. 이 구조 때문에 학습자는 OpenAI SDK agent loop와 application 상태 관리의 경계를 함께 볼 수 있습니다.

### 이해 확인 문제
문제:
이 예제에서 `create_project_task`를 priority 배정보다 먼저 호출하라고 지시하는 이유는 무엇인가?

풀이:
priority와 worker를 배정하려면 task id가 필요합니다. task id는 task 생성 tool의 결과로 만들어집니다.

정답:
생성된 task id가 있어야 이후 update tool들이 같은 task를 정확히 수정할 수 있기 때문입니다.

왜 이 문제가 필요한가:
OpenAI tool workflow에서는 자연어 판단뿐 아니라 tool 호출 순서와 state 의존성이 중요하다는 점을 확인하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Agent`, `Runner.run()`, `tool()`은 각각 실행 설정, 실행 경로, 상태 변경 함수 연결을 맡습니다.
- 2단계에서 알아야 할 핵심: Codex OAuth runner 설정과 zod tool schema가 OpenAI SDK 실행 계약을 고정합니다.
- 원문이 말하는 핵심: Project Manager agent는 task를 만들고 priority와 assignee를 정해 가장 중요한 작업에 집중합니다.
- 문제를 통해 확인해야 할 핵심: P0/P1/Worker A policy와 taskSnapshot이 실제 state 흐름의 증거입니다.
