# OpenAI Goal Contract 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-goal-contract.ts`의 `runOpenAiGoalContract`, `GoalContract`, `GoalContractStore`입니다. 이 코드는 Chapter 11의 목표 설정과 측정 기준 만들기를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 어떤 역할로 답해야 하는지를 담고, `Runner.run()`은 그 agent를 입력과 함께 실행합니다. 하지만 `Runner.run()`이 반환한 `finalOutput`은 SDK 내부에 자동 저장되지 않습니다. 다음 monitor 단계가 목표 계약을 읽어야 한다면 TypeScript workflow가 출력 파싱과 store 저장을 직접 해야 합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 목표 계약을 작성하는 역할을 맡는다.
- `Runner.run()`은 결과를 반환할 뿐, 목표 상태를 저장하지 않는다.
- store는 다음 단계가 같은 목표 계약을 읽게 만드는 local state이다.

### 이해 확인 문제
문제:
`Runner.run()` 결과가 다음 agent의 입력으로 자동 전달되지 않을 때, 목표 계약을 다음 단계에서 쓰려면 무엇을 해야 하는가?

풀이:
반환값을 파싱해 `GoalContract`로 만들고 `GoalContractStore`에 저장해야 한다.

정답:
workflow가 직접 파싱하고 store에 저장한다.

왜 이 문제가 필요한가:
OpenAI SDK 실행 결과와 애플리케이션 상태 저장을 구분해야 goal setting 코드를 이해할 수 있기 때문이다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일의 목표 계약은 objective, success criteria, constraints, monitoring signals, deadline을 포함합니다. Chapter 11의 monitoring은 성공 기준과 관찰 신호가 있어야 가능하므로, 목표를 자연어 한 줄로 두지 않고 TypeScript 타입으로 고정합니다. 실제 실행에서는 공유 Codex OAuth runner를 만들고, 테스트에서는 같은 `AgentRunner` 계약을 fake로 대체합니다.

이 단계의 핵심 요약 3줄

- goal setting은 측정 가능한 criteria를 만드는 단계이다.
- `GoalContract`는 monitor가 읽을 수 있는 구조화된 기준이다.
- `AgentRunner` seam 덕분에 네트워크 없이 계약 파싱과 저장을 테스트한다.

### 이해 확인 문제
문제:
`GoalContract`에 `monitoringSignals`가 포함되는 이유는 무엇인가?

풀이:
성공 기준만으로는 무엇을 관찰할지 부족하다. 어떤 신호가 위험을 나타내는지도 계약에 있어야 한다.

정답:
monitor가 관찰할 대상과 warning condition을 알게 하기 위해서이다.

왜 이 문제가 필요한가:
목표 설정과 목표 감시가 서로 분리된 문서가 아니라 같은 계약을 공유한다는 점을 확인하기 위해서이다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiGoalContract()`는 입력 기본값을 만들고 `GoalContractAgent`를 실행합니다. agent는 JSON만 반환해야 하며, `parseGoalContractOutput()`은 빈 출력, 누락된 필드, 빈 success criteria를 오류로 처리합니다. 검증된 계약은 `GoalContractStore.put()`으로 저장되고, 결과는 저장 여부와 model 이름을 함께 반환합니다.

한 문장 요약:
이 파일은 목표를 measurable contract로 만들고 다음 단계가 읽을 수 있게 저장한다.

### 이해 확인 문제
문제:
agent가 빈 문자열을 반환하면 이 파일은 왜 기본 계약을 임의로 만들지 않는가?

풀이:
빈 출력은 목표 계약을 확인할 근거가 없다는 뜻이다. 학습용 workflow는 잘못된 상태를 조용히 저장하지 않고 오류로 드러낸다.

정답:
측정 가능한 목표 상태를 신뢰할 수 없기 때문에 오류를 낸다.

왜 이 문제가 필요한가:
goal monitoring은 근거 없는 추측보다 명시적 실패 처리가 중요하다는 점을 확인하기 위해서이다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11의 목표 지향 agent는 먼저 목적을 명확한 성공 기준으로 바꿔야 합니다. OpenAI Agents SDK에서는 `GoalContractAgent`가 초안을 만들지만, workflow가 그 초안을 타입으로 검증하고 store에 저장해야 다음 monitor loop가 같은 기준을 사용할 수 있습니다. 그래서 이 파일은 SDK agent 실행, 출력 검증, local state 저장을 분리합니다.

### 이해 확인 문제
문제:
`GoalContractStore`를 fake로 바꿔 끼울 수 있으면 테스트에서 무엇을 검증할 수 있는가?

풀이:
실제 DB나 API 없이 목표 계약이 저장되고 다시 조회되는지 검증할 수 있다.

정답:
목표 계약 persistence와 다음 단계 입력 준비를 네트워크 없이 검증할 수 있다.

왜 이 문제가 필요한가:
OpenAI 호출 품질과 workflow 상태 계약 검증을 분리하는 것이 이 예제의 핵심이기 때문이다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()` 결과는 자동 state가 아니다.
- 2단계에서 알아야 할 핵심: 목표는 criteria, constraints, signals를 가진 계약이어야 한다.
- 원문이 말하는 핵심: agent는 목적과 성공 판단 방법을 함께 가져야 한다.
- 문제를 통해 확인해야 할 핵심: 목표 계약은 typed state로 저장되어야 monitoring에 쓰인다.
