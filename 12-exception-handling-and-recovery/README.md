# 12 Exception Handling and Recovery

이 단원은 agent workflow가 실패를 만났을 때 바로 중단하지 않고, 실패 상태를 기록한 뒤 fallback 경로와 사용자-facing 응답으로 회복하는 방법을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 12 시작: the Agentic Design Patterns book 194쪽
- Chapter 12 끝: the Agentic Design Patterns book 203쪽
- Chapter 13 시작: the Agentic Design Patterns book 204쪽

## 학습 순서

1. 먼저 `primary_handler`가 정확한 주소 조회만 담당하는 구조를 읽습니다.
2. 그다음 `fallback_handler`가 `state["primary_location_failed"]`를 보고 일반 지역 조회를 수행하는 흐름을 확인합니다.
3. 마지막으로 `response_agent`가 `state["location_result"]`를 사용자에게 설명하는 단계를 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI robust location agent 코드](./openai-robust-location-agent.ts) / [설명](./docs/openai-robust-location-agent-explanation.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

```bash
node --env-file=.env --experimental-strip-types ./12-exception-handling-and-recovery/openai-robust-location-agent.ts
```

## 단원 핵심

- 오류 회복은 실패를 숨기는 일이 아니라, 실패 여부를 state에 남기고 다음 단계가 그 state를 읽게 만드는 workflow입니다.
- OpenAI Agents SDK에는 ADK `SequentialAgent`와 같은 직접 대응 클래스가 없으므로, 순차 실행은 `Runner.run()` 호출 순서로 명시합니다.
- 모델에게 보여야 하는 state는 `Runner.run()` input에 넣어야 하고, tool이 읽고 쓰는 local state는 `context`로 전달합니다.
- fallback agent는 primary 결과를 덮어쓰지 않아야 하며, primary가 실패했을 때만 일반 지역 정보를 조회합니다.
- 이 예제는 실제 위치 API 없이 `LocationLookupProvider` seam과 fake runner로 실패, fallback, 최종 응답 검증을 수행합니다.
