# OpenAI Progress Monitor Loop 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-progress-monitor-loop.ts`의 `runOpenAiProgressMonitorLoop`, `MonitorVerdict`, `ProgressMonitorState`입니다. 이 코드는 Chapter 11의 진행 감시와 feedback loop를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Runner.run()`은 한 번의 agent 실행입니다. 여러 번 draft를 만들고 monitor가 판단하는 loop는 SDK가 자동 생성하지 않습니다. TypeScript workflow가 generator agent 실행, monitor agent 실행, verdict 저장, 다음 prompt 구성을 직접 이어야 합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()` 한 번은 loop 한 바퀴가 아니다.
- 반복 흐름은 TypeScript workflow가 만든다.
- 각 반복 결과는 `ProgressMonitorState`에 저장된다.

### 이해 확인 문제
문제:
monitor가 `revise`를 반환했을 때 다음 generator 실행을 누가 시작하는가?

풀이:
SDK가 자동으로 시작하지 않는다. `runOpenAiProgressMonitorLoop()`의 for loop가 다음 `Runner.run()`을 호출한다.

정답:
TypeScript workflow가 시작한다.

왜 이 문제가 필요한가:
OpenAI SDK agent loop와 애플리케이션 수준의 monitoring loop를 구분하기 위해서이다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 generator와 monitor를 분리합니다. `ProgressGeneratorAgent`는 draft를 만들고, `ProgressMonitorAgent`는 success criteria와 draft를 비교해 `met`, `revise`, `escalate` 중 하나를 JSON으로 반환합니다. `maxIterations`는 원문에서 언급된 무한 반복 위험을 줄이는 안전장치입니다.

이 단계의 핵심 요약 3줄

- generator는 산출물을 만들고 monitor는 기준과 비교한다.
- verdict는 JSON으로 파싱되어 loop 제어에 쓰인다.
- `maxIterations`는 목표 감시 loop를 bounded하게 만든다.

### 이해 확인 문제
문제:
`maxIterations`가 없다면 어떤 위험이 생기는가?

풀이:
monitor가 계속 `revise`를 반환할 때 workflow가 끝나지 않을 수 있다.

정답:
반복이 무한히 이어질 수 있다.

왜 이 문제가 필요한가:
목표 지향 agent도 종료 조건이 필요하다는 Chapter 11의 실무 감각을 확인하기 위해서이다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiProgressMonitorLoop()`는 objective와 criteria를 기본값 또는 옵션에서 가져옵니다. generator output이 비어 있으면 오류를 내고, monitor output은 `parseMonitorVerdict()`로 검증합니다. verdict가 `met`이면 `goals_met`, `escalate`이면 `escalated`, 끝까지 `revise`이면 `max_iterations_reached`로 종료합니다.

한 문장 요약:
이 파일은 목표 기준을 따라 draft를 만들고 monitor verdict에 따라 멈추거나 수정한다.

### 이해 확인 문제
문제:
`ProgressIteration`에 draft와 verdict가 함께 들어가는 이유는 무엇인가?

풀이:
어떤 산출물이 어떤 판단을 받았는지 추적해야 feedback loop를 설명하고 테스트할 수 있다.

정답:
진행 과정의 evidence trail을 남기기 위해서이다.

왜 이 문제가 필요한가:
monitoring은 최종 답만 보는 것이 아니라 진행 상태를 관찰하는 패턴이기 때문이다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11에서 agent는 목표를 향해 움직이는 동안 계속 자신이 기준을 만족하는지 확인해야 합니다. 이 파일은 그 과정을 OpenAI Agents SDK 실행 여러 개로 나눕니다. generator와 monitor의 역할은 agent instructions로 나누고, 반복 횟수와 종료 조건은 TypeScript state로 관리합니다.

### 이해 확인 문제
문제:
monitor verdict를 구조화된 JSON으로 요구하는 이유는 무엇인가?

풀이:
문장형 답변보다 `decision`, `feedback`, `missingCriteria`를 안정적으로 파싱해 loop 분기에 사용할 수 있다.

정답:
workflow가 monitor 판단을 deterministic하게 사용할 수 있게 하기 위해서이다.

왜 이 문제가 필요한가:
OpenAI output을 애플리케이션 제어 흐름에 넣으려면 명확한 출력 계약이 필요하기 때문이다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 여러 agent 실행은 workflow가 직접 연결한다.
- 2단계에서 알아야 할 핵심: monitor verdict와 반복 제한이 loop의 안전장치다.
- 원문이 말하는 핵심: 목표 진행은 기준과 계속 비교되어야 한다.
- 문제를 통해 확인해야 할 핵심: draft, verdict, feedback이 state로 이어져야 수정이 가능하다.
