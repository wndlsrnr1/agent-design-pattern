# 11 Goal Setting and Monitoring

이 단원은 agent가 분명한 목표를 갖고, 성공 기준과 진행 신호를 보며, 필요할 때 수정하거나 escalation하는 흐름을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 11 시작: the Agentic Design Patterns book 183쪽
- Chapter 11 끝: Chapter 12 시작 전까지
- 원문 참고: [Chapter 11: Goal Setting and Monitoring](https://adp.xindoo.xyz/original/Chapter%2011_%20Goal%20Setting%20and%20Monitoring/)

## 학습 순서

1. 먼저 목표를 단순 요청이 아니라 성공 기준, 제약, monitoring signal을 가진 계약으로 읽습니다.
2. 그다음 draft, verdict, feedback이 bounded loop 안에서 어떻게 이어지는지 확인합니다.
3. 같은 agent가 작성과 판단을 모두 맡을 때의 위험을 보고, producer와 reviewer 역할 분리를 읽습니다.
4. 마지막으로 stagnation, failed criteria, empty output 같은 위험 신호가 escalation recommendation으로 이어지는 흐름을 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI goal contract 코드](./openai-goal-contract.ts) / [설명](./docs/openai-goal-contract-explanation.md)
- [OpenAI progress monitor loop 코드](./openai-progress-monitor-loop.ts) / [설명](./docs/openai-progress-monitor-loop-explanation.md)
- [OpenAI separate reviewer agent 코드](./openai-separate-reviewer-agent.ts) / [설명](./docs/openai-separate-reviewer-agent-explanation.md)
- [OpenAI goal risk escalation 코드](./openai-goal-risk_escalation.ts) / [설명](./docs/openai-goal-risk_escalation-explanation.md)
- [Chapter 11 학습 문제 30개](./docs/chapter-11-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- goal setting은 agent에게 목적만 주는 것이 아니라 성공 기준과 관찰 신호를 구조화하는 일입니다.
- monitoring은 agent action과 output을 success criteria와 비교해 목표 달성 여부를 판단하는 일입니다.
- feedback loop는 draft, review, revision을 반복하지만 반드시 `maxIterations` 같은 제한을 가져야 합니다.
- producer와 reviewer를 분리하면 self-review 편향을 줄이고 feedback evidence를 더 분명히 남길 수 있습니다.
- escalation은 자동 파일 수정이나 shell 실행이 아니라, 목표가 위험해졌다는 신호를 사람이 이해할 수 있는 다음 조치로 바꾸는 안전한 recommendation입니다.
