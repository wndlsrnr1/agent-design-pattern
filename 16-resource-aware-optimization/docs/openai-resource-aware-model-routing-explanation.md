# OpenAI Resource-Aware Model Routing 코드 설명

확인한 범위: `16-resource-aware-optimization/openai-resource-aware-model-routing.ts`의 `runOpenAiResourceAwareModelRouting`, `classifyPrompt`, `decideRoutingPath`, `RoutingDecision`입니다. 이 코드는 Resource-Aware Optimization의 prompt 분류와 resource-aware model routing을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 이름, model, instructions를 가진 실행 단위입니다. `Runner.run()`은 agent와 입력을 받아 최종 출력을 돌려줍니다. 하지만 어떤 agent를 실행할지, 검색 결과를 붙일지, budget 때문에 낮은 비용 경로로 갈지는 SDK가 자동으로 정하지 않습니다. 이 파일은 그 결정을 TypeScript workflow가 `RoutingDecision`으로 남기고, 선택된 agent만 `Runner.run()`으로 실행합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 답변 역할을 맡고 `Runner.run()`은 실행을 맡습니다.
- resource-aware routing state는 workflow가 명시적으로 보존합니다.
- fake runner를 주입하면 네트워크 없이 routing 계약을 테스트할 수 있습니다.

### 이해 확인 문제
문제:
`Runner.run()`의 finalOutput만 보면 어떤 routing 정보를 잃을 수 있나요?

풀이:
finalOutput은 답변 문자열일 뿐입니다. classification, 선택된 path, model name, degraded 여부는 별도 타입으로 남겨야 합니다.

정답:
`RoutingDecision`에 들어 있는 실행 경로와 resource decision 정보를 잃을 수 있습니다.

왜 이 문제가 필요한가:
16장의 학습 대상은 답변 내용뿐 아니라 제약 안에서 어떤 경로를 골랐는지이기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 16은 simple prompt에는 빠르고 저렴한 모델, reasoning prompt에는 더 강한 모델, 최신 정보가 필요한 prompt에는 검색 context를 붙인 경로를 사용하라고 설명합니다. 이 파일의 `classifyPrompt()`는 prompt를 `simple | reasoning | internet_search`로 나누고, `decideRoutingPath()`는 `ResourceBudget`의 남은 비용과 지연시간을 보고 strong/search path를 쓸 수 있는지 판단합니다.

이 단계의 핵심 요약 3줄

- `PromptClassification`은 prompt 성격을 세 가지로 제한합니다.
- `ResourceBudget`은 남은 비용과 남은 지연시간을 routing 결정에 넣습니다.
- search path는 검색 결과를 model-visible input으로 변환해야 합니다.

### 이해 확인 문제
문제:
`internet_search` prompt에서 `SearchProvider.search()` 결과를 prompt 문자열에 붙이는 이유는 무엇인가요?

풀이:
검색 결과는 TypeScript local state입니다. 모델이 읽으려면 runner input 안에 포함되어야 합니다.

정답:
검색 결과를 모델이 볼 수 있는 입력으로 연결하기 위해서입니다.

왜 이 문제가 필요한가:
OpenAI SDK workflow에서 local state와 model input이 자동으로 연결되지 않는다는 점을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiResourceAwareModelRouting()`은 실행 설정, prompt, budget, runner, search provider를 옵션으로 받습니다. prompt를 분류한 뒤 `decideRoutingPath()`로 fast, strong, search-grounded, degraded-fast 중 하나를 고릅니다. 검색 경로에서는 `formatSearchContext()`로 검색 결과를 정리하고 `SearchGroundedAnswerAgent`를 실행합니다. 출력은 `toTextOutput()`으로 문자열화하고, 빈 문자열이면 성공으로 처리하지 않습니다.

한 문장 요약:
이 파일은 prompt 난이도와 resource budget을 함께 보고 어떤 OpenAI agent path를 실행할지 결정합니다.

### 이해 확인 문제
문제:
reasoning prompt인데 remaining budget이 낮으면 어떤 path가 선택될 수 있나요?

풀이:
strong model은 예상 비용과 지연시간이 더 크므로 budget이 부족하면 fast model로 낮춰야 합니다.

정답:
`degraded_fast_model`입니다.

왜 이 문제가 필요한가:
resource-aware optimization은 항상 최고 품질 경로가 아니라 제약 안의 실행 가능 경로를 고르는 패턴이기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일의 핵심은 routing 결정을 모델에게 완전히 맡기지 않는 것입니다. 모델은 선택된 path에서 답변을 생성하지만, workflow는 classification, budget check, search context 구성, degraded 여부를 명시적으로 관리합니다. 그래서 테스트는 실제 API 없이도 짧은 prompt가 fast model로 가는지, reasoning prompt가 strong model로 가는지, 최신 정보 prompt가 검색 결과를 포함하는지, budget 부족 시 degraded path로 가는지 검증할 수 있습니다.

### 이해 확인 문제
문제:
`ResourceAwareRoutingResult`에 `decision`, `searchResults`, `degraded`가 함께 들어가는 이유는 무엇인가요?

풀이:
최종 답변만으로는 실행 경로와 resource 제약의 영향을 알 수 없습니다.

정답:
최종 답변과 실행 경로를 함께 검증하고 학습하기 위해서입니다.

왜 이 문제가 필요한가:
agentic workflow는 출력뿐 아니라 배선과 상태 흐름을 읽어야 제대로 이해됩니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Agent`와 `Runner.run()`은 실행을 맡고 routing state는 workflow가 보존합니다.
- 2단계에서 알아야 할 핵심: prompt 분류와 budget check가 model path를 결정합니다.
- 원문이 말하는 핵심: 비용, 지연시간, 품질 tradeoff를 보고 실행 경로를 고릅니다.
- 문제를 통해 확인해야 할 핵심: 검색 context와 degraded path는 명시적으로 연결되고 검증되어야 합니다.
