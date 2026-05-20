# OpenAI Goal Contract 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-goal-contract.ts` 파일의 `runOpenAiGoalContract`, `GoalContract`, `GoalContractStore`입니다. 이 코드는 Chapter 11의 목표 설정(goal setting)과 측정 기준 수립 과정을 OpenAI 기반 TypeScript 코드로 구현한 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 모델이 어떤 역할로 답변해야 하는지에 대한 지시를 담고 있으며, `Runner.run()`은 해당 agent를 주어진 입력과 함께 실행합니다. 하지만 `Runner.run()`이 반환한 `finalOutput` 결과는 SDK 내부 상태로 자동 저장되지 않습니다. 따라서 다음 모니터링(monitor) 단계에서 목표 계약을 읽어들여야 한다면, TypeScript workflow가 직접 모델의 출력을 파싱하고 store에 저장하는 과정을 거쳐야 합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 초기 목표 계약을 작성하는 역할을 수행합니다.
- `Runner.run()`은 생성된 결과를 반환할 뿐, 시스템의 목표 상태를 스스로 저장하지 않습니다.
- store는 다음 단계가 동일한 목표 계약을 일관되게 참조할 수 있도록 유지하는 local state입니다.

### 이해 확인 문제
문제:
`Runner.run()`의 결과가 다음 agent의 입력으로 자동 전달되지 않을 때, 작성된 목표 계약을 다음 단계에서 사용하려면 어떻게 해야 하는가?

풀이:
반환된 문자열 값을 파싱하여 `GoalContract` 객체로 변환하고, 이를 `GoalContractStore`에 안전하게 저장해야 한다.

정답:
workflow가 직접 출력을 파싱하고 store에 명시적으로 저장한다.

왜 이 문제가 필요한가:
OpenAI SDK의 단순 실행 결과와 애플리케이션 관점의 상태(state) 저장을 명확히 구분해야만 goal setting 코드의 구조를 이해할 수 있기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일에서 다루는 목표 계약(goal contract)은 objective, success criteria, constraints, monitoring signals, deadline을 포함합니다. Chapter 11의 monitoring 패턴은 성공 기준과 관찰 신호가 존재해야만 성립하므로, 목표를 단순한 자연어 한 줄로 두지 않고 TypeScript의 엄격한 타입으로 고정합니다. 실제 환경에서는 공유 Codex OAuth runner를 통해 실행하며, 테스트 환경에서는 동일한 `AgentRunner` 계약을 fake 객체로 대체하여 동작을 검증합니다.

이 단계의 핵심 요약 3줄

- goal setting은 단순한 지시가 아니라, 측정 가능한 criteria(기준)를 수립하는 단계입니다.
- `GoalContract`는 monitor가 정확하게 읽고 평가할 수 있는 구조화된 기준 집합입니다.
- `AgentRunner` 인터페이스(seam) 덕분에 외부 네트워크 연결 없이도 계약의 파싱과 저장 로직을 테스트할 수 있습니다.

### 이해 확인 문제
문제:
`GoalContract`에 `monitoringSignals` 항목이 반드시 포함되는 이유는 무엇인가?

풀이:
성공 기준만으로는 실행 중 무엇을 관찰해야 할지 명확하지 않기 때문이다. 어떤 신호가 위험이나 정체를 나타내는지도 계약의 일부로 포함되어야 한다.

정답:
monitor가 구체적으로 관찰해야 할 대상과 경고 조건(warning condition)을 미리 알려주기 위해서이다.

왜 이 문제가 필요한가:
목표 설정과 목표 감시가 분리된 개념이 아니라, 하나의 계약(contract)을 공유하는 연속적인 과정임을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiGoalContract()` 함수는 입력의 기본값을 구성한 후 `GoalContractAgent`를 실행합니다. 해당 agent는 JSON 형식의 응답만 반환하도록 제한되어 있으며, `parseGoalContractOutput()`은 출력 내용이 비어 있거나, 필수 필드가 누락되었거나, success criteria가 비어 있는 상황을 모두 시스템 오류로 처리합니다. 검증을 통과한 계약만이 `GoalContractStore.put()`을 통해 저장되며, 결과적으로 저장 여부 및 사용된 model 이름이 반환됩니다.

한 문장 요약:
이 파일은 추상적인 목표를 측정 가능한 계약(measurable contract)으로 변환하고, 다음 단계에서 이를 신뢰하고 읽을 수 있도록 구조화하여 저장합니다.

### 이해 확인 문제
문제:
agent가 빈 문자열을 반환했을 때, 이 파일이 기본 계약을 임의로 생성하여 진행하지 않는 이유는 무엇인가?

풀이:
빈 출력은 목표 계약을 확인할 신뢰할 만한 근거가 없다는 의미이다. 학습용 workflow는 불확실한 상태를 조용히 저장하며 무시하는 대신, 명시적인 오류로 드러내어 실패를 알린다.

정답:
측정 가능한 목표 상태를 신뢰할 수 없기 때문에 명시적으로 오류를 발생시킨다.

왜 이 문제가 필요한가:
goal monitoring 시스템에서는 근거 없는 시스템적 추측보다, 조건을 충족하지 못했을 때의 명시적 실패 처리가 훨씬 더 중요하다는 점을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11의 목표 지향 agent는 첫 단계로 목적을 명확한 성공 기준으로 변환해야 합니다. OpenAI Agents SDK 구조에서는 `GoalContractAgent`가 그 초안을 작성하지만, workflow가 해당 초안을 TypeScript 타입으로 엄격하게 검증하고 store에 저장해야만 다음 monitor loop가 동일한 기준을 일관성 있게 사용할 수 있습니다. 따라서 이 파일은 SDK의 단순 agent 실행, 출력의 구조적 검증, 그리고 local state로의 저장이라는 세 가지 역할을 명확히 분리하고 있습니다.

### 이해 확인 문제
문제:
테스트 시 `GoalContractStore`를 fake 객체로 교체할 수 있으면, 구체적으로 무엇을 검증할 수 있는가?

풀이:
실제 데이터베이스나 외부 API 의존성 없이, 목표 계약 데이터가 시스템에 안전하게 저장되고 다시 조회되는 흐름 전체를 독립적으로 검증할 수 있다.

정답:
목표 계약의 지속성(persistence)과 다음 단계를 위한 입력 준비 과정을 네트워크 없이도 신뢰성 있게 검증할 수 있다.

왜 이 문제가 필요한가:
OpenAI 모델 호출의 품질 검증과 workflow의 상태(state) 계약 검증을 분리하여 다루는 것이 본 예제 아키텍처의 핵심이기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()`의 반환 결과는 시스템의 자동화된 state가 아니다.
- 2단계에서 알아야 할 핵심: 유효한 목표는 criteria, constraints, signals가 모두 포함된 구조화된 계약이어야 한다.
- 원문이 말하는 핵심: agent는 목적 그 자체와 성공을 판단하는 구체적 방법을 동시에 가져야 한다.
- 문제를 통해 확인해야 할 핵심: 목표 계약은 단순 텍스트가 아닌 typed state로 저장되어야만 이후의 monitoring 과정에 안전하게 사용될 수 있다.
