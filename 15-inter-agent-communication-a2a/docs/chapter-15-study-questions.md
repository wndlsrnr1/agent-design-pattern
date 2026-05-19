# Chapter 15 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 15(231-245쪽), `15-inter-agent-communication-a2a/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Inter-Agent Communication과 A2A 패턴의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- A2A는 서로 다른 agent가 표준 계약을 통해 task를 위임하고 결과를 주고받게 하는 inter-agent communication 패턴이다.
- Agent Card는 원격 agent의 공개 identity와 capability, endpoint, authentication scheme, skill 정보를 담는 계약이다.
- A2A task는 submitted, working, completed, failed 같은 상태와 artifact를 가진 작업 단위이다.
- Request/response는 빠른 작업에 적합하고, streaming update는 오래 걸리는 작업의 중간 상태와 부분 결과를 전달한다.
- Secure delegation은 credential 원문을 prompt나 결과에 노출하지 않고 transport boundary와 audit log로 책임을 추적해야 한다.
- A2A는 multi-framework collaboration을 가능하게 하지만 protocol shape, security, trust boundary를 명확히 해야 한다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Inter-Agent Communication(A2A)의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. 여러 agent가 표준화된 방식으로 서로의 capability를 발견하고 task를 위임하게 하는 것이다.
B. 모든 agent가 하나의 거대한 prompt 안에서만 동작하게 하는 것이다.
C. agent 간 통신을 금지해 시스템을 단순화하는 것이다.
D. credential 원문을 모든 agent에게 공유하는 것이다.
정답: A
해설: A2A는 독립 agent 간 협업을 위해 discovery, task, communication, security 계약을 표준화한다.
오답 해설: B와 C는 협업 구조가 아니며, D는 보안 경계에 어긋난다.
출제 의도: A2A 패턴의 기본 목적을 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: A2A에서 핵심 actor 세 가지를 쓰시오.
정답: user, A2A client 또는 client agent, remote agent 또는 A2A server이다.
해설: user가 요청을 시작하고, client agent가 적절한 remote agent를 발견해 task를 보낸다.
출제 의도: A2A 참여 주체를 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: Agent Card가 A2A 협업의 출발점인 이유를 설명하시오.
정답: client는 원격 agent를 바로 믿고 호출하기 전에 Agent Card로 이름, endpoint, capability, input/output mode, authentication scheme, skill을 확인한다. 이 공개 계약이 있어야 어떤 agent에게 어떤 task를 안전하게 보낼지 판단할 수 있다.
해설: Agent Card는 내부 prompt가 아니라 협업에 필요한 외부 계약이다.
출제 의도: discovery와 공개 계약의 의미를 이해한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Agent Card에 넣기에 부적절한 정보는 무엇인가?
선택지:
A. agent 이름과 설명
B. capability와 skill 목록
C. authentication scheme
D. 실제 secret token 원문
정답: D
해설: Agent Card는 auth scheme을 선언할 수 있지만 credential 원문을 노출해서는 안 된다.
오답 해설: A-C는 공개 계약에 포함될 수 있는 metadata다.
출제 의도: discovery metadata와 secret의 경계를 구분한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: A2A task가 단순 메시지와 다른 점을 쓰시오.
정답: task는 상태 변화, artifact, 요청 id, session 같은 구조를 가진 작업 단위이며 진행과 완료 여부를 추적할 수 있다.
해설: A2A는 단순 대화가 아니라 위임된 작업의 lifecycle을 다룬다.
출제 의도: task abstraction을 이해한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: A2A request/response와 streaming update의 차이를 설명하시오.
정답: request/response는 비교적 빠른 작업에서 요청과 최종 응답을 주고받는 방식이다. streaming update는 오래 걸리는 작업에서 submitted, working 같은 중간 상태나 artifact delta를 순서대로 전달해 client가 진행 상황을 관찰하게 한다.
해설: communication 방식은 task 길이와 관찰 필요성에 따라 달라진다.
출제 의도: A2A interaction mechanism을 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: A2A task state history를 기록하는 이유로 가장 적절한 것은 무엇인가?
선택지:
A. task가 어떤 상태를 거쳐 완료되었는지 추적하고 실패 지점을 분석하기 위해서다.
B. 모든 중간 상태를 숨기기 위해서다.
C. remote agent의 내부 prompt를 복사하기 위해서다.
D. authentication을 제거하기 위해서다.
정답: A
해설: state history는 위임된 작업의 진행 evidence이며 debugging과 audit에 필요하다.
오답 해설: B-D는 A2A task 관리 목적과 다르다.
출제 의도: task lifecycle 추적의 의미를 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: A2A task의 대표 상태 네 가지를 쓰시오.
정답: submitted, working, completed, failed이다.
해설: 상태는 원격 작업이 접수되었는지, 처리 중인지, 완료 또는 실패했는지 알려 준다.
출제 의도: task lifecycle 용어를 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: A2A가 multi-framework collaboration에 유용한 이유와 그에 따른 위험을 설명하시오.
정답: A2A는 서로 다른 framework로 만든 agent도 HTTP 기반 공개 계약과 task protocol로 협업하게 해 준다. 그러나 외부 agent를 호출하므로 authentication, credential handling, data exposure, audit log 같은 trust boundary를 명확히 해야 한다.
해설: 상호운용성은 보안과 책임 추적을 함께 요구한다.
출제 의도: A2A의 장점과 위험을 함께 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: secure delegation에서 중요한 원칙으로 가장 적절한 것은 무엇인가?
선택지:
A. credential 원문을 model prompt와 result object에 넣지 않는다.
B. 모든 agent에게 동일 secret을 공유한다.
C. audit log를 남기지 않는다.
D. authentication scheme을 숨겨 client가 알 수 없게 한다.
정답: A
해설: secure delegation은 기능 위임과 민감정보 비노출을 동시에 만족해야 한다.
오답 해설: B-D는 보안과 accountability를 약화한다.
출제 의도: secure delegation의 핵심 보안 경계를 확인한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: A2A에서 audit log가 필요한 이유를 쓰시오.
정답: 어떤 agent가 어떤 task를 어떤 credential boundary 안에서 호출했고 어떤 결과를 받았는지 추적하기 위해서다.
해설: agent 간 위임은 책임 소재와 사후 검토를 위한 evidence를 필요로 한다.
출제 의도: accountability의 의미를 이해한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 여행 계획 client agent가 항공권 agent와 호텔 agent에 작업을 나누어 맡기는 A2A 흐름을 설명하시오.
정답: client agent는 각 remote agent의 Agent Card를 확인해 항공권 검색과 호텔 예약 capability를 확인한다. 그런 다음 task request를 보내고, 각 task의 상태와 artifact를 수집한다. 오래 걸리는 예약 확인은 streaming update로 진행 상태를 받고, 최종적으로 artifact를 합쳐 사용자에게 계획을 설명한다.
해설: A2A는 복합 문제를 전문 agent에게 분담시키는 협업 구조다.
출제 의도: A2A workflow를 실제 사례에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: skill filtering이 필요한 이유로 가장 적절한 것은 무엇인가?
선택지:
A. 원격 agent가 가진 모든 capability 중 현재 task에 필요한 skill만 사용 범위로 좁히기 위해서다.
B. Agent Card를 삭제하기 위해서다.
C. task state를 숨기기 위해서다.
D. credential 원문을 더 널리 공유하기 위해서다.
정답: A
해설: skill filtering은 전체 capability와 현재 사용 가능한 capability를 구분해 tool surface를 줄인다.
오답 해설: B-D는 filtering의 목적과 다르다.
출제 의도: capability 제한의 필요성을 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: Agent Card가 보통 설명하는 정보 네 가지를 쓰시오.
정답: agent 이름, endpoint URL, capability, skill, input/output mode, version, authentication scheme 등이 있다.
해설: Card는 원격 agent의 공개 계약이므로 협업에 필요한 metadata를 담는다.
출제 의도: discovery 계약의 구성 요소를 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: A2A에서 local final output과 remote artifact를 구분해야 하는 이유를 설명하시오.
정답: remote artifact는 원격 agent가 수행한 task의 결과이고, local final output은 client agent가 그 결과를 사용자에게 맞게 해석하거나 요약한 메시지다. 둘을 구분해야 원격 작업 evidence와 사용자-facing 응답을 각각 검증할 수 있다.
해설: A2A workflow는 위임 결과와 로컬 설명 단계를 분리한다.
출제 의도: task response와 사용자 응답의 경계를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: A2A와 MCP의 차이를 가장 적절히 설명한 것은 무엇인가?
선택지:
A. A2A는 agent 간 task 위임과 협업에 초점을 두고, MCP는 agent가 외부 tools/resources/prompts를 표준 방식으로 발견하고 호출하는 데 초점을 둔다.
B. A2A는 tool 호출만 다루고 agent는 다루지 않는다.
C. MCP는 agent 간 task lifecycle만 다룬다.
D. 둘 다 credential 관리를 절대 고려하지 않는다.
정답: A
해설: 두 프로토콜 모두 연결 표준이지만 연결 대상과 주요 추상화가 다르다.
오답 해설: B-D는 각 프로토콜의 중심을 잘못 설명한다.
출제 의도: 인접 연결 패턴을 구분한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: A2A streaming event에서 status event와 artifact delta event의 차이를 쓰시오.
정답: status event는 task의 진행 상태를 알리고, artifact delta event는 생성 중인 결과물의 일부나 변경분을 전달한다.
해설: 두 event를 구분해야 진행 상태와 결과 내용을 각각 추적할 수 있다.
출제 의도: streaming update의 구성 요소를 이해한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: A2A 협업에서 authentication scheme만 공개하고 credential 원문은 공개하지 않는 이유를 설명하시오.
정답: client는 어떤 인증 방식이 필요한지 알아야 하지만, secret token이나 credential 원문이 Agent Card, prompt, result에 노출되면 다른 agent나 로그를 통해 유출될 수 있다. credential은 transport boundary에서만 다루고 결과에는 redaction evidence를 남기는 것이 안전하다.
해설: secure delegation은 공개 metadata와 민감정보를 분리한다.
출제 의도: credential boundary를 이해한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 오래 걸리는 데이터 분석 task를 원격 agent에게 위임할 때 적절한 A2A 방식은 무엇인가?
선택지:
A. streaming update로 working 상태와 partial artifact를 받고 완료 상태를 확인한다.
B. 중간 상태를 모두 숨기고 무한히 기다린다.
C. task id 없이 단일 문자열만 보낸다.
D. 원격 agent의 credential 원문을 prompt에 넣는다.
정답: A
해설: long-running task는 상태와 부분 결과를 관찰할 수 있어야 사용자 경험과 운영 추적이 좋아진다.
오답 해설: B-D는 task 추적성과 보안을 해친다.
출제 의도: streaming update 적용 상황을 이해한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: secure delegation 결과에서 확인하면 좋은 보안 evidence 두 가지를 쓰시오.
정답: credential이 redacted되었는지, audit log가 남았는지, auth scheme만 공개되었는지, result에 secret 원문이 없는지 등이 있다.
해설: 기능 성공뿐 아니라 정보 비노출도 delegation 성공 조건이다.
출제 의도: secure delegation 검증 포인트를 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: Agent Card만 확인하면 원격 agent를 완전히 신뢰해도 된다는 주장에 대해 평가하시오.
정답: 부정확하다. Agent Card는 공개 계약을 제공하지만 실제 task 수행 품질, 보안, 정책 준수는 task response, audit log, validation, permission boundary로 계속 확인해야 한다.
해설: discovery는 trust의 시작점이지 완전한 보증이 아니다.
출제 의도: A2A trust boundary를 비판적으로 이해한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: A2A를 적용하기 적절한 경우는 무엇인가?
선택지:
A. 서로 다른 전문 agent가 표준 task 계약으로 협업해야 하는 경우
B. 한 함수 안에서 끝나는 단순 문자열 변환만 필요한 경우
C. 외부 agent와 어떤 정보도 주고받으면 안 되는 경우
D. credential을 prompt에 그대로 넣어야 하는 경우
정답: A
해설: A2A는 여러 agent 또는 framework 간 task delegation과 결과 교환이 필요할 때 적합하다.
오답 해설: B는 A2A가 과하고, C와 D는 협업 또는 보안 조건과 맞지 않는다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: A2A에서 task artifact가 필요한 이유를 쓰시오.
정답: 원격 agent가 수행한 작업의 구체 결과물을 구조화해 client가 검증, 요약, 후속 처리할 수 있게 하기 위해서다.
해설: artifact는 단순 상태 메시지보다 풍부한 task 결과 evidence다.
출제 의도: task 결과물의 의미를 확인한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 15의 전체 흐름을 discovery, task, streaming, security의 관계로 요약하시오.
정답: discovery는 Agent Card로 원격 agent의 capability와 인증 방식을 확인한다. task는 표준 요청과 상태, artifact로 위임 작업을 표현한다. streaming은 long-running task의 중간 상태와 부분 결과를 전달한다. security는 credential 비노출과 audit log로 위임 책임을 추적한다.
해설: A2A는 협업 기능뿐 아니라 공개 계약과 보안 경계를 함께 요구한다.
출제 의도: A2A 패턴 전체를 통합적으로 설명한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-a2a-agent-card-discovery.ts`가 A2A discovery를 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. Agent Card source에서 공개 metadata를 읽고, 필요한 skill만 필터링해 local summary에 사용한다.
B. 원격 agent의 내부 prompt를 복사한다.
C. credential 원문을 Agent Card에 추가한다.
D. discovery 없이 바로 모든 task를 실행한다.
정답: A
해설: 이 예제는 card source, skill filtering, optional runner summary를 분리해 공개 계약 기반 discovery를 보여 준다.
오답 해설: B-D는 A2A discovery와 보안 경계에 어긋난다.
출제 의도: Agent Card discovery와 코드 구조를 연결한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-a2a-task_response.ts`에서 state history와 artifact를 함께 반환하는 이유는 무엇인가?
선택지:
A. 원격 task가 어떤 경로로 완료되었고 어떤 결과를 만들었는지 함께 검증하기 위해서다.
B. task 상태를 숨기기 위해서다.
C. artifact 없이 final message만 남기기 위해서다.
D. 네트워크 오류를 항상 무시하기 위해서다.
정답: A
해설: A2A task는 상태 lifecycle과 결과 artifact를 함께 다루는 작업 단위다.
오답 해설: B-D는 task response 검증 목적과 다르다.
출제 의도: task lifecycle과 artifact의 코드 표현을 이해한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-a2a-streaming-updates.ts`에서 async iterable fake client를 쓰는 이유로 가장 적절한 것은 무엇인가?
선택지:
A. 실제 streaming 서버 없이도 status와 artifact event 순서를 검증하기 위해서다.
B. event 순서를 무작위로 섞기 위해서다.
C. completed 상태를 확인하지 않기 위해서다.
D. OpenAI model streaming API와 A2A streaming을 일부러 혼동하기 위해서다.
정답: A
해설: 이 예제의 관심사는 A2A protocol event sequence와 completed 상태다.
오답 해설: B-D는 streaming update 검증 목적과 반대다.
출제 의도: A2A streaming의 테스트 가능한 경계를 이해한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `openai-a2a-secure-delegation.ts`에서 result에 secret token이 포함되지 않는지 확인하는 이유는 무엇인가?
선택지:
A. task 성공뿐 아니라 credential 비노출이 secure delegation의 성공 조건이기 때문이다.
B. credential을 더 많이 출력하기 위해서다.
C. audit log를 제거하기 위해서다.
D. authentication scheme을 숨기기 위해서다.
정답: A
해설: secure delegation은 transport boundary 밖으로 secret이 새지 않는지 검증해야 한다.
오답 해설: B-D는 secure delegation의 목적과 다르다.
출제 의도: 보안 검증과 기능 검증을 함께 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 15 예제들이 실제 HTTP 서버나 외부 A2A SDK 없이도 의미 있는 이유를 쓰시오.
정답: 학습 대상이 외부 통합 자체가 아니라 Agent Card, task request/response, streaming event, secure delegation의 protocol shape와 workflow boundary이기 때문이다.
해설: fake client와 in-memory source는 A2A 계약을 네트워크 없이 검증하게 한다.
출제 의도: A2A 학습 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 15 OpenAI 예제 네 개가 A2A의 어떤 하위 흐름을 나누어 보여 주는지 설명하시오.
정답: Agent Card discovery 예제는 원격 agent의 공개 계약 확인을 보여 준다. Task request/response 예제는 위임 작업과 artifact 반환을 보여 준다. Streaming updates 예제는 long-running task의 상태와 부분 결과 수집을 보여 준다. Secure delegation 예제는 credential 비노출과 audit trail을 보여 준다.
해설: 네 예제는 A2A 협업을 discovery, task, streaming, security로 나누어 학습하게 한다.
출제 의도: 코드 예제와 A2A 전체 구조를 통합한다.

## 총평

이 문제 세트는 Chapter 15의 Agent Card, task lifecycle, request/response, streaming update, secure delegation, auditability를 내용 중심으로 점검한다. 복습할 때는 "어떤 agent를 발견했는가", "어떤 task를 보냈는가", "어떤 상태와 artifact가 돌아왔는가", "credential은 어디에 머물렀는가"를 중심으로 정리하면 좋다.
