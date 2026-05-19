# OpenAI Agentic RAG Validation 코드 설명

확인한 범위: `14-knowledge-retrieval-rag/openai-agentic-rag-validation.ts`의 `SourceAssessment`, `ConflictResolution`, `KnowledgeGapDecision`, `runOpenAiAgenticRagValidation()`입니다. 이 코드는 Agentic RAG의 source validation과 fallback search를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI `Agent`는 evidence를 읽고 답할 수 있지만, 어떤 source가 최신인지 또는 권위 있는지 스스로 구조화해서 result에 남기지는 않습니다. 이 파일은 `Runner.run()` 전에 source 평가 state를 만들고, 그 state를 model-visible context로 전달합니다. 따라서 최종 답변과 별개로 판단 근거를 테스트할 수 있습니다.

이 단계의 핵심 요약 3줄

- agent 답변과 source 평가 state는 별도로 추적해야 합니다.
- `Runner.run()`은 이미 정리된 validation context를 받습니다.
- Agentic RAG는 검색 결과를 그대로 믿지 않는 workflow입니다.

### 이해 확인 문제
문제:
source validation을 전부 agent 답변 문자열 안에만 맡기면 어떤 문제가 생기나요?

풀이:
어떤 source가 선택되었고 어떤 source가 버려졌는지 테스트하기 어렵습니다.

정답:
검증 가능한 source assessment 계약이 사라집니다.

왜 이 문제가 필요한가:
Agentic RAG는 답변뿐 아니라 근거 평가 과정을 학습해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 14의 Agentic RAG는 retrieved data를 능동적으로 평가합니다. 오래된 source를 버리고, 권위 있는 최신 source를 우선하며, 충돌을 조정하고, 내부 지식이 비어 있으면 외부 도구를 사용합니다. 코드에서는 이 흐름을 `SourceAssessment`, `ConflictResolution`, `KnowledgeGapDecision`으로 나눕니다.

이 단계의 핵심 요약 3줄

- `SourceAssessment`는 source별 선택/폐기 판단입니다.
- `ConflictResolution`은 선택 source와 충돌 source id를 남깁니다.
- `KnowledgeGapDecision`은 fallback search 사용 여부를 기록합니다.

### 이해 확인 문제
문제:
`knowledgeGap.usedFallbackSearch`가 필요한 이유는 무엇인가요?

풀이:
내부 retrieval만으로 답했는지, 외부 검색으로 빈틈을 보완했는지 구분해야 합니다.

정답:
knowledge gap 처리 경로를 구조적으로 남기기 위해서입니다.

왜 이 문제가 필요한가:
Agentic RAG의 핵심 능력 중 하나가 정보 부족을 감지하고 추가 도구를 쓰는 것이기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiAgenticRagValidation()`은 retrieved source가 없으면 `fallbackSearchProvider.search()`를 호출하고 fallback source를 만듭니다. source가 있으면 `selectBestSource()`가 authority와 publishedYear를 보고 우선 source를 고릅니다. `assessSources()`는 source별 decision을 만들고, `resolveConflicts()`는 선택 source와 다른 text를 가진 source를 conflict로 기록합니다. 마지막으로 `AgenticRagValidationAgent`가 이 context를 읽고 답변합니다.

한 문장 요약:
source를 평가하고 충돌과 knowledge gap을 기록한 뒤 검증된 context로 답변하는 Agentic RAG 예제입니다.

### 이해 확인 문제
문제:
테스트에서 `blog-2020`이 `discarded_outdated`인지 확인하는 이유는 무엇인가요?

풀이:
최신 official policy가 있을 때 오래된 informal blog를 같은 근거로 쓰면 잘못된 답변이 나올 수 있습니다.

정답:
source freshness와 authority 우선순위가 적용되는지 확인하기 위해서입니다.

왜 이 문제가 필요한가:
Agentic RAG는 검색 결과를 수동적으로 받아들이는 표준 RAG보다 한 단계 더 평가적입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 Agentic RAG를 "검색 후 답변"이 아니라 "검색, 평가, 충돌 조정, 빈틈 보완, 답변"의 workflow로 보여줍니다. TypeScript는 선택된 source, 버린 source, fallback citation을 result에 남기고, OpenAI agent는 그 검증된 context로 답합니다. 그래서 학습자는 Chapter 14의 Agentic RAG가 정확성과 신뢰성을 높이기 위해 retrieval 결과를 능동적으로 다룬다는 점을 확인할 수 있습니다.

### 이해 확인 문제
문제:
fallback search 결과의 URL을 `fallbackCitations`에 넣는 이유는 무엇인가요?

풀이:
knowledge gap을 외부 검색으로 메웠다면 그 외부 근거도 추적해야 합니다.

정답:
fallback으로 보완한 정보의 출처를 검증 가능하게 남기기 위해서입니다.

왜 이 문제가 필요한가:
fallback search는 답변 근거의 출처 경계를 바꾸는 중요한 workflow 결정이기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: source 판단 state는 agent 답변과 별도로 남겨야 합니다.
- 2단계에서 알아야 할 핵심: validation, conflict resolution, gap fallback이 Agentic RAG의 핵심 계약입니다.
- 원문이 말하는 핵심: agent가 검색 결과의 품질과 완전성을 능동적으로 평가합니다.
- 문제를 통해 확인해야 할 핵심: 선택 source, 충돌 source, fallback citation이 result에서 확인되어야 합니다.
