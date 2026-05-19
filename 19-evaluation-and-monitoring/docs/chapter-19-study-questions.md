# Chapter 19 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 19(306-324쪽), `19-evaluation-and-monitoring/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Evaluation and Monitoring 패턴의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- Evaluation and Monitoring은 agent의 답변 품질, 실행 경로, 비용, latency, 계약 준수, 이상 신호를 체계적으로 측정하는 패턴이다.
- Exact match는 빠르고 단순하지만 의미가 같은 paraphrase를 놓칠 수 있다.
- Latency와 token usage는 사용자 경험과 운영 비용을 판단하는 핵심 지표이다.
- LLM-as-a-Judge는 주관적 품질을 rubric으로 평가할 수 있지만, judge 출력도 검증 가능한 typed contract가 필요하다.
- Trajectory evaluation은 final answer뿐 아니라 tool selection, action order, missing/extra step을 평가한다.
- Contract compliance monitoring은 formal contract를 기준으로 compliant, revision, negotiation, escalation 상태를 구분한다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Evaluation and Monitoring 패턴의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. agent의 최종 답변, 실행 과정, 운영 지표, 계약 준수 여부를 체계적으로 측정하고 감시하는 것이다.
B. 평가 없이 agent 답변을 모두 신뢰하는 것이다.
C. latency와 비용 정보를 숨기는 것이다.
D. final answer만 저장하고 tool 사용 이력은 삭제하는 것이다.
정답: A
해설: Chapter 19는 답변 품질뿐 아니라 trajectory, metrics, contract compliance까지 평가 대상으로 본다.
오답 해설: B-D는 monitoring과 감사 가능성을 약화한다.
출제 의도: 패턴의 기본 목적을 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: agent 평가에서 볼 수 있는 대표 지표 네 가지를 쓰시오.
정답: accuracy, exact match, latency, token usage, cost, judge score, trajectory precision/recall, contract compliance 등이 있다.
해설: 평가는 품질과 운영 지표를 모두 포함할 수 있다.
출제 의도: 평가 지표의 범위를 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: exact match 평가의 장점과 한계를 설명하시오.
정답: exact match는 계산이 빠르고 기준이 명확하다. 그러나 의미가 같은 paraphrase나 표현 차이를 틀린 것으로 볼 수 있어 자연어 답변 품질 평가에는 한계가 있다.
해설: exact match는 일부 문제에는 유용하지만 모든 agent 평가를 대신할 수 없다.
출제 의도: 단순 metric의 trade-off를 이해한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: latency monitoring이 중요한 이유로 가장 적절한 것은 무엇인가?
선택지:
A. 사용자 경험과 SLA, 병목 탐지에 직접 영향을 주기 때문이다.
B. 답변 품질과 무관하므로 기록할 필요가 없기 때문이다.
C. token usage를 항상 0으로 만들기 때문이다.
D. contract compliance를 자동으로 보장하기 때문이다.
정답: A
해설: 느린 agent는 품질이 좋아도 운영 환경에서 사용성이 떨어질 수 있다.
오답 해설: B-D는 latency metric의 의미를 잘못 설명한다.
출제 의도: 운영 지표로서 latency를 이해한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: token usage를 추적해야 하는 이유를 쓰시오.
정답: token usage는 비용과 latency, context budget에 영향을 주므로 agent 운영 효율을 판단하는 핵심 지표이기 때문이다.
해설: resource-aware 운영과 evaluation은 token 사용량을 공유 지표로 본다.
출제 의도: 비용 지표의 의미를 확인한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: Response evaluation과 trajectory evaluation의 차이를 설명하시오.
정답: response evaluation은 최종 답변이 정답 또는 품질 기준을 만족하는지 본다. trajectory evaluation은 답변에 도달하기까지 어떤 tool을 어떤 순서로 사용했는지, 필요한 단계가 빠지거나 불필요한 단계가 추가되었는지 평가한다.
해설: agentic system에서는 결과뿐 아니라 과정도 평가 대상이다.
출제 의도: 최종 답변 평가와 경로 평가를 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: LLM-as-a-Judge를 사용할 때 rubric이 필요한 이유로 가장 적절한 것은 무엇인가?
선택지:
A. judge가 임의 기준이 아니라 명시된 평가 기준에 따라 판단하게 하기 위해서다.
B. judge 출력을 검증하지 않기 위해서다.
C. 모든 평가를 exact match로 바꾸기 위해서다.
D. evaluator의 판단 근거를 숨기기 위해서다.
정답: A
해설: rubric은 주관적 평가를 더 일관되고 설명 가능한 계약으로 만든다.
오답 해설: B-D는 judge evaluation의 신뢰성을 낮춘다.
출제 의도: rubric 기반 평가의 필요성을 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: LLM judge 출력에 포함되면 좋은 정보 세 가지를 쓰시오.
정답: 점수, rationale, 상세 feedback, concerns, recommended action 등이 있다.
해설: judge 결과는 사람이 읽을 설명과 시스템이 처리할 구조를 함께 가져야 한다.
출제 의도: judge result contract를 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: LLM-as-a-Judge 평가 결과를 그대로 믿으면 위험한 이유를 설명하시오.
정답: judge도 모델이므로 형식 오류, 편향, 부정확한 판단을 낼 수 있다. 따라서 rubric, JSON schema, 점수 범위, malformed output 처리, 필요 시 사람 검토를 통해 judge 결과 자체를 검증해야 한다.
해설: evaluation agent도 평가 대상이 될 수 있다.
출제 의도: judge evaluation의 한계를 비판적으로 이해한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: trajectory evaluation에서 확인할 수 있는 항목으로 가장 적절한 것은 무엇인가?
선택지:
A. tool selection, action order, missing step, extra step
B. 사용자의 생년월일
C. 모델 학습 데이터 전체
D. secret token 원문
정답: A
해설: trajectory는 agent의 실행 경로와 tool 사용 과정을 평가한다.
오답 해설: B-D는 trajectory evaluation의 정상 평가 대상이 아니다.
출제 의도: trajectory 평가 항목을 확인한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: precision과 recall을 trajectory 평가에 적용하면 각각 무엇을 볼 수 있는지 쓰시오.
정답: precision은 실행한 action 중 관련 있는 action 비율을 보고, recall은 필요한 action 중 실제로 수행한 action 비율을 본다.
해설: trajectory 평가는 불필요한 step과 누락된 step을 모두 볼 수 있어야 한다.
출제 의도: 경로 평가 metric을 이해한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 고객 지원 agent를 monitoring한다면 어떤 response metric과 운영 metric을 함께 볼지 설명하시오.
정답: response metric으로 정확도, 정책 준수, 고객 질문 해결 여부를 볼 수 있다. 운영 metric으로 latency, token usage, escalation rate, 반복 문의 비율을 볼 수 있다. 두 종류를 함께 봐야 품질과 운영 효율을 균형 있게 판단할 수 있다.
해설: 좋은 답변도 너무 느리거나 비싸면 운영상 문제가 될 수 있다.
출제 의도: 평가 지표를 실제 서비스에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: formal contract 기반 monitoring의 장점으로 가장 적절한 것은 무엇인가?
선택지:
A. deliverable, data source, quality 기준을 명시해 compliance 여부와 revision/escalation 필요성을 구분할 수 있다.
B. 계약을 만들면 평가가 필요 없어진다.
C. agent가 허용되지 않은 data source를 사용해도 항상 compliant로 본다.
D. 모든 실패를 숨긴다.
정답: A
해설: contractor-style monitoring은 명시적 기준으로 작업 이행 상태를 평가한다.
오답 해설: B-D는 formal contract의 목적과 다르다.
출제 의도: contract compliance의 의미를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: contract compliance 상태로 구분할 수 있는 결과 세 가지를 쓰시오.
정답: compliant, revision, negotiation_needed, escalated 등이 있다.
해설: 상태 구분은 단순 pass/fail보다 다음 조치를 명확히 한다.
출제 의도: compliance status를 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: monitoring report가 테스트와 운영에서 모두 중요한 이유를 설명하시오.
정답: 테스트에서는 metric 계산과 상태 전이가 기대대로 동작하는지 확인하는 evidence가 된다. 운영에서는 latency, token, 실패율, 품질 점수, compliance 상태를 보고 병목과 회귀를 탐지하는 자료가 된다.
해설: monitoring report는 개발 검증과 운영 관찰을 연결한다.
출제 의도: report의 이중 역할을 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: Evaluation and Monitoring과 Goal Setting and Monitoring의 차이를 가장 적절히 설명한 것은 무엇인가?
선택지:
A. Goal Setting은 목표와 진행 제어에 초점을 두고, Evaluation은 품질, 성능, trajectory, compliance 측정 체계에 더 초점을 둔다.
B. 두 패턴 모두 평가 기준을 전혀 쓰지 않는다.
C. Evaluation은 운영 지표를 보지 않는다.
D. Goal Setting은 목표를 만들지 않는다.
정답: A
해설: 두 패턴은 관련 있지만 Chapter 19는 더 넓은 평가와 운영 monitoring 체계를 다룬다.
오답 해설: B-D는 각 패턴의 핵심을 잘못 설명한다.
출제 의도: 인접 monitoring 패턴을 구분한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: agent 평가에서 "final answer만 보면 부족한" 이유를 쓰시오.
정답: 잘못된 tool을 썼거나, 필요한 검증 단계를 건너뛰었거나, 비용과 latency가 과도했는지 final answer만으로는 알기 어렵기 때문이다.
해설: agentic evaluation은 결과와 과정, 운영 지표를 함께 본다.
출제 의도: 다면적 평가의 필요성을 확인한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: evaluation test file과 live monitoring의 차이를 설명하시오.
정답: evaluation test file은 사전에 정의한 입력과 기대 결과로 회귀를 검증하는 데 유용하다. live monitoring은 운영 중 실제 traffic에서 latency, token usage, 실패율, 품질 변화, 이상 신호를 지속적으로 관찰한다.
해설: 개발 시점 평가와 운영 시점 monitoring은 서로 보완된다.
출제 의도: 평가 방식의 시점을 구분한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: agent가 올바른 답을 냈지만 불필요한 tool을 여러 번 호출했다면 어떤 평가가 이 문제를 잘 드러내는가?
선택지:
A. trajectory evaluation과 token/latency monitoring
B. final answer exact match만 단독으로 보기
C. 사용자 이름 길이 측정
D. contract 기준을 모두 삭제하기
정답: A
해설: 최종 답이 맞아도 실행 경로와 자원 사용이 비효율적일 수 있다.
오답 해설: B는 경로 문제를 놓칠 수 있고, C와 D는 관련이 없다.
출제 의도: 과정 평가와 운영 metric을 적용한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: evaluation dashboard에 포함하면 좋은 정보 세 가지를 쓰시오.
정답: accuracy 또는 judge score, latency, token usage, error rate, escalation rate, contract compliance rate, trajectory pass rate 등이 있다.
해설: dashboard는 품질과 운영 상태를 함께 보여 주어야 한다.
출제 의도: monitoring 지표 구성을 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: "LLM judge가 있으므로 deterministic metric은 필요 없다"는 주장에 대해 평가하시오.
정답: 부정확하다. LLM judge는 주관적 품질 평가에 유용하지만 비용과 변동성이 있고 출력 검증이 필요하다. exact match, latency, token usage, contract hard check 같은 deterministic metric은 빠르고 재현 가능한 evidence를 제공한다.
해설: evaluation은 여러 지표를 조합할 때 더 신뢰할 수 있다.
출제 의도: 평가 방법 조합의 필요성을 이해한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Evaluation and Monitoring을 적용하기 적절한 경우는 무엇인가?
선택지:
A. agent를 production에 배포하거나 품질 회귀와 운영 이상을 지속적으로 확인해야 하는 경우
B. 일회성 문자열 출력만 하고 결과를 볼 필요가 없는 경우
C. 어떤 품질 기준도 없는 경우
D. 실행 비용과 latency가 전혀 중요하지 않은 경우
정답: A
해설: production-grade agent는 지속적인 품질과 운영 monitoring이 필요하다.
오답 해설: B-D는 평가 체계의 필요성이 낮거나 조건이 부족하다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: contract compliance에서 negotiation_needed가 의미할 수 있는 상황을 쓰시오.
정답: 요청된 작업을 수행하려면 계약에 없는 data source, deliverable 변경, 범위 조정이 필요한 상황이다.
해설: negotiation_needed는 단순 실패가 아니라 계약 조건을 다시 합의해야 함을 나타낸다.
출제 의도: compliance 상태의 의미를 이해한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 19의 전체 흐름을 response metric, LLM judge, trajectory, contract compliance의 관계로 요약하시오.
정답: response metric은 최종 답변과 운영 지표를 빠르게 측정한다. LLM judge는 rubric 기반으로 주관적 품질을 보완 평가한다. trajectory는 tool 사용과 action 순서를 평가한다. contract compliance는 formal contract 기준으로 이행 상태와 다음 조치를 구분한다.
해설: Evaluation and Monitoring은 하나의 점수가 아니라 여러 관점의 evidence를 결합한다.
출제 의도: 장 전체 평가 체계를 통합한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-response-metrics-monitor.ts`가 Chapter 19 개념을 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. exact match, latency, token usage 같은 metric을 구조화된 monitoring report로 만든다.
B. metric을 모두 삭제하고 final answer만 남긴다.
C. latency를 측정하지 않는다.
D. token usage를 항상 0으로 고정한다.
정답: A
해설: 이 예제는 continuous measurement를 TypeScript 타입과 report로 표현한다.
오답 해설: B-D는 monitoring의 목적과 다르다.
출제 의도: response metric monitoring의 코드 표현을 이해한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-llm-as-judge-evaluation.ts`에서 judge output을 parse하고 검증하는 이유는 무엇인가?
선택지:
A. judge agent도 잘못된 형식이나 범위를 낼 수 있으므로 평가 결과를 typed contract로 바꾸기 위해서다.
B. judge 결과를 무조건 신뢰하기 위해서다.
C. rubric을 제거하기 위해서다.
D. malformed JSON을 성공으로 처리하기 위해서다.
정답: A
해설: LLM-as-a-Judge 결과도 시스템이 읽을 수 있는 구조와 검증을 통과해야 한다.
오답 해설: B-D는 judge evaluation 안정성과 반대다.
출제 의도: judge 출력 검증의 필요성을 이해한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-trajectory-evaluation.ts`에서 deterministic scorecard를 먼저 계산하는 이유는 무엇인가?
선택지:
A. tool sequence 평가를 재현 가능하게 만들고, agent summary는 그 뒤 설명으로 붙이기 위해서다.
B. action order를 무시하기 위해서다.
C. 모든 trajectory를 pass로 만들기 위해서다.
D. final answer만 평가하기 위해서다.
정답: A
해설: trajectory scorecard는 exact, in-order, any-order, precision/recall 같은 경로 평가를 구조화한다.
오답 해설: B-D는 trajectory evaluation의 목적과 다르다.
출제 의도: deterministic path evaluation과 agent summary의 분리를 이해한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `openai-contract-compliance-monitor.ts`에서 hard check와 agent feedback을 분리하는 이유는 무엇인가?
선택지:
A. 계약 위반 evidence는 재현 가능하게 계산하고, agent는 사람이 읽을 next action을 설명하게 하기 위해서다.
B. contract를 prompt에만 숨기기 위해서다.
C. 허용되지 않은 data source도 항상 compliant로 처리하기 위해서다.
D. revision과 escalation 상태를 구분하지 않기 위해서다.
정답: A
해설: formal contract monitoring은 deterministic verdict와 사용자-facing message를 분리한다.
오답 해설: B-D는 compliance monitoring의 목적과 다르다.
출제 의도: contract compliance 코드 구조를 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 19 예제들이 fake runner로도 의미 있는 이유를 쓰시오.
정답: 테스트 대상이 실제 모델 품질이 아니라 metric 계산, judge output parsing, trajectory scorecard, contract compliance verdict 같은 workflow 계약이기 때문이다.
해설: evaluation logic은 외부 API 없이도 많은 부분을 검증할 수 있다.
출제 의도: evaluation 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 19 OpenAI 예제 네 개가 Evaluation and Monitoring의 어떤 측면을 나누어 보여 주는지 설명하시오.
정답: response metrics monitor는 exact match, latency, token usage를 구조화한다. LLM-as-a-Judge 예제는 rubric 기반 주관 평가와 출력 검증을 보여 준다. trajectory evaluation 예제는 action sequence와 tool 사용 경로를 평가한다. contract compliance monitor 예제는 formal contract 기준으로 compliant, revision, negotiation, escalation을 구분한다.
해설: 네 예제는 답변, judge, 경로, 계약이라는 평가 축을 나누어 학습하게 한다.
출제 의도: 코드 예제와 장 전체 평가 체계를 통합한다.

## 총평

이 문제 세트는 Chapter 19의 response metric, latency, token usage, LLM-as-a-Judge, trajectory evaluation, contract compliance monitoring을 내용 중심으로 점검한다. 복습할 때는 "무엇을 측정하는가", "그 측정은 재현 가능한가", "다음 조치가 무엇인가"를 중심으로 정리하면 좋다.
