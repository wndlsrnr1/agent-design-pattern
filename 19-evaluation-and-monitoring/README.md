# 19 Evaluation and Monitoring

이 단원은 agent의 성능, 비용, latency, tool trajectory, subjective quality, contract compliance를 지속적으로 평가하고 감시하는 방법을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 19 시작: the Agentic Design Patterns book 306쪽
- Chapter 19 끝: the Agentic Design Patterns book 324쪽
- Chapter 20 시작: the Agentic Design Patterns book 325쪽

## 학습 순서

1. 먼저 exact-match accuracy, latency, token usage처럼 자동 수집 가능한 운영 지표를 읽습니다.
2. 그다음 LLM-as-a-Judge가 rubric 기반으로 주관적 품질을 평가하는 구조를 확인합니다.
3. 이어서 agent trajectory와 tool use를 expected path와 비교하는 여러 metric을 봅니다.
4. 마지막으로 formal contract, negotiation, revision, escalation으로 고위험 agent를 감시하는 흐름을 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI response metrics monitor 코드](./openai-response-metrics-monitor.ts) / [설명](./docs/openai-response-metrics-monitor-explanation.md)
- [OpenAI LLM-as-a-Judge evaluation 코드](./openai-llm-as-judge-evaluation.ts) / [설명](./docs/openai-llm-as-judge-evaluation-explanation.md)
- [OpenAI trajectory evaluation 코드](./openai-trajectory-evaluation.ts) / [설명](./docs/openai-trajectory-evaluation-explanation.md)
- [OpenAI contract compliance monitor 코드](./openai-contract-compliance-monitor.ts) / [설명](./docs/openai-contract-compliance-monitor-explanation.md)
- [Chapter 19 학습 문제 30개](./docs/chapter-19-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- 단순 exact-match accuracy는 빠르지만 의미가 같은 paraphrase를 틀렸다고 볼 수 있습니다.
- latency와 token usage는 사용자 경험, 비용, resource-aware 운영을 판단하는 핵심 지표입니다.
- LLM-as-a-Judge는 rubric으로 subjective quality를 평가하지만, judge 출력도 typed contract로 검증해야 합니다.
- trajectory 평가는 final answer뿐 아니라 tool selection, action order, extra/missing step을 확인합니다.
- formal contract 기반 monitoring은 compliant, negotiation_needed, revision, escalation 상태를 구분해 agent를 감사 가능하게 만듭니다.
