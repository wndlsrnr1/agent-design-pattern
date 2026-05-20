# OpenAI Progress Monitor Loop 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-progress-monitor-loop.ts` 파일의 `runOpenAiProgressMonitorLoop`, `MonitorVerdict`, `ProgressMonitorState`입니다. 이 코드는 Chapter 11의 진행 감시(progress monitoring)와 feedback loop를 OpenAI 기반 TypeScript 코드로 구현한 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Runner.run()`은 단 한 번의 agent 실행만을 수행합니다. 여러 번 draft를 생성하고 monitor가 이를 판단하는 순환(loop) 구조는 SDK가 자동으로 생성해주지 않습니다. 따라서 TypeScript workflow가 직접 generator agent 실행, monitor agent 실행, verdict 저장, 그리고 다음 prompt 구성 과정을 유기적으로 연결해야 합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()` 한 번 호출은 loop의 전체 과정(한 바퀴)을 의미하지 않습니다.
- 반복적인 실행 흐름은 TypeScript workflow가 직접 제어하고 생성합니다.
- 각 반복 단계의 결과는 `ProgressMonitorState`에 체계적으로 저장됩니다.

### 이해 확인 문제
문제:
monitor가 `revise` 판정을 반환했을 때, 다음 generator 실행은 누가 시작하는가?

풀이:
SDK가 백그라운드에서 자동으로 시작하지 않는다. `runOpenAiProgressMonitorLoop()` 함수 내의 for loop가 다음 `Runner.run()`을 명시적으로 호출한다.

정답:
TypeScript workflow가 다음 실행을 제어하고 시작한다.

왜 이 문제가 필요한가:
OpenAI SDK의 단일 agent 실행과 애플리케이션 수준의 전체 monitoring loop 제어 흐름을 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 generator와 monitor의 역할을 명확히 분리합니다. `ProgressGeneratorAgent`는 draft를 생성하고, `ProgressMonitorAgent`는 이를 success criteria와 비교하여 `met`, `revise`, `escalate` 중 하나의 판정(verdict)을 JSON 형태로 반환합니다. `maxIterations`는 원문에서 언급된 무한 반복의 위험을 방지하기 위한 중요한 안전장치로 작용합니다.

이 단계의 핵심 요약 3줄

- generator는 산출물을 만들고, monitor는 이를 사전에 정의된 기준과 비교 평가합니다.
- 판정 결과(verdict)는 JSON으로 파싱되어 loop의 다음 흐름을 제어하는 데 사용됩니다.
- `maxIterations`는 목표 감시 loop가 무한히 지속되지 않도록 bounded(제한된) 상태로 만듭니다.

### 이해 확인 문제
문제:
`maxIterations` 제한이 없다면 시스템에 어떤 위험이 발생하는가?

풀이:
monitor가 지속적으로 `revise`를 반환할 경우, workflow가 영원히 종료되지 않고 자원을 낭비할 수 있다.

정답:
수정 반복 과정이 무한히 이어질 수 있다.

왜 이 문제가 필요한가:
목표 지향 agent 시스템에도 명확한 종료 조건이 필수적이라는 Chapter 11의 실무적 관점을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiProgressMonitorLoop()` 함수는 objective와 criteria를 기본값 또는 외부 옵션에서 가져옵니다. generator의 output이 비어 있을 경우 오류를 발생시키며, monitor의 output은 `parseMonitorVerdict()`를 통해 엄격하게 검증합니다. 평가된 verdict가 `met`이면 `goals_met` 상태로, `escalate`이면 `escalated` 상태로 종료하고, 최대 횟수까지 `revise`가 반복되면 `max_iterations_reached` 상태로 종료합니다.

한 문장 요약:
이 파일은 목표 기준에 따라 draft를 생성하고, monitor의 판단(verdict)에 따라 작업을 완료하거나 수정 과정을 안전하게 반복합니다.

### 이해 확인 문제
문제:
`ProgressIteration` 상태에 draft와 verdict를 함께 저장하는 이유는 무엇인가?

풀이:
어떤 산출물이 어떤 판단을 받았는지 정확히 추적해야만 feedback loop의 과정을 설명하고 시스템을 테스트할 수 있기 때문이다.

정답:
진행 과정에 대한 명확한 근거 기록(evidence trail)을 남기기 위해서이다.

왜 이 문제가 필요한가:
monitoring은 단순히 최종 답변만 확인하는 것이 아니라, 중간 진행 상태와 변화 과정을 함께 관찰하는 패턴이기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11에서 agent는 목표를 향해 나아가는 동안 자신이 정의된 기준을 충족하고 있는지 지속적으로 확인해야 합니다. 이 파일은 그 모니터링 과정을 여러 번의 OpenAI Agents SDK 실행으로 나누어 구현합니다. generator와 monitor의 세부 역할은 agent instructions를 통해 구분하고, 전체 반복 횟수와 종료 조건의 관리는 TypeScript state를 활용하여 안전하게 제어합니다.

### 이해 확인 문제
문제:
monitor의 verdict를 단순한 텍스트가 아닌 구조화된 JSON 형태로 요구하는 이유는 무엇인가?

풀이:
문장형 답변보다 `decision`, `feedback`, `missingCriteria`와 같이 구조화된 데이터를 안정적으로 파싱해야 loop의 분기 제어에 확실하게 사용할 수 있기 때문이다.

정답:
workflow가 monitor의 판단 결과를 결정론적(deterministic)으로 안전하게 제어 흐름에 반영할 수 있게 하기 위해서이다.

왜 이 문제가 필요한가:
OpenAI 모델의 output을 애플리케이션의 핵심 제어 흐름에 통합하려면 명확하고 엄격한 출력 계약(output contract)이 필수적이기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 여러 번의 agent 실행과 연결은 SDK가 아닌 workflow가 직접 담당한다.
- 2단계에서 알아야 할 핵심: 파싱 가능한 monitor verdict와 반복 횟수 제한(`maxIterations`)이 loop의 핵심 안전장치다.
- 원문이 말하는 핵심: 목표의 진행 상황은 지속적으로 성공 기준과 비교 및 평가되어야 한다.
- 문제를 통해 확인해야 할 핵심: draft, verdict, feedback이 state의 형태로 계속 이어져야만 유의미한 수정(revision)이 가능하다.
