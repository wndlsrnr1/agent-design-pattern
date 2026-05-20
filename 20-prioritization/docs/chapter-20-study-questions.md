# Chapter 20 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 20(325-334쪽), `20-prioritization/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했습니다. 문제 1-24는 Prioritization 패턴의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검합니다.

## 핵심 개념 요약

- Prioritization은 agent가 여러 가능한 action, 목표, task 중 무엇을 먼저 할지 정하는 패턴입니다.
- 복잡하고 동적인 환경에서는 자원, 긴급도, 중요도, 의존성, deadline을 기준으로 우선순위를 정해야 합니다.
- 우선순위는 high-level objective 선택, task ordering, tool/action 선택, resource allocation 등 여러 층위에서 발생합니다.
- 긴급 요청, 장애, critical issue는 높은 우선순위로 다루고, 정보가 부족하면 합리적인 default policy가 필요합니다.
- Project Manager agent 예제는 task 생성, priority 배정, 담당자 배정, task 목록 확인의 순서로 우선순위를 구현합니다.
- Prioritization은 효율성과 운영 robustness를 높이지만, 기준이 불명확하면 편향되거나 중요한 일을 놓칠 수 있습니다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Prioritization 패턴의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. 여러 가능한 작업 중 무엇을 먼저 실행할지 기준에 따라 정하는 것이다.
B. 모든 작업을 동시에 무제한 실행하는 것이다.
C. 긴급도와 중요도를 절대 고려하지 않는 것이다.
D. task 상태를 저장하지 않는 것이다.
정답: A
해설: Prioritization은 제한된 자원과 여러 목표 사이에서 다음 행동을 선택하는 패턴이다.
오답 해설: B-D는 우선순위 판단의 필요성을 부정한다.
출제 의도: 패턴의 기본 정의를 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: task 우선순위를 정할 때 고려할 수 있는 기준 네 가지를 쓰시오.
정답: 긴급도, 중요도, deadline, 의존성, 비용, 위험도, 사용자 영향, resource availability 등이 있다.
해설: 좋은 우선순위 정책은 단일 기준보다 여러 운영 신호를 함께 본다.
출제 의도: priority signal을 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: agent에게 prioritization이 필요한 이유를 설명하시오.
정답: agent는 여러 요청, tool, 목표, 제한된 자원을 동시에 마주할 수 있다. 우선순위 기준이 없으면 덜 중요한 일을 먼저 하거나 긴급한 장애를 놓칠 수 있다. prioritization은 선택의 기준을 제공해 효율성과 안정성을 높인다.
해설: agentic system은 단일 행동보다 행동 선택 문제가 중요해진다.
출제 의도: 우선순위의 필요성을 이해한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: "서비스 전체 장애가 발생했다"는 task에 적절한 우선순위 판단은 무엇인가?
선택지:
A. 낮은 우선순위로 미룬다.
B. P0 또는 최상위 우선순위로 즉시 다룬다.
C. 아무 담당자도 지정하지 않는다.
D. task 목록에서 삭제한다.
정답: B
해설: outage, critical, urgent 계열 요청은 높은 사용자 영향과 긴급도를 가지므로 최상위 우선순위가 적절하다.
오답 해설: A, C, D는 장애 대응의 긴급성을 반영하지 않는다.
출제 의도: 긴급도 기반 priority 적용을 확인한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: default priority policy가 필요한 이유를 쓰시오.
정답: 요청에 priority나 담당자 정보가 빠져 있어도 일관된 방식으로 task를 생성하고 다음 처리를 진행하기 위해서다.
해설: default는 불확실성을 없애지는 않지만 workflow를 멈추지 않게 한다.
출제 의도: 기본 정책의 역할을 이해한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: prioritization과 resource-aware optimization의 차이를 설명하시오.
정답: prioritization은 여러 task나 action 중 무엇을 먼저 할지 정하는 데 초점이 있다. resource-aware optimization은 선택한 작업을 어떤 모델, tool, 예산으로 실행할지 조정하는 데 초점이 있다. 둘은 함께 쓰일 수 있다.
해설: 우선순위는 "무엇부터", 자원 최적화는 "어떻게 실행할지"에 가깝다.
출제 의도: 인접 패턴을 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: 우선순위 기준이 불명확할 때 발생할 수 있는 문제로 가장 적절한 것은 무엇인가?
선택지:
A. 중요한 task가 누락되거나 덜 중요한 task가 먼저 처리될 수 있다.
B. 모든 task가 자동으로 완벽하게 정렬된다.
C. resource conflict가 사라진다.
D. deadline을 고려할 필요가 없어진다.
정답: A
해설: 기준이 없으면 agent의 선택이 일관되지 않고 중요한 업무가 밀릴 수 있다.
오답 해설: B-D는 우선순위 정책의 필요성을 과소평가한다.
출제 의도: priority policy 부재의 위험을 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: prioritization이 발생할 수 있는 층위 세 가지를 쓰시오.
정답: high-level objective 선택, task ordering, action/tool 선택, resource allocation, escalation 순서 결정 등이 있다.
해설: 우선순위는 task list뿐 아니라 agent의 여러 decision point에서 나타난다.
출제 의도: 우선순위 적용 범위를 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: 긴급도만 보고 우선순위를 정하면 어떤 문제가 생길 수 있는지 설명하시오.
정답: 긴급하지만 중요하지 않은 요청이 중요한 장기 목표를 계속 밀어낼 수 있다. 반대로 영향도가 크지만 deadline이 조금 남은 task를 놓칠 수 있다. 따라서 긴급도와 중요도, 영향도, 의존성을 함께 봐야 한다.
해설: 우선순위 정책은 단일 신호에 과도하게 의존하면 편향될 수 있다.
출제 의도: priority 기준의 trade-off를 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Project Manager agent 예제의 기본 흐름으로 가장 적절한 것은 무엇인가?
선택지:
A. task를 만들고, priority를 배정하고, 담당자를 배정하고, task list를 확인한다.
B. 담당자를 먼저 삭제하고 task를 만들지 않는다.
C. priority 없이 모든 task를 같은 값으로 숨긴다.
D. task 상태를 모델 내부에만 저장한다.
정답: A
해설: Chapter 20 예제는 task 생성과 priority/worker 배정, 목록 확인을 순서 있는 workflow로 다룬다.
오답 해설: B-D는 task management와 state tracking의 목적과 다르다.
출제 의도: 예제의 개념적 흐름을 이해한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: task assignment가 prioritization과 연결되는 이유를 쓰시오.
정답: 우선순위가 정해진 task도 담당자가 배정되어야 실행 가능한 작업이 되며, 담당자 역량과 가용성도 처리 순서에 영향을 줄 수 있기 때문이다.
해설: prioritization은 순서뿐 아니라 실행 책임 배정과도 연결된다.
출제 의도: priority와 ownership의 관계를 이해한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 소프트웨어 팀의 버그 triage agent에 prioritization을 적용하는 방식을 설명하시오.
정답: agent는 bug의 severity, 사용자 영향, 재현 가능성, deadline, 담당 영역을 평가한다. 서비스 장애나 보안 이슈는 P0/P1으로 올리고, 낮은 영향의 UI 개선은 후순위로 둔다. 담당자를 배정하고 task list를 정렬해 팀이 무엇을 먼저 해야 하는지 보여 준다.
해설: prioritization은 복잡한 task backlog를 실행 가능한 순서로 바꾼다.
출제 의도: 실제 프로젝트 관리에 우선순위를 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: task 목록 snapshot이 중요한 이유는 무엇인가?
선택지:
A. 어떤 task가 어떤 priority와 담당자를 갖는지 현재 상태를 검토하고 테스트할 수 있기 때문이다.
B. task 상태를 모두 잃어버리기 위해서다.
C. priority 변경을 숨기기 위해서다.
D. 담당자 정보를 절대 보지 않기 위해서다.
정답: A
해설: snapshot은 prioritization 결과의 evidence이자 다음 실행의 입력이 된다.
오답 해설: B-D는 task management의 관찰 가능성을 떨어뜨린다.
출제 의도: state snapshot의 의미를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: urgent, ASAP, critical, outage 같은 표현이 보통 의미하는 priority는 무엇인가?
정답: 최상위 priority인 P0로 다룰 수 있다.
해설: README와 예제 설명은 urgent 계열 요청을 P0로 다루는 기본 정책을 설명한다.
출제 의도: urgency signal과 priority policy를 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: prioritization이 agent의 operational robustness를 높이는 방식을 설명하시오.
정답: 중요한 작업을 먼저 처리하고, 긴급 장애를 놓치지 않으며, 담당자와 task 상태를 명확히 남긴다. 자원과 시간이 제한되어도 기준에 따라 선택하므로 agent가 임의로 움직이는 위험을 줄이고 운영 흐름을 예측 가능하게 만든다.
해설: robustness는 모든 것을 처리하는 능력이 아니라 중요한 것을 안정적으로 먼저 처리하는 능력과도 관련된다.
출제 의도: 우선순위와 운영 안정성의 관계를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: Prioritization과 Goal Setting의 관계로 가장 적절한 것은 무엇인가?
선택지:
A. Goal Setting은 목표와 성공 기준을 정하고, Prioritization은 여러 목표나 task 중 먼저 할 것을 정한다.
B. Goal Setting은 우선순위와 아무 관련이 없다.
C. Prioritization은 목표가 없어야만 가능하다.
D. 두 패턴은 서로 함께 사용할 수 없다.
정답: A
해설: 목표가 여러 개이거나 task가 많을 때 우선순위가 목표 실행 순서를 정하는 데 필요하다.
오답 해설: B-D는 두 패턴의 연결 가능성을 부정한다.
출제 의도: 목표와 우선순위의 관계를 이해한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: task prioritization에서 dependency가 중요한 이유를 쓰시오.
정답: 어떤 task는 다른 task가 완료되어야 시작할 수 있으므로, 중요도가 높아도 선행 작업이 먼저 처리되어야 할 수 있기 때문이다.
해설: 우선순위는 단순 중요도 정렬이 아니라 실행 가능성도 고려해야 한다.
출제 의도: dependency-aware priority를 이해한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: 우선순위 정책을 prompt에만 두고 task state를 별도로 관리하지 않으면 어떤 문제가 생기는지 설명하시오.
정답: 모델이 어떤 task를 만들고 어떤 priority와 담당자를 배정했는지 시스템적으로 추적하기 어렵다. 후속 실행에서 같은 task를 다시 만들거나 priority 변경 이력을 잃을 수 있으므로 task manager나 snapshot 같은 명시적 state가 필요하다.
해설: prioritization은 model judgment와 application state를 분리해야 운영 가능하다.
출제 의도: priority state 관리의 필요성을 이해한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 중요도는 높지만 정보가 부족한 task를 처리하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. 필요한 정보를 수집하는 선행 task를 만들거나 기본 priority를 부여하되 불확실성을 표시한다.
B. task를 삭제한다.
C. 무조건 최하위로 보낸다.
D. 담당자를 절대 배정하지 않는다.
정답: A
해설: 정보가 부족해도 workflow를 멈추지 않되, 불확실성과 후속 확인을 남기는 것이 안전하다.
오답 해설: B-D는 중요한 task를 놓칠 수 있다.
출제 의도: 불완전 정보 상황에 priority 정책을 적용한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: Project Manager agent가 task list를 보여 주는 이유를 쓰시오.
정답: 생성된 task, priority, 담당자 상태를 사용자나 팀이 확인하고 다음 행동을 결정할 수 있게 하기 위해서다.
해설: 목록 출력은 prioritization 결과를 가시화하는 단계다.
출제 의도: task list의 역할을 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: default priority가 있더라도 사용자의 명시적 긴급도 신호를 무시하면 안 되는 이유를 설명하시오.
정답: default는 정보가 부족할 때 쓰는 보조 정책이다. 사용자가 outage, critical, deadline 같은 명확한 신호를 제공했다면 그 신호를 priority 결정에 반영해야 중요한 작업을 놓치지 않는다.
해설: default는 명시적 evidence를 대체하지 않는다.
출제 의도: default policy의 한계를 평가한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Prioritization을 적용하기 적절한 경우는 무엇인가?
선택지:
A. agent가 여러 task, 목표, action 중 제한된 자원으로 순서를 정해야 하는 경우
B. 처리할 작업이 항상 하나뿐인 경우
C. 어떤 작업도 실행하지 않는 경우
D. 순서와 deadline이 전혀 없는 경우
정답: A
해설: 우선순위는 선택지가 많고 자원이 제한될 때 필요하다.
오답 해설: B-D는 prioritization 필요성이 낮다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: priority와 severity의 차이를 쓰시오.
정답: severity는 문제의 영향도나 심각도를 나타내고, priority는 그 문제를 언제 처리할지의 실행 순서를 나타낸다. severity는 priority 결정의 중요한 입력이지만 둘이 항상 같은 것은 아니다.
해설: 우선순위는 심각도 외에도 deadline, dependency, resource를 고려한다.
출제 의도: priority 관련 개념을 구분한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 20의 전체 흐름을 task creation, priority assignment, worker assignment, task list의 관계로 요약하시오.
정답: 먼저 요청을 task로 만든다. task의 urgency와 중요도에 따라 priority를 배정한다. 실행 책임을 분명히 하기 위해 worker를 배정하고, 마지막으로 task list를 보여 주어 현재 우선순위와 담당 상태를 확인한다.
해설: Prioritization은 task를 만들고 순서와 책임을 부여해 실행 가능한 상태로 만드는 흐름이다.
출제 의도: 장 전체 흐름을 통합한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-project-task_priority.ts`에서 `ProjectTaskManager`가 맡는 책임으로 가장 적절한 것은 무엇인가?
선택지:
A. 모델 내부 기억이 아니라 TypeScript local state로 task 생성, priority, worker, snapshot을 관리한다.
B. 모든 task를 prompt 안에만 저장한다.
C. priority 정보를 삭제한다.
D. tool 호출을 금지한다.
정답: A
해설: 이 예제는 agent 판단과 application state 책임을 분리한다.
오답 해설: B-D는 task management의 코드 설계와 다르다.
출제 의도: task state와 model 판단의 경계를 이해한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `createProjectTaskTools()`가 function tool로 task manager를 감싸는 이유는 무엇인가?
선택지:
A. 모델 판단을 task 생성, priority 배정, worker 배정, 목록 조회 같은 명시적 함수 계약으로 연결하기 위해서다.
B. task manager state를 숨기고 아무 변화도 만들지 않기 위해서다.
C. priority schema를 없애기 위해서다.
D. 모든 tool 입력을 untyped object로 받기 위해서다.
정답: A
해설: tool은 agent의 자연어 판단과 TypeScript 상태 변경 사이의 경계다.
오답 해설: B-D는 function tool 계약의 목적과 다르다.
출제 의도: OpenAI tool과 prioritization state 변경의 관계를 이해한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: 예제에서 urgent 계열 요청을 P0로, 정보가 없으면 P1과 Worker A를 기본값으로 두는 이유는 무엇인가?
선택지:
A. 명시적 긴급도는 높게 반영하고, 누락된 정보는 일관된 default로 workflow를 진행하기 위해서다.
B. 모든 요청을 P0로 만들기 위해서다.
C. 담당자 배정을 절대 하지 않기 위해서다.
D. task 생성 없이 목록만 출력하기 위해서다.
정답: A
해설: 이 policy는 명확한 urgency signal과 정보 부족 상황을 구분한다.
오답 해설: B-D는 기본 정책의 목적과 다르다.
출제 의도: priority default policy와 코드 예제를 연결한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `runOpenAiProjectTaskPrioritization()`이 finalMessage와 taskSnapshot을 함께 반환하는 이유는 무엇인가?
선택지:
A. 사용자-facing 설명과 시스템이 검증할 task state를 함께 제공하기 위해서다.
B. task state를 삭제하기 위해서다.
C. finalMessage만 있으면 priority 검증이 충분하기 때문이다.
D. snapshot을 모델 내부에 숨기기 위해서다.
정답: A
해설: finalMessage는 읽기 쉬운 응답이고, taskSnapshot은 실제 state 변화의 evidence다.
오답 해설: B-D는 관찰 가능한 state 관리와 맞지 않는다.
출제 의도: 출력 메시지와 상태 증거의 분리를 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 20 예제가 fake runner로도 의미 있는 이유를 쓰시오.
정답: 테스트 대상이 실제 모델 품질이 아니라 task 생성, priority 배정, worker 배정, snapshot 반환이라는 workflow 계약이기 때문이다.
해설: fake runner는 모델 호출 없이도 tool 호출 이후와 같은 state 변화를 재현할 수 있다.
출제 의도: prioritization 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 20 OpenAI 예제가 Prioritization 패턴을 어떻게 구현하는지 설명하시오.
정답: Project Manager agent는 요청을 task로 만들고 우선순위와 담당자를 배정하도록 지시받는다. 실제 task 상태는 `ProjectTaskManager`가 관리하고, OpenAI function tool은 agent 판단을 manager의 상태 변경 함수로 연결한다. 결과는 final message와 task snapshot으로 나뉘어 사용자 설명과 검증 가능한 상태를 함께 제공한다.
해설: 이 예제는 priority 판단, tool 계약, local state 관리가 함께 있어야 prioritization이 운영 가능한 workflow가 된다는 점을 보여 준다.
출제 의도: 코드 예제와 장 전체 개념을 통합한다.

## 총평

이 문제 세트는 Chapter 20의 task 우선순위, 긴급도, 중요도, default policy, 담당자 배정, task snapshot, Project Manager agent 흐름을 내용 중심으로 점검합니다. 복습할 때는 "무엇을 먼저 해야 하는가", "그 판단 근거는 무엇인가", "상태와 책임이 어디에 남는가"를 중심으로 정리하면 좋습니다.
