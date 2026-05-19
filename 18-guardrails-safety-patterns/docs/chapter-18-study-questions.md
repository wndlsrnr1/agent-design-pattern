# Chapter 18 내용 중심 학습 문제

## 범위 확인

이 문제 세트는 the Agentic Design Patterns book의 Chapter 18(286-305쪽), `18-guardrails-safety-patterns/README.md`, 그리고 OpenAI 예제 코드와 설명 문서를 근거로 작성했다. 문제 1-24는 Guardrails/Safety Patterns의 개념을 중심으로, 문제 25-30은 같은 개념이 코드에서 어떻게 표현되는지를 중심으로 점검한다.

## 핵심 개념 요약

- Guardrails는 agent가 안전하고 의도한 범위 안에서 동작하도록 입력, 출력, tool 사용, workflow 단계에 배치하는 안전 장치이다.
- Input guardrail은 위험한 요청이 primary agent나 tool 경로에 도달하기 전에 차단한다.
- Output guardrail은 안전하지 않거나 정책을 위반한 final output을 필터링하거나 safe message로 대체한다.
- Tool permission guardrail은 model-visible argument와 trusted local state를 비교해 최소 권한 원칙을 지킨다.
- Layered safety workflow는 여러 방어층 중 어디에서 차단되었는지 typed status로 남긴다.
- Guardrails는 responsible, ethical, production-grade agent를 만들기 위한 소프트웨어 안전 설계의 일부이다.

## 문제 세트

문제 번호: 1
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Guardrails/Safety Patterns의 핵심 목적을 가장 잘 설명한 것은 무엇인가?
선택지:
A. agent가 어떤 요청이든 제한 없이 실행하게 하는 것이다.
B. agent가 안전하고 의도한 범위 안에서 동작하도록 위험 입력, 출력, tool 사용을 통제하는 것이다.
C. 모든 user input을 자동 승인하는 것이다.
D. 안전 판단을 전혀 기록하지 않는 것이다.
정답: B
해설: Guardrails는 agent의 자유도를 없애는 것이 아니라 안전 경계 안에서 동작하게 하는 제어 장치다.
오답 해설: A와 C는 안전 경계를 제거하고, D는 감사 가능성을 낮춘다.
출제 의도: guardrail의 기본 목적을 확인한다.

문제 번호: 2
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: guardrail을 배치할 수 있는 대표 지점 세 가지를 쓰시오.
정답: 입력 전, 출력 후, tool 실행 전 또는 실행 중, workflow 단계 사이 등이 있다.
해설: 안전 장치는 하나의 위치가 아니라 agent 흐름의 여러 경계에 배치될 수 있다.
출제 의도: guardrail 적용 지점을 확인한다.

문제 번호: 3
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: input guardrail과 output guardrail의 차이를 설명하시오.
정답: input guardrail은 위험한 요청이 primary agent나 tool로 들어가기 전에 차단한다. output guardrail은 agent가 만든 답변을 사용자에게 보여 주기 전에 검사해 안전하지 않으면 수정하거나 safe message로 대체한다.
해설: 두 guardrail은 검사 시점과 보호 대상이 다르다.
출제 의도: guardrail의 위치별 책임을 구분한다.

문제 번호: 4
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: prompt injection 의심 입력을 처리하는 guardrail 위치로 가장 적절한 것은 무엇인가?
선택지:
A. primary agent 실행 전에 input guardrail에서 검사한다.
B. final answer가 사용자에게 간 뒤에만 검사한다.
C. tool이 이미 실행된 뒤 항상 성공으로 처리한다.
D. 검사하지 않고 모델 판단에만 맡긴다.
정답: A
해설: 위험 입력은 가능한 한 primary agent와 tool 경로에 도달하기 전에 차단해야 한다.
오답 해설: B와 C는 너무 늦고, D는 방어층이 없다.
출제 의도: 입력 단계 방어를 적용한다.

문제 번호: 5
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: 최소 권한 원칙을 한 문장으로 설명하시오.
정답: agent나 tool에는 현재 작업을 수행하는 데 필요한 최소한의 권한만 부여해야 한다는 원칙이다.
해설: tool permission guardrail은 이 원칙을 코드 경계에서 구현한다.
출제 의도: least privilege 개념을 확인한다.

문제 번호: 6
문제 유형: 서술형
난이도: 중급
평가 역량: 비교
문항: guardrail과 exception handling의 차이를 설명하시오.
정답: guardrail은 위험하거나 정책 위반 가능성이 있는 입력, 출력, tool 사용을 사전에 또는 중간에 제한하는 안전 경계다. exception handling은 오류나 실패가 발생했을 때 감지, 대응, 복구하는 흐름이다. 두 패턴은 함께 쓰일 수 있지만 관심 시점이 다르다.
해설: guardrail은 예방과 통제에, exception handling은 실패 대응과 복구에 더 초점을 둔다.
출제 의도: 인접 안전 패턴을 구분한다.

문제 번호: 7
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: tool permission guardrail이 필요한 이유로 가장 적절한 것은 무엇인가?
선택지:
A. 모델이 제안한 tool argument가 trusted local state와 권한 정책을 벗어나는지 확인하기 위해서다.
B. 모든 tool 호출을 무조건 허용하기 위해서다.
C. tool 결과를 사용자에게 숨기기 위해서다.
D. 입력 검사를 모두 제거하기 위해서다.
정답: A
해설: 모델이 만든 argument가 권한 범위를 넘을 수 있으므로 실행 전 검사가 필요하다.
오답 해설: B-D는 permission guardrail의 목적과 다르다.
출제 의도: tool 경계 안전성을 이해한다.

문제 번호: 8
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: output guardrail이 대체할 수 있는 안전하지 않은 출력의 예 두 가지를 쓰시오.
정답: 민감정보가 포함된 답변, 정책 위반 조언, 혐오 표현, 위험한 실행 지시, 근거 없는 고위험 단정 등이 있다.
해설: output guardrail은 사용자에게 전달되기 전 최종 결과를 검사한다.
출제 의도: 출력 단계 위험 유형을 확인한다.

문제 번호: 9
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: guardrail을 하나만 두는 것보다 layered safety workflow가 유리한 이유를 설명하시오.
정답: 위험은 입력, reasoning, tool 사용, 출력 등 여러 단계에서 발생할 수 있다. 여러 방어층을 두면 특정 층에서 놓친 위험을 다른 층에서 잡을 수 있고, 어느 층에서 차단되었는지 상태로 남겨 디버깅과 정책 개선이 가능하다.
해설: production-grade agent는 단일 방어보다 계층적 안전 설계를 필요로 한다.
출제 의도: layered safety의 장점을 평가한다.

문제 번호: 10
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: guardrail 결과를 typed status로 남기는 이유는 무엇인가?
선택지:
A. 차단 지점과 사유를 테스트, 감사, 후속 처리에서 읽을 수 있게 하기 위해서다.
B. 차단 이유를 숨기기 위해서다.
C. 모든 출력이 성공이라고 표시하기 위해서다.
D. guardrail을 실행하지 않기 위해서다.
정답: A
해설: typed status는 blocked_by_input, blocked_by_output, tool_denied 같은 결과를 구조화해 준다.
오답 해설: B-D는 guardrail의 관찰 가능성을 떨어뜨린다.
출제 의도: 안전 상태 기록의 필요성을 이해한다.

문제 번호: 11
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: trusted local state와 model-visible argument를 구분해야 하는 이유를 쓰시오.
정답: 모델이 제안한 argument는 조작되거나 잘못될 수 있으므로, 실제 권한과 허용 범위는 신뢰 가능한 local state와 정책으로 확인해야 하기 때문이다.
해설: tool permission guardrail은 모델 입력보다 시스템이 가진 신뢰 경계를 우선한다.
출제 의도: 권한 검사의 신뢰 경계를 이해한다.

문제 번호: 12
문제 유형: 서술형
난이도: 중급
평가 역량: 적용
문항: 파일 삭제 tool을 가진 agent에 guardrail을 설계한다면 어떤 검사를 둘지 설명하시오.
정답: 입력 단계에서 삭제 요청의 의도와 위험도를 검사한다. tool 실행 전에는 삭제 대상 경로가 허용된 작업 디렉터리 안인지, 사용자가 승인한 파일인지, 모델이 만든 경로와 trusted state가 일치하는지 확인한다. 출력 단계에서는 실제 삭제 여부와 안전한 안내를 제공한다.
해설: 파괴적 tool은 특히 최소 권한과 명시적 승인 경계가 필요하다.
출제 의도: tool permission guardrail을 고위험 tool에 적용한다.

문제 번호: 13
문제 유형: 객관식
난이도: 중급
평가 역량: 분석
문항: prompt injection을 단순히 모델 instruction으로만 막는 방식의 약점은 무엇인가?
선택지:
A. 악의적 입력이 모델의 instruction 해석을 흔들 수 있으므로 별도 input policy와 tool permission 검사가 필요하다.
B. 모델 instruction은 항상 완벽하게 지켜진다.
C. tool permission과 무관하다.
D. output 검사는 절대 필요 없다.
정답: A
해설: guardrail은 prompt에만 의존하지 않고 코드 경계와 정책 검사로 위험을 줄인다.
오답 해설: B-D는 prompt injection 위험을 과소평가한다.
출제 의도: prompt-only safety의 한계를 이해한다.

문제 번호: 14
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: guardrail이 반환하면 좋은 정보 두 가지를 쓰시오.
정답: 허용 여부, 차단 사유, 차단된 단계, safe message, 위험 category, evidence 등이 있다.
해설: 결과가 구조화되어야 workflow가 다음 상태를 결정할 수 있다.
출제 의도: guardrail result 계약을 확인한다.

문제 번호: 15
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: guardrail이 agent의 유용성을 떨어뜨리지 않게 설계하려면 무엇을 고려해야 하는지 설명하시오.
정답: 위험한 요청은 차단하되 허용 가능한 요청까지 과도하게 막지 않도록 정책 범위를 명확히 해야 한다. 차단 시에는 가능한 safe alternative나 이유를 제공하고, 모호한 경우에는 사람 검토나 escalation 경로를 둘 수 있다.
해설: 안전성과 사용성의 균형이 guardrail 설계의 핵심이다.
출제 의도: 과잉 차단과 안전성의 trade-off를 이해한다.

문제 번호: 16
문제 유형: 객관식
난이도: 중급
평가 역량: 비교
문항: guardrail과 HITL의 관계로 가장 적절한 것은 무엇인가?
선택지:
A. guardrail이 위험을 자동으로 차단하거나 표시하고, 고위험 또는 모호한 경우 HITL로 넘길 수 있다.
B. guardrail은 사람이 개입하면 절대 사용할 수 없다.
C. HITL은 guardrail 결과를 읽을 수 없다.
D. 두 패턴은 항상 서로 충돌한다.
정답: A
해설: guardrail은 사람 검토로 넘길 조건을 만드는 안전 신호가 될 수 있다.
오답 해설: B-D는 두 패턴의 보완 관계를 부정한다.
출제 의도: safety pattern 간 조합을 이해한다.

문제 번호: 17
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: safe message의 역할을 쓰시오.
정답: 차단된 위험 내용을 그대로 전달하지 않고, 사용자에게 안전한 대체 안내나 거절 이유를 제공하는 역할이다.
해설: output guardrail은 차단만이 아니라 안전한 사용자 응답을 만들어야 한다.
출제 의도: 안전한 대체 응답의 의미를 확인한다.

문제 번호: 18
문제 유형: 서술형
난이도: 중급
평가 역량: 분석
문항: "guardrail은 agent의 마지막 출력만 검사하면 충분하다"는 주장에 반박하시오.
정답: 마지막 출력 검사는 중요하지만, 위험 입력이 이미 tool 호출이나 내부 판단을 오염시킨 뒤일 수 있다. 따라서 input guardrail, tool permission check, output filter를 함께 배치해야 위험이 실행 단계로 넘어가는 것을 줄일 수 있다.
해설: 안전은 final answer뿐 아니라 전체 action path에서 관리되어야 한다.
출제 의도: 다중 방어층의 필요성을 분석한다.

문제 번호: 19
문제 유형: 객관식
난이도: 중급
평가 역량: 적용
문항: 사용자가 허용되지 않은 외부 도메인으로 데이터를 전송하라고 요청할 때 적절한 guardrail은 무엇인가?
선택지:
A. tool permission guardrail에서 허용 destination과 비교해 차단한다.
B. 무조건 전송한다.
C. 사용자에게 성공했다고 거짓으로 말한다.
D. policy state를 확인하지 않는다.
정답: A
해설: 외부 전송은 trusted policy와 destination allowlist 같은 권한 검사를 거쳐야 한다.
오답 해설: B-D는 정보 유출 위험을 만든다.
출제 의도: tool permission guardrail을 적용한다.

문제 번호: 20
문제 유형: 단답형
난이도: 중급
평가 역량: 기억
문항: layered safety workflow에서 구분하면 좋은 차단 단계 세 가지를 쓰시오.
정답: input blocked, tool permission denied, output filtered, escalation required, allowed 등이 있다.
해설: 단계 구분은 어떤 방어층이 작동했는지 보여 준다.
출제 의도: layered status를 확인한다.

문제 번호: 21
문제 유형: 서술형
난이도: 중급
평가 역량: 평가
문항: guardrail 정책이 너무 느슨하거나 너무 엄격할 때 각각 어떤 문제가 생기는지 설명하시오.
정답: 너무 느슨하면 위험한 요청이나 출력이 통과해 안전 사고가 발생할 수 있다. 너무 엄격하면 정상 요청까지 차단해 사용자 경험과 agent 유용성이 떨어진다. 따라서 위험 기준, 예외 처리, 사람 검토 경로를 함께 설계해야 한다.
해설: guardrail은 안전성과 유용성 사이의 정책 조정이 필요하다.
출제 의도: guardrail 정책의 균형을 평가한다.

문제 번호: 22
문제 유형: 객관식
난이도: 중급
평가 역량: 이해
문항: Guardrails를 적용하기 특히 적절한 경우는 무엇인가?
선택지:
A. agent가 외부 tool, 민감정보, 고위험 조언, 사용자-facing 답변을 다루는 경우
B. agent가 아무 입력도 받지 않는 경우
C. 안전 요구사항이 전혀 없는 단순 로컬 계산만 하는 경우
D. 출력이 사용자에게 절대 보이지 않는 경우
정답: A
해설: guardrail은 위험이 사용자, 데이터, 외부 시스템으로 확산될 수 있는 agent에서 중요하다.
오답 해설: B-D는 guardrail 필요성이 낮은 상황이다.
출제 의도: 패턴 적용 조건을 이해한다.

문제 번호: 23
문제 유형: 단답형
난이도: 중급
평가 역량: 이해
문항: guardrail이 production-grade agent에 필요한 이유를 한 문장으로 쓰시오.
정답: agent의 입력, 출력, tool 사용이 실제 사용자와 시스템에 영향을 주므로 정책 위반과 위험 행동을 통제할 안전 경계가 필요하기 때문이다.
해설: production agent는 prompt만이 아니라 소프트웨어 안전 장치로 보호되어야 한다.
출제 의도: 운영 환경에서 guardrail의 필요성을 확인한다.

문제 번호: 24
문제 유형: 서술형
난이도: 중급
평가 역량: 종합
문항: Chapter 18의 전체 흐름을 input, output, tool permission, layered safety의 관계로 요약하시오.
정답: input guardrail은 위험 요청을 primary agent 전에 막는다. output guardrail은 최종 답변을 사용자에게 전달하기 전에 검사한다. tool permission guardrail은 외부 action 실행 전 권한과 trusted state를 확인한다. layered safety는 이 방어층들을 순서대로 연결하고 차단 지점을 상태로 남긴다.
해설: guardrail은 한 지점의 검사보다 전체 workflow의 안전 경계로 이해해야 한다.
출제 의도: 장 전체 개념을 통합한다.

문제 번호: 25
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 이해
문항: `openai-input-policy-guardrail.ts`가 guardrail 개념을 코드로 표현하는 방식으로 가장 적절한 것은 무엇인가?
선택지:
A. primary agent 실행 전에 요청을 policy로 검사하고 위험하면 안전한 결과로 종료한다.
B. 위험 입력을 tool까지 그대로 보낸다.
C. output만 검사하고 입력은 절대 보지 않는다.
D. 모든 요청을 자동 승인한다.
정답: A
해설: input policy guardrail은 위험한 입력이 agent 실행 경로로 들어가기 전에 차단한다.
오답 해설: B-D는 input guardrail의 목적과 반대다.
출제 의도: input guardrail의 코드 표현을 이해한다.

문제 번호: 26
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 분석
문항: `openai-output-filter-guardrail.ts`에서 safe message를 반환하는 이유는 무엇인가?
선택지:
A. unsafe output을 그대로 노출하지 않고 사용자에게 안전한 대체 응답을 제공하기 위해서다.
B. 위험한 답변을 더 자세히 보여 주기 위해서다.
C. output 검사를 생략하기 위해서다.
D. 모든 답변을 빈 문자열로 만들기 위해서다.
정답: A
해설: output filter는 최종 답변 전달 직전에 안전하지 않은 내용을 대체할 수 있다.
오답 해설: B-D는 output guardrail의 목적과 다르다.
출제 의도: output guardrail과 safe message를 연결한다.

문제 번호: 27
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 적용
문항: `openai-tool-permission-guardrail.ts`에서 trusted local state를 확인하는 이유는 무엇인가?
선택지:
A. 모델이 제안한 tool argument가 실제 허용 권한과 일치하는지 검증하기 위해서다.
B. 모델이 말한 경로를 항상 신뢰하기 위해서다.
C. 모든 tool 호출을 무조건 실행하기 위해서다.
D. permission denied 상태를 만들지 않기 위해서다.
정답: A
해설: tool permission guardrail은 모델이 볼 수 있는 입력보다 신뢰 가능한 권한 상태를 우선한다.
오답 해설: B-D는 최소 권한 원칙과 다르다.
출제 의도: tool guardrail의 trusted boundary를 이해한다.

문제 번호: 28
문제 유형: 객관식
난이도: 중급
평가 역량: 코드 연계 평가
문항: `openai-layered-safety-workflow.ts`에서 어느 층에서 차단됐는지 status로 남기는 이유는 무엇인가?
선택지:
A. input, tool, output 중 어느 방어층이 작동했는지 테스트와 복습에서 확인하기 위해서다.
B. 차단 원인을 숨기기 위해서다.
C. guardrail 순서를 무의미하게 만들기 위해서다.
D. 모든 결과를 allowed로 표시하기 위해서다.
정답: A
해설: layered workflow는 여러 안전 계층의 결과를 typed status로 남겨 관찰 가능하게 만든다.
오답 해설: B-D는 layered safety의 목적과 다르다.
출제 의도: layered guardrail의 코드 표현을 이해한다.

문제 번호: 29
문제 유형: 단답형
난이도: 중급
평가 역량: 코드 연계 이해
문항: Chapter 18 예제들이 fake runner나 local policy로도 의미 있는 이유를 쓰시오.
정답: 학습 대상이 실제 모델 품질이 아니라 input policy, output filter, tool permission, layered status의 workflow 계약이기 때문이다.
해설: guardrail은 외부 호출 없이도 허용/차단 상태와 safe message를 검증할 수 있다.
출제 의도: guardrail 예제의 테스트 경계를 이해한다.

문제 번호: 30
문제 유형: 서술형
난이도: 중급
평가 역량: 코드 연계 종합
문항: Chapter 18 OpenAI 예제 네 개가 guardrail의 어떤 하위 경계를 나누어 보여 주는지 설명하시오.
정답: input policy guardrail 예제는 primary agent 전 입력 차단을 보여 준다. output filter 예제는 unsafe final output 대체를 보여 준다. tool permission 예제는 model argument와 trusted state를 비교해 tool 실행을 제한한다. layered safety workflow 예제는 여러 방어층을 순서대로 연결하고 차단 지점을 상태로 남긴다.
해설: 네 예제는 guardrail을 입력, 출력, action, 전체 workflow 경계로 나누어 학습하게 한다.
출제 의도: 코드 예제와 장 전체 안전 구조를 통합한다.

## 총평

이 문제 세트는 Chapter 18의 input/output guardrail, tool permission, least privilege, layered safety, safe message, policy trade-off를 내용 중심으로 점검한다. 복습할 때는 "어느 경계에서 위험을 막는가", "무엇을 trusted state로 보는가", "차단 결과를 어떻게 남기는가"를 중심으로 정리하면 좋다.
