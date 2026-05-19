# OpenAI Sequential Model Fallback 코드 설명

확인한 범위: `16-resource-aware-optimization/openai-sequential-model-fallback.ts`의 `runOpenAiSequentialModelFallback`, `ModelCaller`, `ModelCandidate`, `ModelFallbackAttempt`입니다. 이 코드는 Resource-Aware Optimization의 sequential model fallback을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

Codex OAuth runner는 같은 `ModelCaller` seam 뒤에서 후보 모델 호출을 수행할 수 있습니다. 그러나 primary model이 실패했을 때 다음 모델로 넘어갈지는 workflow가 명시적으로 관리해야 합니다. 이 파일은 실제 Codex OAuth 호출과 fake test caller를 같은 계약으로 다룹니다. fallback loop는 workflow가 관리하고, 각 시도는 `ModelFallbackAttempt`에 남깁니다.

이 단계의 핵심 요약 3줄

- model call 실패는 다음 후보로 넘어갈 수 있는 구조로 받아야 합니다.
- `ModelCaller`는 실제 API와 테스트 fake를 분리하는 seam입니다.
- attempt log는 어떤 모델이 왜 실패했는지 보존합니다.

### 이해 확인 문제
문제:
primary model 실패를 즉시 throw하면 sequential fallback에서 무엇을 하기 어려워지나요?

풀이:
다음 후보 모델을 호출하기 전에 함수가 끝나 버립니다.

정답:
fallback 후보를 순서대로 시도하기 어렵습니다.

왜 이 문제가 필요한가:
fallback은 실패를 종료가 아니라 다음 경로 선택의 입력으로 다루기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 16은 OpenRouter의 automated model selection과 sequential model fallback을 resource-aware optimization 예로 설명합니다. 이 TypeScript 예제는 sequential fallback을 vendor 기능에 묶지 않고 `ModelCandidate` 배열과 `ModelCaller.call()` 계약으로 표현합니다. 각 후보는 label, model name, estimated cost, estimated latency를 가집니다.

이 단계의 핵심 요약 3줄

- `ModelCandidate`는 fallback 후보의 순서와 resource estimate를 담습니다.
- `ModelCallResult`는 성공과 실패를 discriminated union으로 표현합니다.
- 모든 실패는 attempt log에 남고 다음 후보로 넘어갑니다.

### 이해 확인 문제
문제:
`estimatedCostUnits`와 `estimatedLatencyMs`가 attempt에 함께 남는 이유는 무엇인가요?

풀이:
나중에 어떤 후보가 비용이나 지연시간 측면에서 적절했는지 평가할 수 있어야 합니다.

정답:
fallback 결과를 resource policy 개선 근거로 쓰기 위해서입니다.

왜 이 문제가 필요한가:
16장의 fallback은 단순 장애 대응이 아니라 비용과 시간 최적화의 일부이기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiSequentialModelFallback()`은 후보 배열을 앞에서부터 순회합니다. `ModelCaller.call()`이 `{ ok: false }`를 반환하면 error code와 message를 attempt에 기록하고 다음 후보로 넘어갑니다. `{ ok: true }`를 반환하면 output을 문자열로 검증하고, 첫 후보 성공이면 `primary_succeeded`, 이후 후보 성공이면 `recovered`를 반환합니다. 모든 후보가 실패하면 `failed`와 전체 attempt log를 반환합니다.

한 문장 요약:
이 파일은 primary model 실패를 기록한 뒤 다음 model candidate로 회복하는 sequential fallback workflow입니다.

### 이해 확인 문제
문제:
두 번째 후보가 성공하면 status가 왜 `primary_succeeded`가 아니라 `recovered`인가요?

풀이:
첫 번째 경로는 실패했고 fallback 경로가 서비스를 회복했기 때문입니다.

정답:
fallback을 통한 회복을 primary success와 구분하기 위해서입니다.

왜 이 문제가 필요한가:
최종 답변만 보면 회복 경로가 있었는지 알 수 없기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 OpenRouter식 fallback 개념을 Codex OAuth 기반 TypeScript workflow로 읽게 합니다. 모델 후보와 resource estimate는 코드의 typed state이고, 실제 호출은 `ModelCaller`가 담당합니다. 테스트는 primary가 rate limit으로 실패하고 fallback이 성공하는 흐름을 네트워크 없이 재현합니다. 이 구조를 이해하면 fallback이 “에러가 나면 다른 모델을 써 본다”가 아니라, 실패와 회복을 기록하는 resource-aware execution path임을 볼 수 있습니다.

### 이해 확인 문제
문제:
`SequentialModelFallbackResult`에 `attempts`가 빠지면 어떤 학습 정보가 사라지나요?

풀이:
어떤 후보가 실패했고 어떤 후보가 성공했는지, 비용과 지연시간 추정이 어땠는지 알 수 없습니다.

정답:
fallback 실행 이력과 resource policy 평가 근거가 사라집니다.

왜 이 문제가 필요한가:
resource-aware system은 실패 이력을 다음 최적화의 입력으로 써야 하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: primary model 실패는 fallback 후보를 시도하는 입력이 될 수 있습니다.
- 2단계에서 알아야 할 핵심: 후보 모델과 호출 결과는 typed seam으로 분리합니다.
- 원문이 말하는 핵심: sequential fallback은 서비스 연속성과 cost optimization을 지원합니다.
- 문제를 통해 확인해야 할 핵심: final answer와 attempt log를 함께 봐야 fallback을 검증할 수 있습니다.
