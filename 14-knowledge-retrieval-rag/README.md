# 14 Knowledge Retrieval (RAG)

이 단원은 LLM이 내부 학습 지식만으로 답하지 않고, 외부 지식 검색, 문서 chunk, embedding/vector search, graph relationship, source validation을 통해 답변을 grounded하게 만드는 방법을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 14 시작: the Agentic Design Patterns book 213쪽
- Chapter 14 끝: the Agentic Design Patterns book 230쪽
- Chapter 15 시작: the Agentic Design Patterns book 231쪽

## 학습 순서

1. 먼저 search-grounded RAG가 외부 검색 결과를 model-visible context와 citation으로 바꾸는 흐름을 읽습니다.
2. 그다음 vector RAG가 문서를 chunk로 나누고 embedding similarity로 top-k context를 고르는 방식을 확인합니다.
3. GraphRAG에서 node와 edge relationship이 multi-hop synthesis evidence가 되는 방식을 읽습니다.
4. 마지막으로 Agentic RAG가 source freshness, authority, conflict, knowledge gap을 평가하고 fallback search를 쓰는 흐름을 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI search-grounded RAG 코드](./openai-search-grounded-rag.ts) / [설명](./docs/openai-search-grounded-rag-explanation.md)
- [OpenAI vector RAG pipeline 코드](./openai-vector-rag-pipeline.ts) / [설명](./docs/openai-vector-rag-pipeline-explanation.md)
- [OpenAI GraphRAG synthesis 코드](./openai-graphrag-synthesis.ts) / [설명](./docs/openai-graphrag-synthesis-explanation.md)
- [OpenAI Agentic RAG validation 코드](./openai-agentic-rag-validation.ts) / [설명](./docs/openai-agentic-rag-validation-explanation.md)
- [Chapter 14 학습 문제 30개](./docs/chapter-14-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- RAG는 검색한 외부 정보를 prompt context로 붙여 LLM 답변을 더 최신이고 검증 가능한 근거에 연결합니다.
- chunking은 큰 문서를 작은 조각으로 나누어 질문과 관련 있는 일부만 모델에 넣게 합니다.
- vector search는 embedding similarity로 의미가 가까운 chunk를 고르고, GraphRAG는 node와 edge 관계로 복잡한 질문의 evidence를 만듭니다.
- Agentic RAG는 검색 결과를 수동적으로 받아들이지 않고 source authority, freshness, conflict, knowledge gap을 평가합니다.
- 이 장의 예제는 실제 검색 API, vector DB, graph DB, 모델 호출 없이 fake runner와 in-memory seam으로 검증할 수 있습니다.
