# OpenAI Search-Grounded RAG 코드 설명

확인한 범위: `14-knowledge-retrieval-rag/openai-search-grounded-rag.ts`의 `SearchProvider`, `RetrievedSource`, `runOpenAiSearchGroundedRag()`입니다. 이 코드는 Google Search 기반 RAG 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 역할과 instructions를 가진 실행 단위입니다. `Runner.run(agent, input)`은 그 agent에게 문자열 입력을 넘겨 `finalOutput`을 받습니다. 중요한 점은 local variable에 있는 검색 결과를 모델이 자동으로 보지 못한다는 것입니다. 검색 결과는 반드시 `input` 문자열 안에 들어가야 model-visible context가 됩니다.

이 단계의 핵심 요약 3줄

- `Agent`는 답변 역할을 정의하고 `Runner.run()`은 실행을 담당합니다.
- 검색 결과는 SDK가 자동으로 읽는 상태가 아닙니다.
- RAG workflow는 retrieved source를 prompt context로 변환해야 합니다.

### 이해 확인 문제
문제:
`SearchProvider.search()` 결과를 `Runner.run()` 입력에 넣지 않으면 어떤 문제가 생기나요?

풀이:
검색 결과가 TypeScript local state에만 남고 모델 입력에는 포함되지 않습니다.

정답:
agent가 검색 결과를 근거로 답할 수 없습니다.

왜 이 문제가 필요한가:
RAG에서 retrieval과 generation 사이의 연결이 자동이 아니라 명시적 배선이라는 점을 확인하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 14의 검색 기반 RAG는 외부 검색 결과를 가져와 LLM 답변을 최신 정보에 grounded하게 만듭니다. 이 파일은 실제 Google Search API 대신 `SearchProvider` interface를 둡니다. 그래서 테스트는 fake provider로 query 전달, source formatting, citation 추적을 검증할 수 있습니다. 모델 실행은 공유 Codex OAuth runner가 맡고, workflow는 `AgentRunner` 계약만 의존합니다.

이 단계의 핵심 요약 3줄

- `SearchProvider`는 외부 검색 API를 대체할 수 있는 test seam입니다.
- `RetrievedSource`는 title, excerpt, url을 가진 검색 근거 계약입니다.
- citation은 답변 근거 URL을 구조적으로 남기기 위한 결과 필드입니다.

### 이해 확인 문제
문제:
이 예제에서 `citations` 배열을 따로 반환하는 이유는 무엇인가요?

풀이:
답변 문자열만으로는 어떤 URL을 근거로 삼았는지 안정적으로 검사하기 어렵습니다.

정답:
출처 URL을 관찰 가능하고 테스트 가능한 계약으로 만들기 위해서입니다.

왜 이 문제가 필요한가:
RAG의 신뢰성은 답변 내용뿐 아니라 근거 출처 추적에서도 생기기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiSearchGroundedRag()`는 질문을 받고 `SearchProvider.search(question)`을 호출합니다. 검색 결과는 `mapRetrievedSources()`로 `RetrievedSource`가 되고, `formatRetrievedSources()`를 통해 title, excerpt, URL이 포함된 문자열 context가 됩니다. 그 다음 `SearchGroundedRagAgent`가 이 context와 질문을 함께 받아 답변합니다. 빈 답변은 실패로 처리합니다.

한 문장 요약:
검색 결과를 명시적으로 agent input에 넣고, 답변과 citation을 함께 반환하는 RAG 예제입니다.

### 이해 확인 문제
문제:
`SearchGroundedRagAgent`의 input에는 어떤 두 가지 큰 덩어리가 들어가나요?

풀이:
검색된 source context와 사용자의 question이 함께 들어갑니다.

정답:
`Retrieved sources`와 `User question`입니다.

왜 이 문제가 필요한가:
검색 결과가 모델에 전달되는 실제 경로를 코드 수준에서 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 검색과 답변을 하나의 모호한 모델 호출로 합치지 않습니다. TypeScript workflow가 검색 provider를 호출하고, retrieved source와 citation을 만들고, OpenAI `Agent`에는 이미 정리된 context를 넘깁니다. 이렇게 하면 학습자는 Chapter 14의 RAG가 retrieval, augmentation, generation, citation 추적이라는 분리된 단계로 구성된다는 점을 볼 수 있습니다.

### 이해 확인 문제
문제:
fake `SearchProvider`를 테스트에 넣을 수 있으면 어떤 장점이 있나요?

풀이:
외부 네트워크나 검색 품질에 의존하지 않고 RAG 배선 자체를 검증할 수 있습니다.

정답:
검색 API 없이 query, context, citation 계약을 테스트할 수 있습니다.

왜 이 문제가 필요한가:
학습용 코드는 외부 서비스 통합보다 pattern 구조를 먼저 고정해야 하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()` 입력에 들어간 context만 agent가 볼 수 있습니다.
- 2단계에서 알아야 할 핵심: `SearchProvider`와 `RetrievedSource`가 검색 기반 RAG의 test seam입니다.
- 원문이 말하는 핵심: 외부 검색 정보를 붙여 답변을 최신 근거에 연결합니다.
- 문제를 통해 확인해야 할 핵심: 검색 결과, prompt context, citation을 분리해 추적해야 합니다.
