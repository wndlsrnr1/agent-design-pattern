# OpenAI Vector RAG Pipeline 코드 설명

확인한 범위: `14-knowledge-retrieval-rag/openai-vector-rag-pipeline.ts`의 `DocumentChunk`, `EmbeddingProvider`, `VectorStore`, `runOpenAiVectorRagPipeline()`입니다. 이 코드는 LangChain/Weaviate 스타일의 vector RAG pipeline을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI `Agent`는 검색된 context를 읽고 답변을 만들 수 있지만, 문서 chunking이나 vector search를 자동 수행하지 않습니다. `Runner.run()`에 들어가는 입력은 이미 workflow가 골라낸 chunk context입니다. 따라서 문서 전처리, embedding, top-k retrieval은 모델 호출 전에 TypeScript가 명시적으로 처리해야 합니다.

이 단계의 핵심 요약 3줄

- agent는 vector DB를 자동으로 뒤지지 않습니다.
- `Runner.run()`은 이미 만들어진 context를 받아 답변합니다.
- vector RAG는 generation 전에 retrieval pipeline이 필요합니다.

### 이해 확인 문제
문제:
문서를 vector store에 저장하기만 하면 agent가 자동으로 관련 chunk를 선택하나요?

풀이:
아닙니다. query embedding을 만들고 `VectorStore.search()`를 호출해야 합니다.

정답:
자동으로 선택하지 않습니다.

왜 이 문제가 필요한가:
vector RAG의 retrieval 단계가 명시적 workflow라는 점을 확인하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 14의 LangChain 예제는 문서를 작은 chunk로 나누고, embedding을 만든 뒤, vector store에서 질문과 가까운 chunk를 검색합니다. 이 파일에서는 실제 embedding API나 Weaviate 대신 `EmbeddingProvider`와 `VectorStore` interface를 사용합니다. `createInMemoryVectorStore()`는 테스트와 학습을 위한 간단한 저장소이고, `RetrievalMatch`는 선택된 chunk와 score를 함께 남깁니다.

이 단계의 핵심 요약 3줄

- `DocumentChunk`는 원문 문서의 작은 검색 단위입니다.
- `EmbeddingProvider`는 텍스트를 숫자 벡터로 바꾸는 seam입니다.
- `RetrievalMatch`는 top-k 검색 결과와 score를 보존합니다.

### 이해 확인 문제
문제:
`RetrievalMatch`에 `score`가 있는 이유는 무엇인가요?

풀이:
어떤 chunk가 왜 더 관련 있다고 선택되었는지 확인하려면 similarity 근거가 필요합니다.

정답:
retrieval 선택 근거를 관찰 가능하게 만들기 위해서입니다.

왜 이 문제가 필요한가:
RAG 답변 품질은 모델뿐 아니라 검색된 context 품질에 크게 의존하기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiVectorRagPipeline()`은 `chunkDocuments()`로 문서를 chunk로 나눕니다. 각 chunk는 `EmbeddingProvider.embed()`로 vector가 되고 `VectorStore.add()`에 저장됩니다. 질문도 embedding한 뒤 `VectorStore.search(questionEmbedding, topK)`로 관련 chunk를 고릅니다. `formatMatches()`가 선택된 chunk만 prompt context로 만들고, `VectorRagAnswerAgent`가 답변을 생성합니다.

한 문장 요약:
문서를 chunk와 vector로 색인한 뒤 질문과 가까운 top-k chunk만 agent input에 넣는 예제입니다.

### 이해 확인 문제
문제:
테스트에서 Justice Breyer 질문에 economy chunk가 prompt에 들어가지 않는지 보는 이유는 무엇인가요?

풀이:
관련 없는 chunk가 들어가면 모델이 불필요한 정보를 근거로 삼을 수 있습니다.

정답:
top-k retrieval이 질문 관련 chunk만 골랐는지 확인하기 위해서입니다.

왜 이 문제가 필요한가:
RAG에서는 "무엇을 검색했는가"가 "어떻게 답했는가"만큼 중요하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 vector RAG를 긴 문서 하나를 모델에 넣는 방식으로 만들지 않습니다. TypeScript workflow가 chunking, embedding, store indexing, top-k retrieval을 처리하고, OpenAI agent는 선택된 chunk context만 읽습니다. 그래서 학습자는 Chapter 14의 embeddings, text similarity, vector database 개념을 외부 인프라 없이 코드로 추적할 수 있습니다.

### 이해 확인 문제
문제:
`chunks`와 `matches`를 모두 result에 반환하는 이유는 무엇인가요?

풀이:
전체 전처리 결과와 실제 답변에 들어간 검색 결과를 비교할 수 있어야 합니다.

정답:
indexing 범위와 retrieval 선택을 함께 검증하기 위해서입니다.

왜 이 문제가 필요한가:
vector RAG의 오류는 chunk 생성 단계와 검색 단계 양쪽에서 생길 수 있기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: agent는 vector retrieval을 자동 수행하지 않습니다.
- 2단계에서 알아야 할 핵심: chunk, embedding, vector store, match score가 pipeline의 핵심 계약입니다.
- 원문이 말하는 핵심: 의미적으로 가까운 chunk를 찾아 답변 context로 사용합니다.
- 문제를 통해 확인해야 할 핵심: top-k context가 정확히 model-visible input으로 들어가는지 봐야 합니다.
