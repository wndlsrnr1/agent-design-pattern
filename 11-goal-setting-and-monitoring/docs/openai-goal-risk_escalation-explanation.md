# OpenAI Goal Risk Escalation 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-goal-risk_escalation.ts`의 `runOpenAiGoalRiskEscalation`, `ThresholdGoalRiskEvaluator`, `GoalRiskSignal`입니다. 이 코드는 Chapter 11의 위험 감지와 escalation을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 agent는 자연어 recommendation을 만들 수 있지만, 모든 판단을 모델에게 맡길 필요는 없습니다. 점수 정체, 실패 기준 반복, 빈 출력 같은 운영 신호는 코드가 먼저 계산할 수 있습니다. 이 파일은 deterministic evaluator와 escalation agent를 분리합니다.

이 단계의 핵심 요약 3줄

- 위험 신호 계산은 TypeScript evaluator가 맡을 수 있다.
- `GoalEscalationAgent`는 recommendation 문장을 만든다.
- 판단과 설명을 나누면 테스트가 쉬워진다.

### 이해 확인 문제
문제:
stagnation 여부를 코드에서 계산하면 어떤 장점이 있는가?

풀이:
모델 호출 없이도 같은 snapshots에 대해 같은 위험 판단을 재현할 수 있다.

정답:
위험 감지를 deterministic하게 테스트할 수 있다.

왜 이 문제가 필요한가:
monitoring의 일부는 LLM 판단보다 시스템 규칙에 가깝다는 점을 이해하기 위해서이다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 11은 목표가 위험할 때 agent가 계획 수정이나 escalation을 선택해야 한다고 설명합니다. 이 파일의 `GoalProgressSnapshot`은 step, score, failed criteria, output text를 담습니다. `ThresholdGoalRiskEvaluator`는 empty output, latest failed criteria, score stagnation을 `GoalRiskSignal`로 바꾸고, high severity가 있으면 escalation을 요청합니다.

이 단계의 핵심 요약 3줄

- snapshot은 monitoring 대상이 되는 진행 상태이다.
- evaluator는 snapshot을 risk signal로 변환한다.
- high severity signal이 있을 때만 escalation agent를 실행한다.

### 이해 확인 문제
문제:
위험이 없을 때 runner를 호출하지 않는 이유는 무엇인가?

풀이:
escalation recommendation이 필요하지 않으면 모델 호출 없이 `continue` 상태를 반환할 수 있다.

정답:
불필요한 agent 실행을 피하고 deterministic 판단만으로 종료하기 위해서이다.

왜 이 문제가 필요한가:
OpenAI SDK 호출과 workflow 판단을 분리하는 설계를 확인하기 위해서이다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiGoalRiskEscalation()`은 snapshots와 evaluator를 준비합니다. evaluator가 escalation이 필요 없다고 판단하면 `continue`를 반환합니다. escalation이 필요하면 `GoalEscalationAgent`를 실행해 bounded next action을 설명하게 합니다. recommendation이 비어 있으면 오류를 내며, 이 파일은 파일 수정이나 shell 실행을 하지 않습니다.

한 문장 요약:
이 파일은 목표 진행 위험을 계산하고 필요할 때 안전한 escalation recommendation만 만든다.

### 이해 확인 문제
문제:
escalation agent output이 비어 있을 때 왜 오류를 내는가?

풀이:
escalation은 사람이 읽을 다음 조치가 핵심인데, 빈 recommendation은 조치 근거를 제공하지 못한다.

정답:
안전한 다음 조치를 설명할 수 없기 때문이다.

왜 이 문제가 필요한가:
goal monitoring에서 escalation은 상태만 바꾸는 것이 아니라 명확한 조치를 제안해야 함을 확인하기 위해서이다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11의 agent는 목표가 위험할 때 계속 반복만 하지 말고 멈추거나 도움을 요청해야 합니다. 이 파일은 progress snapshots를 모으고, deterministic evaluator가 위험을 계산하며, 필요한 경우 OpenAI agent가 사람이 읽을 recommendation을 만듭니다. 이렇게 하면 자동 실행과 안전한 escalation 안내를 구분할 수 있습니다.

### 이해 확인 문제
문제:
이 파일이 `child_process`나 `node:fs`를 쓰지 않는다는 점은 어떤 설계 의도를 보여주는가?

풀이:
goal risk escalation은 repo를 자동 변경하는 기능이 아니라 학습용 recommendation 생성이라는 경계를 보여준다.

정답:
study-safe 예제로서 자동 파일 수정과 shell 실행을 의도적으로 배제한다는 뜻이다.

왜 이 문제가 필요한가:
목표 지향 agent가 강력해질수록 실행 권한과 recommendation 권한을 구분해야 하기 때문이다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 위험 판단은 코드 규칙으로도 계산할 수 있다.
- 2단계에서 알아야 할 핵심: snapshot이 risk signal로 바뀌고 high severity가 escalation을 유발한다.
- 원문이 말하는 핵심: 목표가 위험하면 수정, 중단, escalation 같은 대응이 필요하다.
- 문제를 통해 확인해야 할 핵심: recommendation 생성은 안전한 문자열 결과이며 자동 실행이 아니다.
