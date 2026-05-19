# Chapter 14 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 14(213-230쪽), `14-knowledge-retrieval-rag/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Knowledge Retrieval과 RAG 패턴의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- RAG는 LLM이 자체 학습 지식만 사용하지 않고 외부 지식을 검색해 prompt context로 활용하게 하는 패턴이다.
- Embedding은 텍스트를 의미 비교가 가능한 수치 표현으로 바꾸며, vector search는 의미적으로 가까운 chunk를 찾는다.
- Chunking은 큰 문서를 검색 가능한 작은 단위로 나누는 과정이며, chunk 품질은 retrieval 품질에 직접 영향을 준다.
- Vector database는 embedding 저장과 similarity search에 특화된 저장소이다.
- GraphRAG는 문서 조각뿐 아니라 entity와 관계를 활용해 복잡한 evidence를 구성한다.
- Agentic RAG는 검색 결과를 그대로 쓰지 않고 source authority, freshness, conflict, gap을 평가한다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: RAG 패턴의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. LLM이 외부 정보를 검색하지 못하게 막는 것이다.
B. 검색한 외부 정보를 LLM 입력 맥락으로 붙여 더 근거 있는 답변을 만들게 하는 것이다.
C. 모든 질문을 vector database에 저장만 하고 답하지 않는 것이다.
D. 모델의 학습 데이터를 즉시 다시 훈련하는 것이다.
정답: B
해설: RAG는 retrieval과 generation을 결합해 모델의 답변을 외부 knowledge source에 연결한다.
오답 해설: A는 retrieval을 금지하고, C는 generation이 빠졌으며, D는 RAG가 아니라 training에 가깝다.
출제 의도: RAG의 기본 정의를 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: RAG의 기본 흐름을 세 단계로 쓰시오.
정답: 질문을 분석하고 관련 정보를 검색한 뒤, 검색 결과를 context로 넣어 답변을 생성한다.
해설: 실제 구현에서는 chunking, embedding, ranking, validation 같은 단계가 추가될 수 있다.
출제 의도: retrieval-augmented generation의 기본 순서를 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: RAG가 LLM의 한계를 보완하는 방식과 여전히 남는 한계를 설명하시오.
정답: RAG는 최신 정보나 사내 문서처럼 모델 학습 시점에 없던 정보를 검색해 답변 근거로 사용할 수 있게 한다. 그러나 검색 결과가 부정확하거나 오래되었거나 질문과 맞지 않으면 답변도 흔들릴 수 있으므로 retrieval 품질과 source validation이 중요하다.
해설: RAG는 환각을 줄일 수 있지만 검색과 근거 선택 자체가 새로운 실패 지점이 된다.
출제 의도: RAG의 장점과 한계를 함께 이해한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: embedding의 역할로 가장 적절한 것은 무엇인가?
선택지:
A. 문서를 사람이 읽을 수 없게 암호화하는 것이다.
B. 텍스트를 의미 비교가 가능한 수치 벡터로 표현하는 것이다.
C. 답변을 무조건 길게 만드는 것이다.
D. 검색 결과를 모두 삭제하는 것이다.
정답: B
해설: embedding은 문장의 의미적 유사성을 계산할 수 있게 하는 표현이다.
오답 해설: A, C, D는 embedding의 목적과 다르다.
출제 의도: embedding과 semantic search의 기반을 확인한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: chunking이 필요한 이유를 한 문장으로 설명하시오.
정답: 큰 문서를 검색과 모델 입력에 적합한 작은 단위로 나누어 질문과 관련 있는 부분만 효율적으로 찾고 사용할 수 있게 하기 위해서다.
해설: chunk가 너무 크거나 작으면 retrieval 품질과 context 구성 품질이 떨어질 수 있다.
출제 의도: chunking의 목적을 이해한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: keyword search와 vector search의 차이를 설명하시오.
정답: keyword search는 단어 일치나 문자열 패턴에 강하고, vector search는 embedding similarity를 이용해 표현이 달라도 의미가 비슷한 내용을 찾는 데 강하다. 그러나 vector search도 부정확한 embedding이나 잘못된 chunk에 영향을 받는다.
해설: RAG 시스템은 질문과 자료 특성에 따라 검색 방식을 조합할 수 있다.
출제 의도: 검색 방식의 차이를 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: RAG에서 retrieval 품질이 낮을 때 발생할 수 있는 문제로 가장 적절한 것은 무엇인가?
선택지:
A. 모델이 관련 없는 context를 근거로 답하거나 중요한 근거를 놓칠 수 있다.
B. 답변 생성 단계가 항상 완벽해진다.
C. source citation이 자동으로 정확해진다.
D. chunking이 필요 없어져 시스템이 단순해진다.
정답: A
해설: RAG는 검색 결과를 답변 근거로 쓰므로 retrieval 실패가 generation 실패로 이어질 수 있다.
오답 해설: B-D는 retrieval 품질 문제를 무시한 설명이다.
출제 의도: retrieval과 generation의 의존 관계를 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: vector database가 RAG에서 맡는 주된 역할을 쓰시오.
정답: 문서 chunk의 embedding을 저장하고 질문 embedding과 유사한 chunk를 검색하는 역할이다.
해설: vector database는 의미 기반 retrieval을 효율적으로 수행하기 위한 저장소다.
출제 의도: vector DB의 책임을 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: 검색된 자료를 그대로 답변에 사용하는 것이 위험한 이유를 설명하시오.
정답: 검색 결과가 오래되었거나 권위가 낮거나 서로 충돌할 수 있고, 질문에 필요한 정보를 충분히 포함하지 않을 수도 있다. 따라서 source authority, freshness, conflict, knowledge gap을 확인해야 한다.
해설: Agentic RAG는 retrieval 후 validation과 판단을 추가해 이 위험을 줄인다.
출제 의도: 검색 결과 검증의 필요성을 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: GraphRAG가 일반 vector RAG와 구분되는 점으로 가장 적절한 것은 무엇인가?
선택지:
A. 모든 검색을 금지한다.
B. embedding을 절대 사용하지 않는다.
C. entity와 relationship 같은 graph 구조를 활용해 근거를 구성할 수 있다.
D. 답변 생성을 하지 않는다.
정답: C
해설: GraphRAG는 문서 조각 간 관계와 지식 그래프를 활용해 복잡한 질문에 대한 evidence를 만들 수 있다.
오답 해설: A, B, D는 GraphRAG의 의미와 맞지 않는다.
출제 의도: GraphRAG의 특징을 이해한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: Agentic RAG가 표준 RAG보다 추가로 수행하는 판단 두 가지를 쓰시오.
정답: source authority 평가, freshness 확인, 검색 결과 충돌 감지, knowledge gap 판단, 추가 검색 결정 등이 있다.
해설: Agentic RAG는 검색 결과를 수동적으로 붙이는 데서 끝나지 않는다.
출제 의도: Agentic RAG의 추가 책임을 확인한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 사내 규정 Q&A 시스템을 RAG로 만든다면 어떤 자료 처리와 검증이 필요한지 설명하시오.
정답: 규정 문서를 chunk로 나누고 embedding을 만들어 검색 가능하게 해야 한다. 답변 시 관련 chunk를 찾아 context로 넣고, 문서 버전이나 시행일 같은 freshness를 확인해야 한다. 규정 간 충돌이 있으면 단정하지 않고 최신 또는 권위 있는 source를 우선해야 한다.
해설: 사내 규정은 최신성, 권위, citation이 중요하므로 단순 similarity search만으로는 부족할 수 있다.
출제 의도: RAG 설계를 실제 업무 자료에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: chunk 크기를 정할 때 고려할 점으로 가장 적절한 것은 무엇인가?
선택지:
A. 의미 단위가 깨지지 않으면서도 검색과 context 입력에 부담이 크지 않게 해야 한다.
B. 모든 문서를 한 chunk로 만들어야 한다.
C. 모든 문장을 한 글자씩 나눠야 한다.
D. chunk 크기는 검색 품질과 무관하다.
정답: A
해설: chunking은 의미 보존과 검색 효율 사이의 균형을 잡아야 한다.
오답 해설: B와 C는 극단적이고, D는 잘못된 설명이다.
출제 의도: chunking trade-off를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: semantic similarity와 text similarity의 차이를 간단히 쓰시오.
정답: text similarity는 표면적 문장이나 단어 유사성에 가깝고, semantic similarity는 표현이 달라도 의미가 얼마나 가까운지를 본다.
해설: embedding 기반 검색은 주로 semantic similarity를 활용한다.
출제 의도: similarity 개념을 구분한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: RAG 답변에서 citation이나 근거 표시가 중요한 이유를 설명하시오.
정답: 사용자는 답변이 어떤 자료에 근거하는지 확인할 수 있어야 한다. citation은 답변의 검증 가능성을 높이고, 검색 결과가 부족하거나 충돌할 때 불확실성을 드러내는 데 도움을 준다.
해설: RAG의 가치는 외부 근거와 연결된 답변을 제공하는 데 있다.
출제 의도: 근거 기반 답변의 의미를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: RAG와 long-term memory의 차이를 가장 적절히 설명한 것은 무엇인가?
선택지:
A. RAG는 외부 knowledge source 검색에 초점이 있고, memory는 사용자나 session 경험을 저장해 다음 상호작용에 활용하는 데 초점이 있다.
B. RAG는 어떤 저장소도 사용하지 않는다.
C. memory는 검색을 절대 하지 않는다.
D. 둘은 완전히 같아 구분할 필요가 없다.
정답: A
해설: 둘 다 context를 확장하지만 저장 대상과 사용 목적이 다르다.
오답 해설: B-D는 두 패턴의 차이를 지운다.
출제 의도: 인접 패턴과 RAG를 구분한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: RAG에서 knowledge gap을 감지해야 하는 이유를 쓰시오.
정답: 검색 결과가 질문에 충분한 답을 제공하지 못하면 모델이 근거 없이 추측할 수 있으므로 추가 검색, 불확실성 표시, 사람 확인이 필요하기 때문이다.
해설: gap 감지는 부정확한 답변을 줄이는 중요한 안전장치다.
출제 의도: Agentic RAG validation의 필요성을 이해한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: RAG pipeline에서 query rewriting이나 follow-up retrieval이 유용한 이유를 설명하시오.
정답: 사용자의 질문이 모호하거나 검색어가 자료 표현과 다를 수 있다. query를 재구성하거나 추가 검색을 수행하면 더 관련 있는 evidence를 찾고, 처음 검색에서 빠진 정보를 보완할 수 있다.
해설: Agentic RAG는 검색을 한 번으로 고정하지 않고 결과 품질에 따라 탐색을 조정할 수 있다.
출제 의도: 검색 전략 개선의 이유를 이해한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 최신 법령 정보를 묻는 질문에서 RAG 시스템이 특히 확인해야 할 것은 무엇인가?
선택지:
A. source의 최신성, 권위, 적용 범위
B. 답변의 길이만 충분한지
C. 검색 결과가 오래되어도 상관없는지
D. citation을 모두 제거했는지
정답: A
해설: 법령처럼 시간이 중요한 지식은 freshness와 authority가 핵심 검증 대상이다.
오답 해설: B-D는 근거 기반 답변의 품질을 보장하지 않는다.
출제 의도: source validation을 실제 상황에 적용한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: RAG 시스템에서 답변 품질을 좌우하는 retrieval 관련 요소 세 가지를 쓰시오.
정답: chunking 품질, embedding 품질, ranking 방식, source freshness, query formulation, citation 관리 등이 있다.
해설: generation 품질 이전에 어떤 근거가 들어가느냐가 중요하다.
출제 의도: retrieval 품질 요소를 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: "RAG를 쓰면 환각이 완전히 사라진다"는 주장에 대해 평가하시오.
정답: 부정확하다. RAG는 답변을 외부 근거에 연결해 환각을 줄일 수 있지만, 검색 결과가 틀리거나 부족하거나 모델이 근거를 잘못 해석하면 여전히 부정확한 답변이 나올 수 있다.
해설: RAG는 신뢰성 향상 패턴이지 완전한 보증이 아니다.
출제 의도: RAG의 한계를 비판적으로 이해한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: RAG를 적용하기 적절한 경우는 무엇인가?
선택지:
A. 최신 정보, 사내 문서, 도메인별 지식처럼 외부 근거가 필요한 질문에 답해야 하는 경우
B. 항상 같은 인사말만 출력하는 경우
C. 외부 자료 사용이 금지된 폐쇄형 시험 답안을 생성하는 경우
D. 근거 확인이 전혀 필요 없는 임의 창작만 하는 경우
정답: A
해설: RAG는 LLM의 지식 한계를 외부 knowledge source로 보완할 때 적합하다.
오답 해설: B-D는 RAG의 필요성이 낮거나 사용 조건과 맞지 않는다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: 검색 결과 간 conflict가 있을 때 agent가 취해야 할 태도를 쓰시오.
정답: 더 권위 있고 최신인 source를 우선하고, 충돌 사실을 표시하거나 추가 검색을 수행하며, 단정하기 어려운 부분은 불확실성을 밝혀야 한다.
해설: conflict를 무시하면 근거 기반 답변의 신뢰성이 떨어진다.
출제 의도: evidence conflict 처리 원칙을 확인한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 14의 전체 흐름을 chunking, embedding, retrieval, validation, generation의 관계로 요약하시오.
정답: 문서를 chunking해 검색 가능한 단위로 만들고 embedding으로 의미 표현을 만든다. 질문과 가까운 chunk를 retrieval하고, source authority와 freshness, conflict, gap을 validation한다. 그 결과를 context로 넣어 답변을 generation한다.
해설: 좋은 RAG는 검색과 생성 사이에 근거 품질을 확인하는 과정을 포함한다.
출제 의도: RAG pipeline을 전체 구조로 설명한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-vector-rag-pipeline.ts`가 RAG 개념을 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. 문서 chunk를 만들고, embedding similarity로 관련 chunk를 선택해 답변 context로 사용한다.
B. 검색 없이 모델에게 모든 답을 추측하게 한다.
C. chunk를 모두 삭제한 뒤 답변한다.
D. vector search와 generation을 완전히 무관하게 둔다.
정답: A
해설: vector RAG pipeline은 chunking, embedding, retrieval, answer generation의 기본 흐름을 코드로 보여 준다.
오답 해설: B-D는 RAG pipeline의 목적과 다르다.
출제 의도: vector RAG의 코드 표현을 이해한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-search-grounded-rag.ts`에서 search client seam을 두는 이유로 가장 적절한 것은 무엇인가?
선택지:
A. 실제 검색 API 없이도 검색 결과를 주입해 grounded answer 흐름을 테스트하기 위해서다.
B. 검색 결과를 모델에게 절대 보여 주지 않기 위해서다.
C. 모든 질문을 빈 답변으로 만들기 위해서다.
D. source 정보를 삭제하기 위해서다.
정답: A
해설: seam은 외부 검색 시스템과 workflow를 분리해 학습 테스트를 가능하게 한다.
오답 해설: B-D는 grounded RAG의 목적과 반대다.
출제 의도: 외부 retrieval 경계의 코드 설계를 이해한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-graphrag-synthesis.ts` 예제가 일반 RAG와 다르게 보여 주는 점은 무엇인가?
선택지:
A. node와 edge 같은 관계 정보를 evidence로 구성해 복합 질문에 답하는 흐름이다.
B. 모든 source를 무시하는 흐름이다.
C. embedding을 만들면 답변 생성이 필요 없다는 흐름이다.
D. graph를 사용하면 citation이 불필요하다는 흐름이다.
정답: A
해설: GraphRAG는 entity와 relationship을 활용해 단순 chunk 검색보다 관계 중심 근거를 만들 수 있다.
오답 해설: B-D는 GraphRAG의 근거 구성 목적과 다르다.
출제 의도: GraphRAG 개념과 코드 예제를 연결한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `openai-agentic-rag-validation.ts`에서 validation agent나 evaluator가 필요한 이유는 무엇인가?
선택지:
A. 검색 결과의 권위, 최신성, 충돌, gap을 점검해 근거 없는 답변을 줄이기 위해서다.
B. 검색 결과를 모두 자동 승인하기 위해서다.
C. 질문과 무관한 문서를 우선하기 위해서다.
D. citation을 제거하기 위해서다.
정답: A
해설: Agentic RAG는 retrieval 결과를 검증하고 필요하면 추가 검색이나 불확실성 표시로 이어진다.
오답 해설: B-D는 validation의 목적과 반대다.
출제 의도: Agentic RAG validation을 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 14 예제들이 fake runner와 in-memory seam으로도 의미 있는 이유를 쓰시오.
정답: 학습 대상이 실제 검색 API나 vector DB 성능이 아니라 chunk, retrieval result, validation decision, context 구성의 workflow 계약이기 때문이다.
해설: 외부 인프라 없이도 RAG 구조와 실패 경로를 검증할 수 있다.
출제 의도: RAG 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 14 OpenAI 예제 네 개가 RAG의 어떤 발전 단계를 나누어 보여 주는지 설명하시오.
정답: search-grounded RAG는 외부 검색 결과를 context로 사용하는 흐름을 보여 준다. vector RAG pipeline은 chunking과 embedding 기반 검색을 보여 준다. GraphRAG synthesis는 관계 기반 evidence 구성을 보여 주고, Agentic RAG validation은 source authority, freshness, conflict, gap을 평가하는 agentic layer를 보여 준다.
해설: 네 예제는 단순 retrieval에서 검증 가능한 agentic retrieval까지 단계적으로 확장된다.
출제 의도: 코드 예제와 RAG 개념 발전을 통합한다.

## 총평

이 문제 세트는 Chapter 14의 RAG, chunking, embedding, vector search, GraphRAG, Agentic RAG validation, source grounding을 내용 중심으로 점검한다. 복습할 때는 "무엇을 검색하는가", "검색 결과가 믿을 만한가", "그 근거가 답변에 어떻게 들어가는가"를 중심으로 정리하면 좋다.
