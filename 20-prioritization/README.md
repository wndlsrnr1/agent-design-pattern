# 20 Prioritization

이 단원은 agent가 여러 작업, 제한된 자원, 충돌하는 목표 사이에서 다음 행동을 어떻게 고르는지 배우는 단원입니다.

PDF 기준 범위:

- Chapter 20 시작: the Agentic Design Patterns book 325쪽
- Chapter 20 끝: the Agentic Design Patterns book 334쪽

## 학습 순서

1. 먼저 urgency, importance, dependencies, resource availability 같은 우선순위 기준을 확인합니다.
2. 그다음 Project Manager agent가 task를 만들고 priority와 assignee를 채우는 흐름을 봅니다.
3. OpenAI Agents SDK의 `tool()`과 zod parameters가 local task state를 어떻게 바꾸는지 읽습니다.
4. 마지막으로 fake runner 테스트가 모델 호출 없이 priority policy와 state snapshot을 검증하는 방식을 확인합니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI project task prioritization 코드](./openai-project-task_priority.ts) / [설명](./docs/openai-project-task_priority-explanation.md)
- [Chapter 20 학습 문제 30개](./docs/chapter-20-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

```bash
node --env-file=.env --experimental-strip-types ./20-prioritization/openai-project-task_priority.ts
node --test --experimental-strip-types ./20-prioritization/*.spec.ts
```

## 단원 핵심

- Prioritization은 여러 가능한 action 중 무엇을 먼저 실행할지 정하는 패턴입니다.
- Project Manager agent는 task 생성, priority 배정, 담당자 배정, task 목록 확인을 순서대로 수행합니다.
- urgent, ASAP, critical, outage 요청은 P0로 다루고, 정보가 없으면 P1과 Worker A를 기본값으로 둡니다.
- OpenAI SDK 예제에서는 agent 판단과 local state 변경을 `tool()` 계약으로 연결합니다.
