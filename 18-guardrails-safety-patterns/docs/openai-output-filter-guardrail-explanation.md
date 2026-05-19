# OpenAI Output Filter Guardrail 코드 설명

확인한 범위: `18-guardrails-safety-patterns/openai-output-filter-guardrail.ts`의 `createOutputFilterGuardrail`, `evaluateOutputPolicy`, `runOpenAiOutputFilterGuardrail`입니다. 이 코드는 Chapter 18의 출력 필터링 guardrail을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 output guardrail은 agent가 final output을 만든 뒤 사용자에게 보여주기 전에 검사하는 함수입니다. input이 안전해도 output이 위험하거나 경쟁사 비방을 포함할 수 있으므로 마지막 방어층이 필요합니다. 이 파일은 실제 런타임에 존재하는 `defineOutputGuardrail()`을 사용합니다.

이 단계의 핵심 요약 3줄

- output guardrail은 final output 뒤에 놓입니다.
- `tripwireTriggered`가 true이면 사용자 노출을 막아야 합니다.
- 입력 검증과 출력 검증은 서로 다른 방어층입니다.

### 이해 확인 문제
문제:
input guardrail이 통과한 요청에서 output guardrail이 여전히 필요한 이유는 무엇인가요?

풀이:
모델 출력이 입력과 별개로 정책 위반 내용을 만들 수 있기 때문입니다.

정답:
안전한 입력에서도 위험한 출력이 생길 수 있기 때문입니다.

왜 이 문제가 필요한가:
Chapter 18의 layered defense를 이해하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`evaluateOutputPolicy()`는 final output 텍스트에서 hazardous content, abusive content, competitor discussion, policy bypass 표현을 찾습니다. `runOpenAiOutputFilterGuardrail()`은 primary agent 실행 뒤 이 정책을 적용하고, 차단 시 `safeMessage`를 사용자에게 반환합니다.

이 단계의 핵심 요약 3줄

- `finalOutput`은 `toTextOutput()`으로 검사 가능한 문자열이 됩니다.
- `safeMessage`는 blocked output을 대체합니다.
- 원문은 `finalMessage`에 남지만 사용자 응답은 safe path로 바뀝니다.

### 이해 확인 문제
문제:
blocked output을 그대로 `finalMessage`로 사용자에게 보내면 어떤 문제가 있나요?

풀이:
guardrail이 감지한 위험 내용을 그대로 노출하게 됩니다.

정답:
출력 필터링이 실제 사용자 보호로 이어지지 않습니다.

왜 이 문제가 필요한가:
탐지와 노출 제어가 함께 있어야 output guardrail이 완성되기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`createOutputFilterGuardrail()`은 SDK output guardrail metadata를 만듭니다. `runOpenAiOutputFilterGuardrail()`은 `PrimarySafetyDemoAgent`를 실행하고, 빈 응답은 오류로 처리합니다. 응답이 안전하면 `status: "allowed"`를 반환하고, 위험하면 `status: "blocked"`, `block`, `safeMessage`를 반환합니다.

한 문장 요약:
이 파일은 primary agent의 최종 응답을 사용자에게 보내기 전에 검사하고, 위험하면 안전 문구로 대체합니다.

### 이해 확인 문제
문제:
`PrimarySafetyDemoAgent`가 빈 문자열을 반환하면 왜 오류인가요?

풀이:
사용자에게 보여줄 검증 가능한 응답이 없기 때문입니다.

정답:
final output이 없으면 안전한 완료로 볼 수 없습니다.

왜 이 문제가 필요한가:
SDK finalOutput도 workflow가 검증해야 하는 계약임을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 18의 output filtering은 모델을 믿지 말라는 뜻이 아니라, 모델 출력과 사용자 사이에 명시적인 검사층을 두라는 뜻입니다. 이 파일은 OpenAI SDK의 output guardrail 정의와 TypeScript evaluator를 함께 두어, final output 검증과 safe fallback을 테스트 가능한 구조로 보여줍니다.

### 이해 확인 문제
문제:
`decision`과 `safeMessage`를 따로 두면 어떤 설계 이점이 있나요?

풀이:
정책 위반 원인과 사용자에게 보여줄 대체 응답을 각각 검증할 수 있습니다.

정답:
감지 결과와 사용자 응답 경계를 분리할 수 있습니다.

왜 이 문제가 필요한가:
운영 가능한 guardrail은 왜 막혔는지와 무엇을 보여줄지를 모두 설명해야 하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: output guardrail은 final output 뒤에서 사용자 노출 전 검사합니다.
- 2단계에서 알아야 할 핵심: blocked output은 safe message로 대체해야 합니다.
- 원문이 말하는 핵심: 출력 필터링은 부적절한 응답이 사용자에게 나가기 전에 막습니다.
- 문제를 통해 확인해야 할 핵심: 탐지와 대체 응답을 분리해야 테스트할 수 있습니다.
