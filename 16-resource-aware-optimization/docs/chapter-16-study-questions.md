# Chapter 16 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 16(246-261쪽), `16-resource-aware-optimization/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Resource-Aware Optimization 패턴의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- Resource-Aware Optimization은 agent가 비용, latency, compute, data usage 같은 제한을 고려해 실행 경로를 선택하게 하는 패턴이다.
- 단순 planning은 무엇을 할지 정하는 데 가깝고, resource-aware optimization은 어떤 자원을 얼마나 쓰며 실행할지까지 다룬다.
- 쉬운 요청은 빠르고 저렴한 모델, 복잡한 추론은 강한 모델, 최신 정보 요청은 search-grounded path로 routing할 수 있다.
- budget이나 latency가 부족하면 degraded path나 fallback path로 서비스 연속성을 유지할 수 있다.
- Critique Agent는 답변 품질과 routing 적절성을 평가해 다음 routing policy를 개선하는 feedback을 만든다.
- Sequential fallback은 primary model 실패를 기록하고 다음 후보 모델로 회복하는 실행 전략이다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Resource-Aware Optimization의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. agent가 항상 가장 비싼 모델만 쓰게 하는 것이다.
B. 비용, 지연시간, compute, 데이터 사용량 같은 자원 제약을 고려해 실행 경로를 선택하는 것이다.
C. 모든 요청을 같은 모델과 같은 설정으로 처리하는 것이다.
D. 품질 평가 없이 가장 빠른 답변만 반환하는 것이다.
정답: B
해설: 이 패턴은 품질만이 아니라 자원 예산과 운영 제약을 함께 보며 실행을 최적화한다.
오답 해설: A와 C는 자원 적응성이 없고, D는 품질과 trade-off를 무시한다.
출제 의도: 패턴의 기본 정의를 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: agent 운영에서 관리해야 할 대표 resource 세 가지를 쓰시오.
정답: 비용, latency, token usage, compute, memory, data usage, API quota 등이 있다.
해설: resource-aware system은 모델 출력 품질뿐 아니라 운영 가능한 자원 사용량을 함께 관리한다.
출제 의도: resource의 범위를 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: 단순 planning과 resource-aware optimization의 차이를 설명하시오.
정답: 단순 planning은 작업 순서나 목표 달성 절차를 정하는 데 초점이 있다. Resource-aware optimization은 그 계획을 실행할 때 어떤 모델, 검색, fallback, budget을 사용할지 결정해 비용과 latency, 품질의 균형을 맞춘다.
해설: 같은 계획이라도 자원 상태에 따라 실행 경로는 달라질 수 있다.
출제 의도: planning과 실행 자원 최적화를 구분한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: "현재 환율과 최신 정책을 반영해 답하라"는 요청에 적합한 routing path는 무엇인가?
선택지:
A. 아무 검색 없이 fast model만 사용하는 path
B. 최신 정보 검색 결과를 context로 포함하는 search-grounded path
C. 답변을 즉시 실패 처리하는 path
D. reasoning이 필요 없다고 보고 모든 context를 제거하는 path
정답: B
해설: 최신 정보가 필요한 요청은 모델 내부 지식만으로 답하기보다 검색 근거를 포함하는 경로가 적절하다.
오답 해설: A와 D는 최신성 요구를 무시하고, C는 불필요한 실패 처리다.
출제 의도: 요청 성격에 따른 routing을 적용한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: degraded path의 의미를 한 문장으로 설명하시오.
정답: 자원 예산이나 latency 제약 때문에 최선의 경로를 쓰지 못할 때, 낮은 비용이나 빠른 응답을 우선하는 축소 실행 경로이다.
해설: degraded path는 완전 실패 대신 제한된 품질의 서비스를 유지하는 방법이다.
출제 의도: degradation과 resource 제약의 관계를 이해한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: model routing과 sequential fallback의 차이를 설명하시오.
정답: model routing은 요청 성격과 자원 예산을 보고 처음부터 적절한 실행 경로를 고르는 것이다. sequential fallback은 선택한 primary model이나 경로가 실패했을 때 후보 순서에 따라 다음 모델로 넘어가는 복구 전략이다.
해설: routing은 사전 선택에 가깝고 fallback은 실패 후 회복에 가깝다.
출제 의도: 자원 최적화 하위 전략을 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: resource budget을 routing 결정에 포함해야 하는 이유로 가장 적절한 것은 무엇인가?
선택지:
A. budget과 무관하게 무조건 가장 큰 모델을 쓰기 위해서다.
B. 남은 비용과 지연시간 안에서 충분한 품질의 경로를 고르기 위해서다.
C. 검색 결과를 모두 버리기 위해서다.
D. 실패 기록을 남기지 않기 위해서다.
정답: B
해설: resource-aware routing은 요청 난이도와 남은 자원을 함께 보고 실행 가능하고 합리적인 path를 고른다.
오답 해설: A, C, D는 자원 최적화의 목적과 반대다.
출제 의도: budget-aware decision의 필요성을 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: prompt를 routing하기 위해 분류할 수 있는 대표 유형 세 가지를 쓰시오.
정답: 단순 요청, 복잡한 reasoning 요청, 최신 정보나 검색이 필요한 요청이다.
해설: README는 simple prompt, reasoning prompt, current-information prompt를 서로 다른 path로 보낼 수 있다고 설명한다.
출제 의도: routing 기준이 되는 prompt 분류를 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: 항상 가장 강한 모델을 쓰는 정책의 장단점을 평가하시오.
정답: 복잡한 작업에서 품질을 높일 수 있지만, 단순 요청에도 높은 비용과 latency가 발생한다. resource budget이 제한된 운영 환경에서는 처리량이 줄고 사용자 경험이 나빠질 수 있으므로 요청 난이도에 맞는 routing이 더 적절하다.
해설: resource-aware optimization은 품질과 비용, 속도의 trade-off를 관리한다.
출제 의도: 모델 선택 정책의 trade-off를 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Critique Agent가 resource-aware optimization에 기여하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. 답변 품질과 routing 적절성을 평가해 다음 정책 개선 신호를 만든다.
B. 모든 routing record를 삭제한다.
C. 모델 실패를 항상 성공으로 바꾼다.
D. 비용 정보를 숨겨 routing을 불가능하게 한다.
정답: A
해설: critique는 출력 품질뿐 아니라 선택한 경로가 적절했는지 평가해 정책 개선의 근거를 제공한다.
오답 해설: B-D는 feedback 기반 개선과 반대다.
출제 의도: critique feedback의 역할을 이해한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: routing record에 남기면 좋은 정보 세 가지를 쓰시오.
정답: prompt classification, 선택한 model path, resource budget, 검색 사용 여부, 비용/latency 추정, degraded 여부, 최종 답변 품질 등이 있다.
해설: routing record는 critique와 정책 개선의 근거가 된다.
출제 의도: 실행 경로 기록의 구성 요소를 확인한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 고객 채팅 시스템에서 단순 질문과 복잡한 정책 질문을 resource-aware하게 처리하는 방식을 설계하시오.
정답: 영업시간이나 간단한 안내는 fast model로 처리한다. 복잡한 환불 정책 해석은 strong model과 관련 문서 검색을 사용한다. budget이나 latency가 부족하면 요약된 안내와 ticket 생성 같은 degraded path로 전환하고, 추후 critique로 routing이 적절했는지 평가한다.
해설: 요청 난이도와 자원 상태에 따라 경로를 달리하는 것이 핵심이다.
출제 의도: resource-aware routing을 실제 서비스에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: sequential fallback에서 attempt log가 중요한 이유는 무엇인가?
선택지:
A. 어떤 후보 모델이 왜 실패했고 어떤 모델에서 회복했는지 설명하기 위해서다.
B. 실패 정보를 숨기기 위해서다.
C. fallback 순서를 매번 무작위로 바꾸기 위해서다.
D. 모든 후보 모델의 비용 정보를 삭제하기 위해서다.
정답: A
해설: attempt log는 서비스 연속성과 실패 원인 분석의 evidence다.
오답 해설: B-D는 fallback 관찰 가능성을 떨어뜨린다.
출제 의도: fallback state 기록의 의미를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: resource-aware routing에서 품질과 함께 고려해야 할 운영 지표 두 가지를 쓰시오.
정답: latency와 비용이다. token usage, quota, memory도 고려할 수 있다.
해설: 고품질 답변이라도 비용과 지연시간이 지나치면 운영에 적합하지 않을 수 있다.
출제 의도: 품질 외 resource metric을 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: resource-aware optimization이 서비스 연속성을 높이는 방식을 설명하시오.
정답: primary path가 실패하거나 budget이 부족해도 fallback model, degraded fast path, search-grounded path 같은 대체 실행 경로를 준비한다. 따라서 시스템은 완전 실패 대신 제한된 품질의 응답이나 다음 조치를 제공할 수 있다.
해설: resource-aware optimization은 성능 최적화이면서 장애 대응 전략이기도 하다.
출제 의도: 자원 최적화와 복구성의 관계를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: Resource-Aware Optimization과 Prioritization의 차이를 가장 적절히 설명한 것은 무엇인가?
선택지:
A. Resource-Aware Optimization은 실행 경로의 자원 사용을 조정하고, Prioritization은 여러 작업 중 무엇을 먼저 할지 정하는 데 초점이 있다.
B. 두 패턴은 모두 비용을 절대 고려하지 않는다.
C. Prioritization은 작업 순서를 다루지 않는다.
D. Resource-Aware Optimization은 모델 선택과 무관하다.
정답: A
해설: 두 패턴은 모두 제한된 자원을 다루지만, 하나는 실행 경로 선택에, 다른 하나는 작업 우선순위에 더 초점을 둔다.
오답 해설: B-D는 각 패턴의 중심을 잘못 설명한다.
출제 의도: 인접 패턴과의 차이를 이해한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: routing critique가 "답변 점수"와 "routing 적절성"을 분리해야 하는 이유를 쓰시오.
정답: 답변 품질이 낮은 원인이 모델 선택 문제인지, 검색 부족인지, 답변 생성 문제인지 구분해야 올바른 정책 개선을 할 수 있기 때문이다.
해설: 낮은 품질을 무조건 모델 탓으로 보면 resource policy를 잘못 수정할 수 있다.
출제 의도: critique signal의 분해 필요성을 이해한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: search-grounded path가 fast model path보다 더 많은 resource를 쓸 수 있는 이유를 설명하시오.
정답: search-grounded path는 검색 요청, 결과 정리, context 구성, 최종 생성 단계를 추가로 수행한다. 이 과정은 latency와 token usage를 늘릴 수 있지만, 최신 정보나 근거가 필요한 질문에서는 품질과 신뢰성을 높일 수 있다.
해설: resource-aware decision은 비용 증가와 근거 품질 향상을 함께 고려한다.
출제 의도: path 선택의 trade-off를 분석한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 남은 latency budget이 매우 낮은 상황에서 복잡하지 않은 요청을 처리하는 선택으로 가장 적절한 것은 무엇인가?
선택지:
A. fast model 또는 degraded fast path를 선택한다.
B. 가장 느린 multi-step research path를 항상 선택한다.
C. 모든 요청을 실패 처리한다.
D. latency를 기록하지 않는다.
정답: A
해설: 단순 요청이고 latency budget이 낮다면 빠른 경로가 resource-aware한 선택이다.
오답 해설: B-D는 자원 제약을 적절히 반영하지 않는다.
출제 의도: budget 상황에 따른 path 선택을 적용한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: sequential fallback 후보를 정의할 때 포함하면 좋은 정보 세 가지를 쓰시오.
정답: 후보 label, model name, 예상 비용, 예상 latency, 우선순위, 기능 제한 등이 있다.
해설: fallback 후보는 단순 이름 목록이 아니라 resource estimate를 가진 실행 선택지다.
출제 의도: fallback candidate의 구성 요소를 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: resource-aware optimization이 품질을 낮추는 타협으로만 이해되면 왜 부족한지 설명하시오.
정답: 이 패턴은 비용 절감만이 아니라 적절한 곳에 더 많은 자원을 쓰고, 쉬운 곳에는 덜 쓰며, 실패 시 회복 경로를 제공하는 균형 전략이다. 잘 설계하면 전체 품질과 사용자 경험, 운영 비용을 함께 개선할 수 있다.
해설: resource-aware는 무조건 절약이 아니라 resource allocation의 문제다.
출제 의도: 패턴의 긍정적 최적화 의미를 평가한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Resource-Aware Optimization을 적용하기 적절한 경우는 무엇인가?
선택지:
A. API 비용, latency, 모델 성능 간 trade-off를 운영 중에 관리해야 하는 경우
B. 항상 같은 문자열만 반환하는 경우
C. 비용과 속도가 전혀 중요하지 않은 일회성 실험만 하는 경우
D. 어떤 실행 경로도 선택할 필요가 없는 경우
정답: A
해설: 이 패턴은 제한된 운영 자원을 가진 agentic system에서 특히 중요하다.
오답 해설: B-D는 resource-aware decision의 필요성이 낮다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: budget이 부족할 때도 사용자에게 알려야 할 수 있는 정보는 무엇인가?
정답: 축소된 경로를 사용했다는 점, 답변의 한계, 추가 확인이 필요한 부분, 더 정밀한 처리를 위한 후속 조치 등이 있다.
해설: degraded response는 품질 제한을 투명하게 전달할 때 신뢰성을 높일 수 있다.
출제 의도: 사용자-facing degradation의 원칙을 확인한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 16의 전체 흐름을 prompt classification, budget check, routing, critique, fallback의 관계로 요약하시오.
정답: prompt classification은 요청 성격을 파악한다. budget check는 사용할 수 있는 비용과 latency를 확인한다. routing은 이에 맞는 model/search/degraded path를 선택한다. critique는 답변과 routing 적절성을 평가해 정책 개선 신호를 만들고, fallback은 실패 시 다음 후보로 회복한다.
해설: Resource-aware optimization은 사전 선택, 사후 평가, 실패 회복을 함께 포함한다.
출제 의도: 장 전체 개념을 하나의 실행 흐름으로 묶는다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-resource-aware-model-routing.ts`가 교재 개념을 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. prompt classification과 resource budget을 보고 fast, strong, search, degraded path를 결정한다.
B. 모든 요청을 같은 path로 보낸다.
C. budget 정보를 삭제하고 모델에게만 맡긴다.
D. 검색 context를 만들지 않는다.
정답: A
해설: 이 예제는 classification, budget check, search context, degraded 여부를 workflow 상태로 관리한다.
오답 해설: B-D는 resource-aware routing의 목적과 맞지 않는다.
출제 의도: model routing 개념과 코드 구조를 연결한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-critique-routing-feedback.ts`에서 routing record 전체를 critique 입력으로 넣는 이유는 무엇인가?
선택지:
A. 답변만이 아니라 선택한 path와 budget 사용이 적절했는지 평가하기 위해서다.
B. 답변 품질을 절대 평가하지 않기 위해서다.
C. routing 결정을 숨기기 위해서다.
D. critique output을 검증하지 않기 위해서다.
정답: A
해설: resource-aware critique는 answer score와 routing appropriateness를 함께 봐야 정책 신호가 된다.
오답 해설: B-D는 critique 기반 개선과 반대다.
출제 의도: critique signal의 입력 범위를 이해한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-sequential-model-fallback.ts`에서 `ModelCandidate` 배열을 쓰는 이유로 가장 적절한 것은 무엇인가?
선택지:
A. fallback 후보의 순서와 resource estimate를 명시적으로 관리하기 위해서다.
B. 실패한 모델을 다시 무한 반복하기 위해서다.
C. 모든 후보의 비용 정보를 숨기기 위해서다.
D. model call 결과를 항상 성공으로 바꾸기 위해서다.
정답: A
해설: sequential fallback은 후보 순서, 비용, latency, 실패 이력을 기반으로 다음 모델을 선택한다.
오답 해설: B-D는 fallback의 통제성과 관찰 가능성을 해친다.
출제 의도: fallback 후보 모델링을 이해한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: Chapter 16 예제에서 fake runner나 fake model caller를 주입하는 이유는 무엇인가?
선택지:
A. 실제 API 비용 없이 routing, critique, fallback의 상태 전이와 계약을 검증하기 위해서다.
B. 자원 사용 기록을 모두 제거하기 위해서다.
C. 테스트에서 실패 경로를 만들지 않기 위해서다.
D. prompt classification을 불가능하게 하기 위해서다.
정답: A
해설: 학습 테스트는 모델 품질보다 resource-aware workflow의 결정과 기록을 검증한다.
오답 해설: B-D는 테스트 seam의 목적과 다르다.
출제 의도: resource-aware 예제의 테스트 경계를 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 16 코드에서 routing state를 모델 prompt 안에만 두지 않고 TypeScript 상태로 남기는 이유를 쓰시오.
정답: 선택한 path, budget, degraded 여부, critique 결과를 테스트와 정책 개선에 사용할 수 있어야 하기 때문이다.
해설: resource-aware decision은 운영 state로 남아야 비용과 품질을 분석할 수 있다.
출제 의도: 실행 상태와 model-visible prompt의 경계를 확인한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 16 OpenAI 예제 세 개가 Resource-Aware Optimization의 어떤 측면을 나누어 보여 주는지 설명하시오.
정답: model routing 예제는 요청 분류와 budget에 따른 path 선택을 보여 준다. critique routing feedback 예제는 실행 후 답변 품질과 routing 적절성을 평가해 policy revision 신호를 만든다. sequential model fallback 예제는 primary model 실패를 attempt log에 남기고 다음 후보로 회복하는 흐름을 보여 준다.
해설: 세 예제는 선택, 평가, 회복이라는 resource-aware execution cycle을 구성한다.
출제 의도: 코드 예제와 장 전체 구조를 통합한다.

## 총평

이 문제 세트는 Chapter 16의 비용, latency, budget, model routing, degraded path, critique feedback, sequential fallback을 내용 중심으로 점검한다. 복습할 때는 "이 요청에는 어떤 품질이 필요한가", "남은 자원은 얼마인가", "실패하면 어떤 후보로 회복할 것인가"를 중심으로 정리하면 좋다.
