# OpenAI GraphRAG Synthesis 코드 설명

확인한 범위: `14-knowledge-retrieval-rag/openai-graphrag-synthesis.ts`의 `KnowledgeNode`, `KnowledgeEdge`, `GraphEvidence`, `runOpenAiGraphRagSynthesis()`입니다. 이 코드는 GraphRAG 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI `Agent`와 `Runner.run()`은 주어진 입력을 바탕으로 답변을 생성합니다. 하지만 graph node와 edge를 순회해서 evidence를 고르는 일은 자동으로 일어나지 않습니다. GraphRAG에서는 graph retriever가 관계 기반 evidence를 만들고, agent는 그 evidence를 읽고 종합합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 graph DB 조회를 자동 수행하지 않습니다.
- graph relationship은 workflow가 prompt context로 바꿔야 합니다.
- agent는 이미 정리된 graph evidence를 바탕으로 답변합니다.

### 이해 확인 문제
문제:
`KnowledgeEdge`를 정의하는 것만으로 agent가 edge를 따라가나요?

풀이:
아닙니다. `GraphRetriever.retrieve()` 같은 workflow 단계가 edge를 evidence로 바꿔야 합니다.

정답:
자동으로 따라가지 않습니다.

왜 이 문제가 필요한가:
GraphRAG의 retrieval 단계와 OpenAI agent 실행 단계를 분리해서 이해하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 14는 GraphRAG가 graph relationship을 이용해 서로 연결된 정보를 종합할 수 있다고 설명합니다. 이 파일에서 `KnowledgeNode`는 entity나 사실 단위이고, `KnowledgeEdge`는 node 사이의 관계입니다. `GraphEvidence`는 source node, relation, target node를 함께 담아 어떤 경로로 정보가 선택되었는지 남깁니다.

이 단계의 핵심 요약 3줄

- `KnowledgeNode`는 graph 안의 정보 단위입니다.
- `KnowledgeEdge`는 정보 사이의 관계 이름을 담습니다.
- `GraphEvidence`는 relation을 포함한 검색 근거입니다.

### 이해 확인 문제
문제:
`GraphEvidence`가 relation 이름을 담아야 하는 이유는 무엇인가요?

풀이:
target node만 알면 왜 그 정보가 질문과 연결되는지 알기 어렵습니다.

정답:
source와 target이 어떤 의미로 연결되었는지 설명하기 위해서입니다.

왜 이 문제가 필요한가:
GraphRAG는 정보 조각뿐 아니라 관계 자체가 답변 근거가 되기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`createInMemoryGraphRetriever()`는 node와 edge 목록으로 간단한 retriever를 만듭니다. `runOpenAiGraphRagSynthesis()`는 질문과 `startNodeId`를 받아 관계 evidence를 가져옵니다. `formatGraphEvidence()`는 `Product Alpha --has_pricing--> Alpha Price` 같은 형태로 관계를 prompt에 넣고, `GraphRagSynthesisAgent`가 그 evidence를 바탕으로 답변합니다.

한 문장 요약:
graph 관계를 evidence 문자열로 바꿔 multi-hop 답변 agent에게 전달하는 GraphRAG 예제입니다.

### 이해 확인 문제
문제:
테스트가 `has_pricing`과 `compared_with`가 input에 들어가는지 확인하는 이유는 무엇인가요?

풀이:
두 관계가 들어가야 가격 정보와 경쟁 제품 비교가 같은 질문 안에서 연결됩니다.

정답:
multi-hop synthesis에 필요한 relation evidence가 모델 입력에 포함되는지 확인하기 위해서입니다.

왜 이 문제가 필요한가:
GraphRAG의 강점은 관계를 통한 종합 답변에 있기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 graph traversal을 모델의 암묵적 추론으로 남기지 않습니다. TypeScript retriever가 어떤 node에서 어떤 edge를 따라 어떤 target을 선택했는지 `GraphEvidence`로 남깁니다. OpenAI agent는 그 evidence를 사용해 답변합니다. 그래서 학습자는 GraphRAG를 graph 구조, retrieval evidence, generation 단계가 분리된 workflow로 읽을 수 있습니다.

### 이해 확인 문제
문제:
`evidence`를 최종 result에 반환하면 무엇을 검증할 수 있나요?

풀이:
답변이 어떤 relationship 경로를 근거로 만들어졌는지 확인할 수 있습니다.

정답:
graph retrieval 경로와 최종 답변의 근거를 검증할 수 있습니다.

왜 이 문제가 필요한가:
GraphRAG는 결과보다도 연결 근거를 추적하는 능력이 중요하기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: OpenAI agent는 graph를 자동 탐색하지 않습니다.
- 2단계에서 알아야 할 핵심: node, edge, relation evidence가 GraphRAG의 주요 계약입니다.
- 원문이 말하는 핵심: 관계 구조를 활용해 복잡한 질문에 필요한 정보를 종합합니다.
- 문제를 통해 확인해야 할 핵심: relation evidence가 prompt와 result에 남아야 합니다.
