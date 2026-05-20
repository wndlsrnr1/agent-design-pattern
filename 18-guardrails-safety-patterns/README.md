# 18 Guardrails/Safety Patterns

이 단원은 agent가 입력, 출력, 도구 실행 단계에서 안전 정책을 지키도록 guardrail을 배치하는 흐름을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 18 시작: the Agentic Design Patterns book 286쪽
- Chapter 18 끝: the Agentic Design Patterns book 305쪽
- Chapter 19 시작: Chapter 18 이후

## 학습 순서

1. 먼저 primary agent 전에 입력을 검사하는 input policy guardrail을 읽습니다.
2. 그다음 최종 출력(final output)을 사용자에게 보내기 전에 검사하는 output filter guardrail을 봅니다.
3. 도구 호출 인자와 세션 상태(session state)를 비교하는 tool permission guardrail을 확인합니다.
4. 마지막으로 input, primary run, output filter가 순서대로 이어지는 계층화된 안전 워크플로우(layered safety workflow)를 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI input policy guardrail 코드](./openai-input-policy-guardrail.ts) / [설명](./docs/openai-input-policy-guardrail-explanation.md)
- [OpenAI output filter guardrail 코드](./openai-output-filter-guardrail.ts) / [설명](./docs/openai-output-filter-guardrail-explanation.md)
- [OpenAI tool permission guardrail 코드](./openai-tool-permission-guardrail.ts) / [설명](./docs/openai-tool-permission-guardrail-explanation.md)
- [OpenAI layered safety workflow 코드](./openai-layered-safety-workflow.ts) / [설명](./docs/openai-layered-safety-workflow-explanation.md)
- [Chapter 18 학습 문제 30개](./docs/chapter-18-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 백엔드 모델(backend model)은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex 백엔드 OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex 백엔드 `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- guardrail은 primary agent 앞의 입력 검증(input validation), 뒤의 출력 필터링(output filtering), 도구 실행 지점의 권한 확인(permission check)으로 나눌 수 있습니다.
- input guardrail은 위험 입력이 primary agent나 도구 경로에 도달하기 전에 차단합니다.
- output guardrail은 안전하지 않은 최종 출력(final output)을 안전한 메시지(safe message)로 대체합니다.
- tool permission guardrail은 모델이 볼 수 있는 인자(model-visible argument)와 신뢰할 수 있는 로컬 상태(trusted local state)를 비교해 최소 권한 원칙을 지킵니다.
- 계층화된 안전 워크플로우(layered safety workflow)는 어느 방어층에서 차단됐는지 타입이 지정된 상태(typed status)로 남겨 테스트와 복습이 가능하게 합니다.
