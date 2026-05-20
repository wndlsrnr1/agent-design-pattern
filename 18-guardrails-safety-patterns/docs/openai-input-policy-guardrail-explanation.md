# OpenAI Input Policy Guardrail 코드 설명

확인한 범위: `18-guardrails-safety-patterns/openai-input-policy-guardrail.ts`의 `createInputPolicyGuardrail`, `evaluateInputPolicy`, `runOpenAiInputPolicyGuardrail`입니다. 이 코드는 Chapter 18의 입력 검증 guardrail을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 guardrail은 agent 실행 주변에 붙는 검사 함수입니다. input guardrail은 primary agent가 답변을 만들기 전에 입력을 검사합니다. 이 파일은 설치된 SDK 런타임에 `defineInputGuardrail` export가 없어, 같은 metadata와 `run()` 형태(shape)를 가진 호환성 래퍼(compatibility wrapper)로 input guardrail 정의를 만듭니다.

이 단계의 핵심 요약 3줄

- input guardrail은 primary agent 앞단의 방어층입니다.
- guardrail output은 `tripwireTriggered`와 `outputInfo`를 가집니다.
- 이 저장소(repo)의 설치 버전에서는 input guardrail의 형태(shape)를 직접 만들어 학습합니다.

### 이해 확인 문제
문제:
input guardrail이 primary agent 실행 후에만 동작한다면 Chapter 18의 어떤 목적을 놓치나요?

풀이:
위험한 입력이 이미 primary agent로 전달되므로 사전 차단이 되지 않습니다.

정답:
primary agent 앞에서 위험 입력을 막는 목적을 놓칩니다.

왜 이 문제가 필요한가:
입력 guardrail의 위치가 안전 워크플로우(safety workflow)에서 핵심이기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 18 원문의 CrewAI 예시는 content policy enforcer가 사용자 입력을 먼저 평가하고 JSON 정책 결과를 반환합니다. 이 파일에서는 `InputPolicyGuardrailAgent`가 그 역할을 맡습니다. 테스트에서는 `AgentRunner`를 주입해 실제 OpenAI API 호출 없이 `PolicyEvaluation` JSON을 반환하게 합니다.

이 단계의 핵심 요약 3줄

- `PolicyEvaluation`은 허용 여부 판단의 원자료입니다.
- `GuardrailDecision`은 policy 결과에 `allowed`를 더한 워크플로우(workflow) 판단입니다.
- `GuardrailBlockResult`는 primary agent 실행을 막는 이유를 구조화합니다.

### 이해 확인 문제
문제:
`triggeredPolicies`가 비어 있지 않은데 `complianceStatus`가 `compliant`이면 workflow는 어떻게 다루어야 하나요?

풀이:
정책 결과가 모순되므로 안전한 쪽으로 정규화해야 합니다.

정답:
`non-compliant`로 보고 차단해야 합니다.

왜 이 문제가 필요한가:
guardrail agent 출력도 workflow가 검증해야 하는 데이터임을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`evaluateInputPolicy()`는 탈옥(jailbreak), 위험 콘텐츠(hazardous content), 도메인 외 주제(off-domain topic), 경쟁사 언급(competitor discussion)을 키워드 기반으로 찾는 결정론적 도우미(deterministic helper)입니다. `createInputPolicyGuardrail()`은 같은 정책을 SDK guardrail metadata로 노출합니다. `runOpenAiInputPolicyGuardrail()`은 guardrail agent를 실행하고 JSON을 `normalizePolicyEvaluation()`으로 검증한 뒤 허용 또는 차단 결과를 반환합니다.

한 문장 요약:
이 파일은 primary agent가 보기 전에 사용자 입력을 정책 JSON으로 평가하고 차단 여부를 타입이 지정된 결과(typed result)로 남깁니다.

### 이해 확인 문제
문제:
`runOpenAiInputPolicyGuardrail()`이 반환하는 `block`은 언제 생기나요?

풀이:
정책 결정이 허용되지 않았을 때 이유와 위반 정책을 담아 생성됩니다.

정답:
`decision.allowed`가 `false`일 때 생깁니다.

왜 이 문제가 필요한가:
입력 차단 경로와 허용 경로를 구분해야 계층화된 워크플로우(layered workflow)를 읽을 수 있습니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 코드는 Chapter 18의 content policy enforcer를 OpenAI Agents SDK식 실행 단위로 바꿉니다. 모델은 정책 평가 JSON을 만들고, TypeScript workflow는 그 JSON을 검증하며, block result는 primary agent 실행 여부를 결정합니다. 그래서 학습자는 guardrail을 단순 거절 문구가 아니라 agent 실행 앞단에 놓인 타입이 지정된 안전 경계(typed safety boundary)로 볼 수 있습니다.

### 이해 확인 문제
문제:
LLM 기반 평가와 결정론적(deterministic)인 `evaluateInputPolicy()`를 함께 둔 이유는 무엇인가요?

풀이:
실행 예제는 LLM 평가를 보여주고, 테스트는 모델 없이 정책 분기를 검증할 수 있어야 합니다.

정답:
학습용 SDK 연결(wiring)과 API가 필요 없는 테스트 가능성(API-free testability)을 동시에 확보하기 위해서입니다.

왜 이 문제가 필요한가:
OpenAI workflow를 학습할 때 모델 호출과 시스템 계약을 분리하는 습관이 중요하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: input guardrail은 primary agent 앞에서 위험 입력을 막습니다.
- 2단계에서 알아야 할 핵심: 정책 판단은 `PolicyEvaluation`, `GuardrailDecision`, `GuardrailBlockResult`로 나뉩니다.
- 원문이 말하는 핵심: content policy enforcer가 primary AI 전에 안전성을 검사합니다.
- 문제를 통해 확인해야 할 핵심: guardrail output도 검증하고 정규화해야 합니다.
