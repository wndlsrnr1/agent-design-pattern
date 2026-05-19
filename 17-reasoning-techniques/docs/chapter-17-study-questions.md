# Chapter 17 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 17(262-285쪽), `17-reasoning-techniques/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Reasoning Techniques의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- Reasoning Techniques는 agent가 단순 응답을 넘어 multi-step inference, 문제 분해, 도구 사용, 탐색, 검토를 수행하게 하는 기법들이다.
- Chain-of-Thought는 공개 가능한 reasoning brief와 답변 구조를 설계해 복잡한 질문을 단계적으로 다루게 한다.
- Tree-of-Thought는 여러 후보 사고 경로를 만들고 평가해 더 나은 경로를 선택하는 탐색 방식이다.
- ReAct는 reasoning과 acting을 번갈아 수행하며 action 결과인 observation을 다음 판단에 반영한다.
- Deep Research와 inference scaling은 검색 예산과 follow-up inquiry를 통해 추론 중 더 많은 작업량을 배정한다.
- reasoning 기법은 복잡한 문제에 유용하지만 반복 상한, 공개 가능한 설명 경계, tool observation 기록이 필요하다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Reasoning Techniques의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. agent가 복잡한 문제를 단계적으로 분석하고, 필요한 경우 탐색과 도구 사용을 통해 해결하게 하는 것이다.
B. agent가 어떤 근거도 없이 즉시 답하게 하는 것이다.
C. 모든 질문에 동일한 한 문장 답변만 하게 하는 것이다.
D. tool observation을 모두 무시하게 하는 것이다.
정답: A
해설: Chapter 17은 multi-step reasoning, Tree-of-Thought, ReAct, deep research처럼 복잡한 문제 해결 구조를 다룬다.
오답 해설: B-D는 reasoning 기법의 목적과 반대다.
출제 의도: 장의 기본 목적을 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: Chapter 17에서 다루는 대표 reasoning 기법 세 가지를 쓰시오.
정답: Chain-of-Thought, Tree-of-Thought, ReAct, Deep Research 또는 inference scaling 등이 있다.
해설: 각 기법은 단계적 설명, 후보 경로 탐색, tool action, 조사 확장이라는 서로 다른 문제 해결 방식을 보여 준다.
출제 의도: 대표 기법을 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: 단순 직접 응답보다 reasoning 기법이 필요한 상황을 설명하시오.
정답: 질문이 여러 조건을 포함하거나, 중간 추론이 필요하거나, 외부 정보 검색과 검토가 필요한 경우 단순 직접 응답은 중요한 단계를 놓칠 수 있다. reasoning 기법은 문제를 나누고, 후보를 비교하며, observation을 반영해 더 안정적인 답을 만들도록 돕는다.
해설: reasoning 기법은 모든 질문에 필요한 것은 아니지만 복잡한 문제에서 유용하다.
출제 의도: 적용 상황을 이해한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Chain-of-Thought를 학습용 예제에서 다룰 때 적절한 태도는 무엇인가?
선택지:
A. private reasoning 전체를 그대로 노출하도록 강제한다.
B. 공개 가능한 reasoning brief와 final answer 구조를 설계한다.
C. 아무 설명 없이 답만 출력하게 한다.
D. reasoning과 답변을 무조건 섞어 읽기 어렵게 만든다.
정답: B
해설: 이 저장소의 Chapter 17 설명은 hidden reasoning을 노출하는 것이 아니라 공개 가능한 reasoning brief를 요청하는 방식으로 다룬다.
오답 해설: A는 불필요하게 내부 추론을 노출하려 하고, C와 D는 학습용 설명 구조를 해친다.
출제 의도: CoT의 안전한 학습 표현을 이해한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: Tree-of-Thought의 핵심 아이디어를 한 문장으로 쓰시오.
정답: 여러 후보 사고 경로를 생성하고 평가해 더 나은 경로를 선택하는 탐색형 reasoning 방식이다.
해설: ToT는 하나의 직선적 답변 대신 대안 경로 비교를 강조한다.
출제 의도: ToT의 기본 개념을 확인한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: Chain-of-Thought와 Tree-of-Thought의 차이를 설명하시오.
정답: Chain-of-Thought는 한 문제를 단계적으로 풀어 가는 흐름에 가깝다. Tree-of-Thought는 여러 후보 경로를 만들고 각 경로를 평가해 선택하므로, 탐색과 비교의 성격이 더 강하다.
해설: 두 기법 모두 reasoning을 돕지만 탐색 공간을 다루는 방식이 다르다.
출제 의도: reasoning 기법 간 차이를 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: ReAct의 핵심 특징으로 가장 적절한 것은 무엇인가?
선택지:
A. reasoning과 action을 번갈아 수행하고, action의 observation을 다음 판단에 반영한다.
B. tool 결과를 무시하고 추측만으로 답한다.
C. action 없이 reasoning도 하지 않는다.
D. 모든 작업을 한 번의 final answer로만 처리한다.
정답: A
해설: ReAct는 생각과 행동, 관찰을 interleaved하게 연결하는 agent pattern이다.
오답 해설: B-D는 ReAct의 action-observation loop와 다르다.
출제 의도: ReAct 흐름을 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: ReAct loop에서 observation이 중요한 이유를 쓰시오.
정답: tool action의 실제 결과를 다음 판단에 반영해 agent가 추측이 아니라 관찰된 정보에 기반해 진행하게 하기 때문이다.
해설: observation이 없으면 action이 reasoning에 영향을 주지 못한다.
출제 의도: action과 observation의 관계를 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: reasoning 기법에 반복 상한이나 budget이 필요한 이유를 설명하시오.
정답: reasoning, search, tool loop는 품질을 높일 수 있지만 제한 없이 반복하면 비용과 latency가 커지고 종료하지 못할 수 있다. 따라서 search budget, max steps, 후보 수 제한처럼 실행을 통제하는 장치가 필요하다.
해설: reasoning quality와 resource control은 함께 설계해야 한다.
출제 의도: reasoning과 resource constraint의 관계를 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Deep Research 또는 inference scaling의 의미로 가장 적절한 것은 무엇인가?
선택지:
A. 추론 중 추가 검색, follow-up inquiry, synthesis 같은 작업량을 배정해 복잡한 조사 품질을 높이는 것이다.
B. 모델이 아무 검색 없이 짧게 답하게 하는 것이다.
C. 모든 질문을 동일한 비용으로 처리하는 것이다.
D. 검색 결과를 final answer에서 삭제하는 것이다.
정답: A
해설: Deep Research는 더 많은 inference-time compute를 조사와 종합에 배정하는 방식으로 이해할 수 있다.
오답 해설: B-D는 deep research의 목적과 다르다.
출제 의도: inference scaling 개념을 이해한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: reasoning 기법에서 "final answer만 평가하면 부족한" 이유를 쓰시오.
정답: 중간 tool 선택, 후보 경로, observation 반영, 검색 근거가 잘못되었는지 final answer만으로는 확인하기 어렵기 때문이다.
해설: agentic reasoning은 최종 결과뿐 아니라 경로와 evidence도 평가 대상이다.
출제 의도: reasoning trajectory의 중요성을 확인한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 복잡한 비교 질문에 Tree-of-Thought를 적용하는 흐름을 예시로 설명하시오.
정답: 먼저 가능한 비교 기준이나 답변 전략을 여러 후보로 만든다. 각 후보가 질문의 조건을 얼마나 잘 만족하는지 평가하고, 약한 후보를 버리거나 개선한다. 최종적으로 가장 설득력 있는 경로를 선택해 답변을 구성한다.
해설: ToT는 단일 초안보다 후보 탐색과 평가를 통해 답변 품질을 높인다.
출제 의도: ToT를 실제 문제 해결에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: ReAct loop가 실패할 수 있는 경우로 가장 적절한 것은 무엇인가?
선택지:
A. observation을 잘못 해석하거나, 잘못된 tool을 반복 선택하거나, 반복 상한 없이 계속 실행하는 경우
B. tool 결과를 정확히 반영하는 경우
C. 필요한 action 뒤에 observation을 기록하는 경우
D. 종료 조건을 명확히 둔 경우
정답: A
해설: ReAct는 tool use와 reasoning을 결합하므로 tool 선택 오류와 observation 해석 오류가 중요 실패 지점이다.
오답 해설: B-D는 오히려 안정성을 높이는 조건이다.
출제 의도: ReAct의 failure mode를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: reasoning workflow에서 기록하면 좋은 중간 evidence 두 가지를 쓰시오.
정답: 후보 경로, critique score, tool action, observation, search query, search result, selected path 등이 있다.
해설: 중간 evidence가 있어야 답변이 어떻게 만들어졌는지 검토할 수 있다.
출제 의도: reasoning state 기록 항목을 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: reasoning technique이 transparency를 높일 수 있지만 동시에 주의가 필요한 이유를 설명하시오.
정답: 공개 가능한 reasoning brief와 evidence summary는 사용자가 답변 구조를 이해하는 데 도움을 준다. 그러나 private reasoning 전체를 노출하거나 검증되지 않은 중간 추론을 사실처럼 제시하면 안전성과 신뢰성이 떨어질 수 있다. 따라서 공개 가능한 설명과 내부 추론 경계를 구분해야 한다.
해설: 투명성은 무제한 내부 노출이 아니라 검증 가능한 설명 설계로 달성해야 한다.
출제 의도: reasoning 공개 범위의 trade-off를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: ReAct와 RAG의 관계를 가장 적절히 설명한 것은 무엇인가?
선택지:
A. ReAct는 reasoning-action-observation loop이고, RAG는 검색 지식을 generation context로 활용하는 패턴이며 둘은 함께 쓰일 수 있다.
B. ReAct는 검색을 절대 사용할 수 없다.
C. RAG는 reasoning과 무관하므로 agentic workflow에 들어갈 수 없다.
D. 둘은 항상 서로 배타적이다.
정답: A
해설: ReAct agent가 retrieval action을 수행하고 observation을 반영하면 RAG와 결합될 수 있다.
오답 해설: B-D는 패턴의 조합 가능성을 부정한다.
출제 의도: reasoning과 retrieval 패턴의 관계를 이해한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: follow-up inquiry가 deep research에서 필요한 이유를 쓰시오.
정답: 첫 검색이나 첫 추론에서 빠진 정보와 모호한 부분을 보완해 더 완전한 synthesis를 만들기 위해서다.
해설: deep research는 한 번의 검색보다 반복적 탐색과 종합을 강조한다.
출제 의도: 조사형 reasoning의 추가 검색 필요성을 이해한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: 후보 reasoning path를 scoring하는 것이 중요한 이유를 설명하시오.
정답: 여러 후보를 만들기만 하면 어떤 경로가 더 정확하고 완전한지 선택할 수 없다. scoring은 기준에 따라 후보를 비교하고, 약한 경로를 버리거나 수정해 최종 답변 품질을 높이게 한다.
해설: ToT의 핵심은 후보 생성뿐 아니라 평가와 선택이다.
출제 의도: 탐색형 reasoning의 평가 단계를 이해한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 수학 퍼즐처럼 여러 풀이 경로가 가능한 문제에 적합한 기법은 무엇인가?
선택지:
A. Tree-of-Thought로 후보 경로를 만들고 비교한다.
B. 검색 없이 첫 문장을 final answer로 반환한다.
C. observation을 모두 삭제한다.
D. 모든 후보를 평가 없이 합친다.
정답: A
해설: 여러 가능한 풀이를 탐색하고 평가해야 하는 문제는 ToT에 적합하다.
오답 해설: B-D는 후보 탐색과 평가의 장점을 살리지 못한다.
출제 의도: 문제 유형에 맞는 reasoning 기법을 선택한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: ReAct loop의 기본 구성 요소 세 가지를 쓰시오.
정답: thought 또는 reasoning step, action, observation이다. 최종 answer도 loop 종료 결과로 포함된다.
해설: ReAct는 reasoning과 acting을 분리하면서 observation으로 연결한다.
출제 의도: ReAct의 기본 구조를 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: "복잡한 문제에는 reasoning step을 많이 늘리면 항상 좋다"는 주장에 대해 평가하시오.
정답: 부정확하다. 추가 reasoning은 품질을 높일 수 있지만 비용과 latency를 늘리고, 잘못된 중간 가정이 반복되면 오히려 오류가 커질 수 있다. 문제 난이도와 resource budget에 맞게 reasoning depth를 조절해야 한다.
해설: reasoning technique도 resource-aware하게 운영되어야 한다.
출제 의도: reasoning depth의 trade-off를 평가한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Reasoning Techniques를 적용하기 적절한 경우는 무엇인가?
선택지:
A. 문제 분해, 중간 근거, 도구 관찰, 후보 비교가 필요한 복잡한 문제
B. 항상 같은 고정 문자열만 출력하는 경우
C. 아무 판단 없이 데이터만 그대로 복사하는 경우
D. reasoning이 금지된 단순 상태 체크만 하는 경우
정답: A
해설: 이 기법들은 복잡한 추론과 단계적 문제 해결이 필요한 상황에 적합하다.
오답 해설: B-D는 reasoning 구조의 필요성이 낮다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: reasoning brief와 final answer를 분리하면 좋은 점을 쓰시오.
정답: 사용자가 답변의 근거 구조를 이해할 수 있으면서도 최종 결론을 명확히 읽을 수 있다.
해설: 공개 가능한 brief는 설명 가능성을 높이고 final answer는 사용자가 필요한 결론을 빠르게 확인하게 한다.
출제 의도: 출력 구조 설계의 의미를 확인한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 17의 전체 흐름을 CoT, ToT, ReAct, Deep Research의 관계로 요약하시오.
정답: CoT는 문제를 단계적으로 설명하는 구조를 제공한다. ToT는 여러 후보 사고 경로를 탐색하고 평가한다. ReAct는 reasoning과 action, observation을 연결한다. Deep Research는 검색과 follow-up inquiry에 inference-time compute를 배정해 더 깊은 근거 종합을 수행한다.
해설: 네 기법은 복잡한 문제 해결을 서로 다른 각도에서 지원한다.
출제 의도: 장 전체 reasoning 기법을 통합한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-cot-query-reasoning.ts` 예제가 CoT를 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. 공개 가능한 reasoning brief와 final answer 구조를 prompt 계약으로 만든다.
B. private reasoning 전체를 그대로 출력하게 한다.
C. 질문 분석 없이 답변만 반환한다.
D. reasoning 결과를 모두 삭제한다.
정답: A
해설: 이 예제는 hidden reasoning 노출이 아니라 학습자가 확인할 수 있는 설명 구조를 만든다.
오답 해설: B-D는 예제의 안전한 설명 경계와 다르다.
출제 의도: CoT 개념과 코드 출력 계약을 연결한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-tree-of-thought-deliberation.ts`에서 후보와 score를 상태로 남기는 이유는 무엇인가?
선택지:
A. 어떤 reasoning path가 왜 선택되었는지 검토하고 테스트할 수 있게 하기 위해서다.
B. 모든 후보를 숨기기 위해서다.
C. 평가 없이 첫 후보만 선택하기 위해서다.
D. reasoning path를 tool credential로 바꾸기 위해서다.
정답: A
해설: ToT 예제는 후보 생성, critique, score, 선택 결과를 읽을 수 있는 state로 남긴다.
오답 해설: B-D는 탐색형 reasoning의 목적과 다르다.
출제 의도: ToT의 평가 상태를 코드와 연결한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-react-tool-loop.ts`에서 observation history를 보존하는 이유는 무엇인가?
선택지:
A. tool action 결과가 다음 reasoning과 종료 판단의 근거가 되기 때문이다.
B. tool 결과를 무시하기 위해서다.
C. action 순서를 숨기기 위해서다.
D. 반복 상한을 없애기 위해서다.
정답: A
해설: ReAct loop는 action과 observation을 interleaved하게 연결하므로 history가 중요하다.
오답 해설: B-D는 ReAct의 안전한 loop 관리와 반대다.
출제 의도: ReAct code state와 개념을 연결한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `openai-deep-research-inference-scaling.ts`에서 search budget과 search rounds를 명시하는 이유는 무엇인가?
선택지:
A. inference-time compute를 얼마나 조사에 썼는지 추적하고 제한하기 위해서다.
B. follow-up query를 무한히 만들기 위해서다.
C. 검색 결과를 final synthesis에서 숨기기 위해서다.
D. 모든 질문을 같은 검색 횟수로 고정하기 위해서다.
정답: A
해설: Deep Research 예제는 추가 검색과 synthesis를 budget 안에서 관리하는 구조를 보여 준다.
오답 해설: B-D는 resource-controlled research와 다르다.
출제 의도: inference scaling과 search state를 코드와 연결한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 17 예제들이 fake action tool이나 fake search client를 써도 의미 있는 이유를 쓰시오.
정답: 학습 대상이 실제 외부 도구 품질이 아니라 reasoning step, tool action, observation, 후보 평가, search budget의 workflow 계약이기 때문이다.
해설: reasoning 구조는 외부 API 없이도 상태 전이와 출력 계약을 검증할 수 있다.
출제 의도: reasoning 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 17 OpenAI 예제 네 개가 reasoning technique을 어떻게 나누어 보여 주는지 설명하시오.
정답: CoT 예제는 reasoning brief와 final answer 구조를 보여 준다. Tree-of-Thought 예제는 후보 경로, critique, score, 선택을 보여 준다. ReAct 예제는 action과 observation이 반복되는 tool loop를 보여 준다. Deep Research 예제는 search budget과 follow-up inquiry를 통한 inference scaling을 보여 준다.
해설: 네 예제는 설명, 탐색, 행동, 조사 확장이라는 reasoning의 다른 축을 학습하게 한다.
출제 의도: 코드 예제와 장 전체 개념을 통합한다.

## 총평

이 문제 세트는 Chapter 17의 CoT, ToT, ReAct, Deep Research, observation history, search budget, reasoning trace 평가를 내용 중심으로 점검한다. 복습할 때는 "문제가 왜 직접 답변으로 부족한가", "어떤 중간 evidence가 필요한가", "반복과 자원은 어떻게 제한할 것인가"를 중심으로 정리하면 좋다.
