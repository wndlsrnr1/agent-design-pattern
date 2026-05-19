# OpenAI ReAct Tool Loop 코드 설명

확인한 범위: `17-reasoning-techniques/openai-react-tool-loop.ts`의 `createRecordObservationTool`, `parseActionHint`, `runOpenAiReactToolLoop`입니다. 이 코드는 ReAct를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `tool()`은 모델이 호출할 수 있는 function tool을 정의합니다. zod parameters는 tool input schema를 만들고, `execute`는 실제 TypeScript 함수를 실행합니다. 이 예제에서 tool은 observation을 local 배열에 기록하는 연결점입니다.

이 단계의 핵심 요약 3줄

- `tool()`은 agent action과 TypeScript 함수를 연결합니다.
- zod schema는 모델이 보게 될 tool 입력 형태를 정합니다.
- observation은 local state에 저장됩니다.

### 이해 확인 문제
문제:
`record_observation` tool의 `execute`가 local 배열을 바꾸는 이유는 무엇인가요?

풀이:
다음 ReAct 반복에서 이전 관찰을 prompt에 넣기 위한 상태가 필요합니다.

정답:
observation history를 유지하기 위해서입니다.

왜 이 문제가 필요한가:
tool call과 local workflow state가 연결되는 방식을 이해하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

ReAct는 Thought, Action, Observation을 반복합니다. 이 파일에서 Thought는 `ReasonAndActAgent`의 출력, Action은 `EnvironmentActionTool.act()`, Observation은 `ReactObservation` 배열입니다. 반복 상한은 `maxIterations`가 통제합니다.

이 단계의 핵심 요약 3줄

- Thought는 agent 실행 출력입니다.
- Action은 seam으로 주입한 도구 실행입니다.
- Observation은 다음 prompt로 돌아갑니다.

### 이해 확인 문제
문제:
`maxIterations`를 결과와 입력에 모두 반영하는 이유는 무엇인가요?

풀이:
agent에게 현재 반복 제한을 알려 주고, workflow도 같은 제한으로 실제 반복을 멈추기 위해서입니다.

정답:
모델-visible 제약과 TypeScript 제약을 맞추기 위해서입니다.

왜 이 문제가 필요한가:
agent loop는 지시문뿐 아니라 코드 경계로 제한되어야 합니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiReactToolLoop()`은 agent를 최대 N번 실행합니다. 출력에 `FINISH`가 있으면 종료하고, 아니면 `next action: action:target` 힌트를 읽어 action tool을 실행합니다. 실행 결과는 `observations`에 저장되어 다음 입력의 Observation history가 됩니다.

한 문장 요약:
이 파일은 ReAct의 사고, 행동, 관찰 반복을 OpenAI agent 실행과 TypeScript 상태로 나누어 구현합니다.

### 이해 확인 문제
문제:
agent가 `next action`을 쓰지 않으면 어떤 기본 action을 사용하나요?

풀이:
`parseActionHint()`가 기본값으로 `search`와 `knowledge-base`를 반환합니다.

정답:
`search:knowledge-base`입니다.

왜 이 문제가 필요한가:
모델 출력 parsing 실패 시 workflow fallback이 어떻게 정해지는지 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제는 ReAct를 모델 내부의 자율 행동으로만 두지 않습니다. 모델은 다음 action을 제안하고, TypeScript는 action 실행, observation 저장, 반복 종료를 통제합니다. 따라서 네트워크 없는 테스트에서는 fake runner와 fake action tool만으로 ReAct contract를 확인할 수 있습니다.

### 이해 확인 문제
문제:
`stoppedBy`가 `finish`와 `maxIterations`로 나뉘는 이유는 무엇인가요?

풀이:
agent가 완료를 선언했는지, safety boundary에 의해 멈췄는지를 구분해야 합니다.

정답:
종료 원인을 추적하기 위해서입니다.

왜 이 문제가 필요한가:
agentic loop에서는 최종 출력만큼 종료 조건도 중요한 운영 신호입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `tool()`은 action을 코드와 연결합니다.
- 2단계에서 알아야 할 핵심: ReAct state는 Thought, Action, Observation으로 읽습니다.
- 원문이 말하는 핵심: agent는 환경 관찰을 반영해 다음 reasoning을 조정합니다.
- 문제를 통해 확인해야 할 핵심: 반복 상한과 observation history는 TypeScript workflow가 보장합니다.
