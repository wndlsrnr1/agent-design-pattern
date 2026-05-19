# OpenAI Agents SDK Loop Workflow 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-loop.ts`의 loop 관련 함수들, 153-230행입니다. 이 코드는 PDF 123-124쪽의 Google ADK LoopAgent 예제를 TypeScript orchestration loop와 OpenAI Agents SDK tool로 옮긴 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드를 이해하려면 "반복"과 "상태"를 먼저 알아야 합니다. 반복은 같은 작업을 여러 번 시도하는 것이고, 상태는 현재 작업이 어디까지 왔는지 알려주는 기록입니다. 예를 들어 빨래가 끝났는지 확인할 때 `pending`이면 계속 기다리고, `completed`이면 멈춥니다.

반복에는 반드시 멈출 기준이 필요합니다. 이 코드에는 두 가지 멈춤 기준이 있습니다. 하나는 `status`가 `"completed"`가 되는 것이고, 다른 하나는 `maxIterations`만큼 반복했을 때 멈추는 것입니다.

초보자가 헷갈리기 쉬운 점은 agent가 "완료했습니다"라고 자연어로 말하는 것과 코드 상태가 `completed`로 바뀌는 것이 다르다는 점입니다. 이 예제는 `COMPLETION_MARKER`라는 명시적 문자열과 `mark_completed` tool로 그 연결을 보여줍니다.

이 단계의 핵심 요약 3줄

- 반복은 같은 흐름을 여러 번 실행하는 것입니다.
- 상태는 반복을 계속할지 멈출지 판단하는 기준입니다.
- 안전한 반복에는 완료 조건과 최대 반복 횟수가 필요합니다.

### 이해 확인 문제
문제:
완료 조건 없이 반복문을 만들면 어떤 위험이 있나요?

풀이:
1. 작업이 끝났는지 판단할 기준이 없습니다.
2. 조건이 없으면 계속 실행될 수 있습니다.
3. 그래서 종료 조건이나 반복 제한이 필요합니다.

정답:
끝없이 실행되는 문제가 생길 수 있습니다.

왜 이 문제가 필요한가:
Loop workflow는 종료 조건을 이해해야 전체 구조를 이해할 수 있습니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

OpenAI Agents SDK에는 ADK의 `LoopAgent`와 같은 이름의 orchestration class를 쓰지 않습니다. 그래서 이 예제는 TypeScript `for` 반복문으로 orchestration을 명시하고, 각 반복에서 `ProcessingStepAgent`를 실행합니다.

완료 신호는 두 방식으로 표현됩니다. `createMarkCompletedTool`은 agent가 작업 완료 시 호출할 수 있는 function tool입니다. tool이 실행되면 local state의 `status`를 `"completed"`로 바꾸고 `COMPLETION_MARKER`를 반환합니다. 테스트나 다른 실행 경로에서는 final output에 marker가 들어왔는지도 확인합니다.

이 구조는 학습용으로 의도적입니다. agent에게 모든 loop 제어를 맡기지 않고, 반복 횟수와 상태 판단은 TypeScript 코드가 책임집니다. 그래서 어떤 조건에서 멈추는지 코드로 분명히 읽을 수 있습니다.

이 단계의 핵심 요약 3줄

- OpenAI SDK agent 실행은 TypeScript 반복문 안에서 orchestrate됩니다.
- `mark_completed` tool은 완료 상태를 코드 상태로 바꾸는 연결 장치입니다.
- 반복 제어는 모델이 아니라 애플리케이션 코드가 명시적으로 담당합니다.

### 이해 확인 문제
문제:
`maxIterations`가 필요한 이유는 무엇인가요?

풀이:
1. agent가 완료 신호를 주지 않을 수 있습니다.
2. 완료 신호가 없으면 반복이 계속될 수 있습니다.
3. 최대 횟수가 있으면 안전하게 멈출 수 있습니다.

정답:
완료되지 않는 경우에도 반복이 무한히 이어지지 않도록 하기 위해서입니다.

왜 이 문제가 필요한가:
loop 예제의 안전장치가 `completed` 상태와 `maxIterations` 두 가지이기 때문입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-loop.ts` 153-230행입니다. 153-155행의 `isLoopComplete`는 state의 status가 `"completed"`인지 확인합니다.

157-171행의 `createMarkCompletedTool`은 `mark_completed`라는 OpenAI function tool을 만듭니다. agent가 이 tool을 호출하면 166행에서 `state.status = "completed"`로 바뀌고, 167행에서 `STATUS: completed` marker가 반환됩니다.

173-230행의 `runOpenAiLoopWorkflow`는 전체 loop 실행 함수입니다. 176-184행에서 설정, runner, task, 최대 반복 횟수, 초기 상태, step output 목록을 준비합니다. 186-196행에서 `ProcessingStepAgent`를 만들고, 이 agent에게 완료 시 `mark_completed` tool을 호출하라고 지시합니다.

198-220행이 반복의 중심입니다. 각 turn 시작 시 이미 완료되었으면 break합니다. 아니면 현재 task, status, iteration 정보를 입력으로 넣어 agent를 실행합니다. 결과 문자열을 `stepOutputs`에 저장하고, 결과에 `COMPLETION_MARKER`가 있으면 상태를 completed로 바꿉니다.

222-230행은 최종 결과를 만듭니다. 상태가 completed이면 `stoppedBy`는 `"completed"`이고, 끝까지 marker가 없으면 `"maxIterations"`입니다.

한 문장 요약:
이 코드는 ProcessingStepAgent를 반복 실행하면서 완료 marker나 최대 반복 횟수에 따라 loop를 멈춥니다.

### 이해 확인 문제
문제:
첫 시작 상태가 `"completed"`이면 runner는 몇 번 호출되나요?

풀이:
1. 반복문 첫 부분에서 `isLoopComplete(state)`를 확인합니다.
2. 이미 completed이면 바로 break합니다.
3. 따라서 agent 실행까지 가지 않습니다.

정답:
0번 호출됩니다.

왜 이 문제가 필요한가:
loop의 종료 조건이 반복 실행 전에도 검사된다는 점을 이해해야 합니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음에는 tool과 반복문이 함께 나와서 복잡해 보입니다. 하지만 전체 구조는 "한 단계 실행하고, 완료됐는지 확인하고, 아니면 다시 실행한다"입니다.

기초적으로는 `pending`과 `completed`라는 상태가 흐름을 결정합니다. 프로젝트 배경에서는 GLM runner가 agent 실행을 담당하지만, loop 제어는 TypeScript 코드가 맡습니다. `ProcessingStepAgent`는 한 번에 한 단계만 수행하고, 완료되면 `mark_completed` tool을 호출하도록 지시받습니다.

데이터 흐름을 보면 task와 현재 status가 agent 입력으로 들어갑니다. agent 출력은 `stepOutput`이 되어 기록됩니다. 이 출력에 `STATUS: completed`가 있거나 tool이 상태를 바꾸면 state가 completed가 됩니다. 이후 반복은 멈추고 `LoopWorkflowResult`가 반환됩니다.

만약 완료 marker가 끝까지 나오지 않으면 `maxIterations`까지 실행한 뒤 멈춥니다. 따라서 이 코드는 ADK LoopAgent의 철학을 "명시적 TypeScript loop + OpenAI agent + completion tool"로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드에서 반복을 멈추게 하는 두 가지 기준은 무엇인가요?

풀이:
1. state가 completed가 되면 멈춥니다.
2. completed가 되지 않아도 최대 반복 횟수에 도달하면 멈춥니다.
3. 둘 중 하나가 loop 종료 기준이 됩니다.

정답:
`status === "completed"`와 `maxIterations` 도달입니다.

왜 이 문제가 필요한가:
loop workflow의 안정성은 완료 조건과 반복 제한을 함께 볼 때 이해됩니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 반복에는 상태와 종료 조건이 필요합니다.
- 2단계에서 알아야 할 핵심: OpenAI SDK 실행은 agent가 하고, loop 제어는 TypeScript 코드가 합니다.
- 선택한 코드가 하는 핵심: ProcessingStepAgent를 반복 실행하고 completion marker나 최대 횟수로 멈춥니다.
- 문제를 통해 확인해야 할 핵심: loop는 완료 상태와 max iteration 안전장치로 제어됩니다.
