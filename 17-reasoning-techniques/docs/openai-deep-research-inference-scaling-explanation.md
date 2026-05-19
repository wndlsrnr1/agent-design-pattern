# OpenAI Deep Research Inference Scaling 코드 설명

확인한 범위: `17-reasoning-techniques/openai-deep-research-inference-scaling.ts`의 `SearchClient`, `SearchRound`, `buildFollowUpQuery`, `runOpenAiDeepResearchInferenceScaling`입니다. 이 코드는 Deep Research와 Scaling Inference Law를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 synthesis agent는 검색 결과를 읽어 보고서를 작성할 수 있지만, 검색 round와 예산 관리는 애플리케이션 코드가 맡아야 합니다. inference scaling은 더 큰 모델만 의미하지 않고, 추론 시점에 더 많은 검색, 검토, 후보 생성을 배정하는 설계입니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 synthesis agent 실행 지점입니다.
- 검색 예산은 TypeScript workflow가 관리합니다.
- inference scaling은 추론 중 추가 작업량 배정입니다.

### 이해 확인 문제
문제:
`searchBudget`이 3이면 synthesis agent가 자동으로 검색을 세 번 하나요?

풀이:
아닙니다. TypeScript loop가 `SearchClient.search()`를 세 번 호출합니다.

정답:
자동 검색이 아니라 workflow 검색 loop입니다.

왜 이 문제가 필요한가:
agent 실행과 외부 조사 orchestration을 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Deep Research는 initial exploration, reasoning/refinement, follow-up inquiry, final synthesis로 구성됩니다. 이 파일에서 `SearchClient`는 검색 seam이고, `SearchRound`는 각 조사 round의 evidence log입니다. `buildSynthesisPrompt()`는 그 log를 agent 입력으로 바꿉니다.

이 단계의 핵심 요약 3줄

- `SearchClient` 덕분에 네트워크 없는 테스트가 가능합니다.
- `SearchRound`는 query와 results를 함께 보존합니다.
- synthesis prompt는 search budget 사용량을 명시합니다.

### 이해 확인 문제
문제:
`SearchRound`에 query와 results를 함께 저장하는 이유는 무엇인가요?

풀이:
어떤 질문으로 어떤 근거가 나왔는지 연결해야 follow-up과 final synthesis를 추적할 수 있습니다.

정답:
검색 근거의 출처를 보존하기 위해서입니다.

왜 이 문제가 필요한가:
Deep Research는 근거 없는 최종 요약이 아니라 조사 과정이 있는 workflow입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiDeepResearchInferenceScaling()`은 첫 round에서 원래 query를 검색합니다. 이후 round는 `buildFollowUpQuery()`로 이전 결과 기반 follow-up query를 만들고 검색합니다. 모든 round가 끝나면 `DeepResearchSynthesisAgent`가 evidence log를 보고 최종 보고서를 작성합니다.

한 문장 요약:
이 파일은 검색 예산을 명시적으로 소비한 뒤 축적된 evidence를 OpenAI synthesis agent에 넘깁니다.

### 이해 확인 문제
문제:
최종 보고서가 비어 있으면 오류를 내는 이유는 무엇인가요?

풀이:
검색 예산을 사용했더라도 synthesis 결과가 비어 있으면 사용자에게 제공할 학습 결과가 없기 때문입니다.

정답:
빈 final report는 유효한 workflow 결과가 아니기 때문입니다.

왜 이 문제가 필요한가:
외부 근거 수집과 최종 출력 검증은 둘 다 필요합니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제는 Scaling Inference Law를 추상 설명으로 끝내지 않고, `searchBudget`과 `searchRounds`라는 읽을 수 있는 상태로 표현합니다. 더 많은 추론 자원을 쓴다는 말은 여기서 더 많은 follow-up inquiry와 evidence synthesis를 수행한다는 뜻입니다.

### 이해 확인 문제
문제:
fake `SearchClient`를 쓰는 테스트가 확인하는 핵심은 무엇인가요?

풀이:
실제 웹 검색 품질이 아니라 search budget만큼 query가 실행되고 synthesis 입력에 들어가는지를 확인합니다.

정답:
budgeted search workflow 계약입니다.

왜 이 문제가 필요한가:
외부 API 품질과 코드 구조 검증을 분리하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 검색 예산은 SDK가 아니라 workflow가 관리합니다.
- 2단계에서 알아야 할 핵심: SearchClient seam과 SearchRound가 테스트 가능한 조사 상태입니다.
- 원문이 말하는 핵심: inference-time compute를 늘리면 복잡한 조사 품질을 높일 수 있습니다.
- 문제를 통해 확인해야 할 핵심: searchRounds와 synthesis prompt가 최종 보고서의 근거입니다.
