# OpenAI contract compliance monitor 코드 설명

확인한 범위: `19-evaluation-and-monitoring/openai-contract-compliance-monitor.ts`의 `runOpenAiContractComplianceMonitor()`, `evaluateContractCompliance()`, `TaskContract`입니다. 이 코드는 `Evaluation and Monitoring`의 formal contract와 contractor-style compliance monitoring을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Agent`는 revision feedback이나 escalation message를 만들 수 있지만, 계약 조건 자체를 신뢰 가능한 상태로 검증해 주지는 않습니다. 이 파일은 `TaskContract`와 `DeliverableEvidence`를 TypeScript 타입으로 두고, `evaluateContractCompliance()`가 deterministic hard check를 수행합니다.

이 단계의 핵심 요약 3줄

- contract check는 agent 자연어 판단 전에 수행됩니다.
- `Runner.run()`은 수정 지시와 escalation 설명에 사용됩니다.
- hard check와 agent feedback을 분리하면 audit evidence가 남습니다.

### 이해 확인 문제
문제:
필수 deliverable 누락 여부를 agent에게만 물어보면 어떤 문제가 생기나요?

풀이:
모델 판단은 흔들릴 수 있고, 감사 가능한 pass/fail 근거가 약해집니다.

정답:
deterministic compliance evidence를 잃게 됩니다.

왜 이 문제가 필요한가:
contractor-style agent는 검증 가능한 조건 위에서 운영되어야 합니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 19는 formalized contract, negotiation, quality-focused iterative execution을 통해 agent를 더 신뢰 가능한 contractor로 만들 수 있다고 설명합니다. 이 파일에서 `TaskContract`는 objective, requiredDeliverables, allowedDataSources, maxIterations, qualityThreshold를 포함합니다. unapproved data source는 negotiation issue이고, missing deliverable과 low quality는 revision 또는 escalation 대상입니다.

이 단계의 핵심 요약 3줄

- `TaskContract`는 prompt보다 더 명시적인 작업 계약입니다.
- 허용되지 않은 data source는 계약 협상 문제입니다.
- quality와 deliverable 위반은 제한된 revision loop로 다룹니다.

### 이해 확인 문제
문제:
unapproved data source를 `negotiation_needed`로 분리하는 이유는 무엇인가요?

풀이:
그 문제는 산출물 수정만으로 해결되지 않고, 접근 권한이나 계약 조건 변경 합의가 필요합니다.

정답:
계약 조건 자체의 협상이 필요한 상황이기 때문입니다.

왜 이 문제가 필요한가:
contractor lifecycle은 실행 전 ambiguity와 접근 불가 조건을 다룹니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiContractComplianceMonitor()`는 먼저 `evaluateContractCompliance()`로 verdict를 만듭니다. 모든 조건이 맞으면 `compliant`로 끝납니다. negotiation issue가 있으면 `negotiation_needed`로 끝냅니다. 그 외 위반은 `ContractRevisionAgent`를 `maxIterations`만큼 실행해 feedback history를 쌓고, 끝까지 조건이 해결되지 않았다고 보고 `ContractEscalationAgent`의 final message로 `escalated` 상태를 반환합니다.

한 문장 요약:
계약 검증은 TypeScript가 수행하고, agent는 수정 또는 escalation 설명을 생성합니다.

### 이해 확인 문제
문제:
`maxIterations`가 없으면 revision loop에서 어떤 위험이 있나요?

풀이:
계약을 만족하지 못한 상태에서 agent를 계속 호출하며 끝나지 않을 수 있습니다.

정답:
무한 self-validation loop 위험이 있습니다.

왜 이 문제가 필요한가:
품질 중심 반복 실행은 반드시 bounded loop여야 합니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 Chapter 19의 contractor 모델을 OpenAI Agents SDK 예제로 바꿉니다. 핵심은 agent에게 모든 판단을 맡기지 않는 것입니다. `TaskContract`가 검증 기준을 제공하고, `ComplianceVerdict`가 evidence를 남기며, agent는 사람이 이해할 수 있는 next action을 생성합니다. 이 구조는 high-stakes agent를 운영할 때 compliance, negotiation, revision, escalation을 구분해야 한다는 점을 보여 줍니다.

### 이해 확인 문제
문제:
`ComplianceVerdict`와 `finalMessage`를 분리하는 이유는 무엇인가요?

풀이:
`ComplianceVerdict`는 시스템과 테스트가 읽는 근거이고, `finalMessage`는 사용자나 운영자가 읽는 설명입니다.

정답:
감사 가능한 판정과 설명 가능한 보고를 동시에 제공하기 위해서입니다.

왜 이 문제가 필요한가:
Evaluation and Monitoring은 증거와 커뮤니케이션을 모두 다룹니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: contract hard check는 TypeScript workflow가 수행한다.
- 2단계에서 알아야 할 핵심: formal contract는 deliverable, data source, quality 기준을 명시한다.
- 원문이 말하는 핵심: contractor agent는 negotiation과 iterative validation으로 신뢰성을 높인다.
- 문제를 통해 확인해야 할 핵심: compliant, negotiation_needed, escalated 상태를 분리해야 한다.
