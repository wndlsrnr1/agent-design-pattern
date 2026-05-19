# OpenAI Critique Routing Feedback 코드 설명

확인한 범위: `16-resource-aware-optimization/openai-critique-routing-feedback.ts`의 `runOpenAiCritiqueRoutingFeedback`, `parseCritiqueSignal`, `buildRoutingPolicyRevision`, `RoutingRecord`입니다. 이 코드는 Resource-Aware Optimization의 critique 기반 routing policy 개선을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 critique agent는 새 답변을 만드는 agent가 아니라 실행 결과를 평가하는 agent로 둘 수 있습니다. `Runner.run()`은 critique prompt를 실행하지만, 그 출력은 문자열이나 JSON일 뿐입니다. workflow가 그 결과를 `CritiqueSignal`로 파싱하고 `RoutingPolicyRevision`으로 바꿔야 다음 routing policy 개선에 쓸 수 있습니다.

이 단계의 핵심 요약 3줄

- critique agent는 answer agent의 실행 결과를 평가합니다.
- critique 출력은 workflow가 구조화해야 정책 신호가 됩니다.
- 점수와 routing 적절성을 분리해야 원인을 잘못 판단하지 않습니다.

### 이해 확인 문제
문제:
critique agent가 “답변이 나쁘다”라고만 말하면 routing policy를 바로 고칠 수 있을까요?

풀이:
답변이 나쁜 이유가 모델 선택 때문인지, instructions 때문인지, context 부족 때문인지 구분해야 합니다.

정답:
바로 고치기 어렵습니다. routing 적절성 판단이 함께 필요합니다.

왜 이 문제가 필요한가:
16장의 critique는 품질 평가와 resource routing 평가를 함께 다루기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`RoutingRecord`는 prompt, classification, selected path, selected model, final answer, budget을 담습니다. `ResourceRoutingCritiqueAgent`는 이 기록을 보고 JSON 형식의 `qualityScore`, `routingWasAppropriate`, `suggestedPolicyChange`를 반환해야 합니다. `parseCritiqueSignal()`은 잘못된 JSON, 누락 필드, 범위를 벗어난 점수를 오류로 처리합니다.

이 단계의 핵심 요약 3줄

- critique 입력은 답변뿐 아니라 routing record 전체입니다.
- `CritiqueSignal`은 점수, routing 판단, 정책 제안을 담습니다.
- 잘못된 critique 출력은 workflow에서 실패로 처리합니다.

### 이해 확인 문제
문제:
`qualityScore`가 0과 1 사이인지 검증하는 이유는 무엇인가요?

풀이:
정책 판단 기준으로 쓰려면 점수 범위가 안정적이어야 합니다.

정답:
critique signal을 신뢰할 수 있는 계약으로 만들기 위해서입니다.

왜 이 문제가 필요한가:
agent 출력도 workflow가 검증해야 하는 데이터라는 점을 배우기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiCritiqueRoutingFeedback()`은 routing record를 critique prompt로 바꿔 agent에게 보냅니다. agent의 JSON 출력은 `parseCritiqueSignal()`을 거쳐 typed signal이 됩니다. `buildRoutingPolicyRevision()`은 routing이 부적절하면 즉시 revision이 필요하다고 보고, routing은 적절했지만 품질 점수가 낮으면 answer instruction이나 context packaging 개선 신호로 기록합니다.

한 문장 요약:
이 파일은 Critique Agent의 평가를 다음 resource routing policy를 고칠 수 있는 구조화된 신호로 바꿉니다.

### 이해 확인 문제
문제:
`routingWasAppropriate`가 false이면 `policyRevision.shouldRevise`는 어떤 값이 되나요?

풀이:
경로 선택 자체가 부적절했다는 뜻이므로 routing policy를 바꿀 필요가 있습니다.

정답:
`true`입니다.

왜 이 문제가 필요한가:
critique 결과가 정책 변경 후보로 연결되는 지점을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제는 16장의 Critique Agent를 “사후 평가자”로 배치합니다. 먼저 model routing 예제가 답변을 만들고, 그 뒤 critique workflow가 선택된 path와 budget이 적절했는지 평가합니다. OpenAI SDK는 critique agent 실행을 담당하고, TypeScript는 JSON 파싱, 점수 검증, policy revision 판단을 담당합니다. 이 분리 덕분에 테스트는 fake runner로 낮은 점수와 잘못된 routing을 재현하고, policy revision signal이 만들어지는지 확인할 수 있습니다.

### 이해 확인 문제
문제:
critique 결과를 `RoutingPolicyRevision`으로 바꾸는 단계가 없으면 어떤 한계가 생기나요?

풀이:
평가 문장은 남지만 다음 routing 정책을 어떻게 바꿀지 실행 가능한 기록이 없습니다.

정답:
feedback이 다음 resource allocation 개선으로 연결되지 않습니다.

왜 이 문제가 필요한가:
resource-aware optimization은 feedback을 운영 가능한 정책 신호로 바꾸는 흐름까지 포함하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: critique agent 출력은 workflow가 해석해야 정책 신호가 됩니다.
- 2단계에서 알아야 할 핵심: routing record 전체를 평가해야 경로 선택 문제를 찾을 수 있습니다.
- 원문이 말하는 핵심: Critique Agent는 suboptimal routing을 찾아 resource allocation을 개선합니다.
- 문제를 통해 확인해야 할 핵심: 점수, routing 판단, revision hint가 구조화되어야 합니다.
