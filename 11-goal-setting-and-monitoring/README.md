# 11 Goal Setting and Monitoring

이 단원은 agent가 분명한 목표를 설정하고, 성공 기준과 진행 신호를 관찰하며, 필요 시 수정을 가하거나 escalation하는 전체적인 흐름을 학습하는 단원입니다.

PDF 기준 범위:

- Chapter 11 시작: Agentic Design Patterns 책 183쪽
- Chapter 11 끝: Chapter 12 시작 전까지
- 원문 참고: [Chapter 11: Goal Setting and Monitoring](https://adp.xindoo.xyz/original/Chapter%2011_%20Goal%20Setting%20and%20Monitoring/)

## 학습 순서

1. 먼저 목표를 단순한 자연어 요청이 아니라 성공 기준, 제약 조건, monitoring signal이 포함된 명확한 계약(contract)으로 이해합니다.
2. 그 다음 draft, verdict, feedback이 제한된 횟수의 루프(bounded loop) 안에서 어떻게 연결되는지 확인합니다.
3. 동일한 agent가 작성과 판단을 모두 수행할 때 발생할 수 있는 위험성을 살펴보고, producer와 reviewer 역할을 분리하는 구조를 학습합니다.
4. 마지막으로 stagnation, failed criteria, empty output과 같은 위험 신호가 어떻게 사람을 위한 escalation recommendation으로 이어지는지 전체 흐름을 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI goal contract 코드](./openai-goal-contract.ts) / [설명](./docs/openai-goal-contract-explanation.md)
- [OpenAI progress monitor loop 코드](./openai-progress-monitor-loop.ts) / [설명](./docs/openai-progress-monitor-loop-explanation.md)
- [OpenAI separate reviewer agent 코드](./openai-separate-reviewer-agent.ts) / [설명](./docs/openai-separate-reviewer-agent-explanation.md)
- [OpenAI goal risk escalation 코드](./openai-goal-risk_escalation.ts) / [설명](./docs/openai-goal-risk_escalation-explanation.md)
- [Chapter 11 학습 문제 30개](./docs/chapter-11-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 API 요청 전에 `codex login status`를 통해 토큰 갱신을 Codex CLI에 위임하며, 기본 backend model로는 `gpt-5.5`를 사용합니다.

학습 목적을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 활용합니다. 이를 통해 단 하나의 파일을 열어보더라도 `AgentRunner` 실행의 경계, 출력 내용의 문자열화, 그리고 Codex backend `/codex/responses` 호출의 경계를 한눈에 파악할 수 있습니다.

## 단원 핵심

- goal setting은 agent에게 단순한 목적만을 부여하는 것이 아니라, 성공 기준과 관찰 가능한 신호를 명확히 구조화하는 작업입니다.
- monitoring은 agent의 action과 output을 사전에 정의된 success criteria와 지속적으로 비교하여 목표 달성 여부를 판단하는 활동입니다.
- feedback loop는 draft, review, revision 과정을 반복하되, 반드시 `maxIterations`와 같은 반복 상한 제한을 두어 안전하게 통제되어야 합니다.
- producer와 reviewer 역할을 분리하면 self-review에서 발생하는 편향을 줄이고, 명확한 feedback evidence를 시스템에 남길 수 있습니다.
- escalation은 자동 파일 수정이나 shell 명령어의 실행을 의미하는 것이 아니라, 목표 진행이 위험해졌다는 신호를 사람이 즉각적으로 이해하고 조치할 수 있는 안전한 recommendation으로 변환하는 과정입니다.
