# 16 Resource-Aware Optimization

이 단원은 agent가 항상 가장 강한 모델과 가장 많은 도구를 쓰는 대신, 예산, 지연시간, 검색 필요성, fallback 가능성을 보고 실행 경로를 선택하는 방법을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 16 제목: `Resource-Aware Optimization`
- 원문 참고: [Chapter 16: Resource-Aware Optimization](https://adp.xindoo.xyz/original/Chapter%2016_%20Resource-Aware%20Optimization/)

## 학습 순서

1. 먼저 resource-aware optimization이 비용, 시간, 품질 사이의 tradeoff를 다루는 패턴임을 이해합니다.
2. simple, reasoning, internet_search prompt가 왜 다른 model path로 가야 하는지 확인합니다.
3. Critique Agent가 답변 품질뿐 아니라 routing 선택 자체도 평가할 수 있음을 읽습니다.
4. primary model 실패 시 다음 후보로 넘어가는 sequential fallback을 확인합니다.
5. 같은 설계 철학을 OpenAI Agents SDK TypeScript 코드로 다시 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI resource-aware model routing 코드](./openai-resource-aware-model-routing.ts) / [설명](./docs/openai-resource-aware-model-routing-explanation.md)
- [OpenAI critique routing feedback 코드](./openai-critique-routing-feedback.ts) / [설명](./docs/openai-critique-routing-feedback-explanation.md)
- [OpenAI sequential model fallback 코드](./openai-sequential-model-fallback.ts) / [설명](./docs/openai-sequential-model-fallback-explanation.md)
- [Chapter 16 학습 문제 30개](./docs/chapter-16-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- resource-aware optimization은 prompt 난이도와 resource budget을 함께 보고 실행 경로를 고릅니다.
- simple prompt는 fast model, reasoning prompt는 strong model, current-information prompt는 search-grounded model로 보낼 수 있습니다.
- budget이나 latency가 부족하면 degraded fast path로 낮춰 서비스 연속성을 유지합니다.
- Critique Agent는 답변 품질과 routing 적절성을 평가해 다음 routing policy를 고칠 신호를 만듭니다.
- sequential fallback은 primary model 실패를 attempt log에 남기고 다음 후보 모델로 회복합니다.
