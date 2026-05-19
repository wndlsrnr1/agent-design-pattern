# 07 Multi-Agent Collaboration

이 단원은 하나의 거대한 agent로 모든 일을 처리하는 대신, 여러 agent가 역할을 나누고 서로 결과를 주고받는 구조를 배우는 단원입니다.

PDF 기준 범위:

- Chapter 7 시작: the Agentic Design Patterns book 113쪽
- Chapter 7 끝: the Agentic Design Patterns book 131쪽
- Chapter 8 시작: the Agentic Design Patterns book 132쪽

## 학습 순서

1. 먼저 chapter 개념을 읽고 multi-agent collaboration이 필요한 이유를 이해합니다.
2. 그다음 협업 형태를 구분합니다: sequential handoff, parallel processing, debate and consensus, hierarchical structure, expert team, critic-reviewer.
3. PDF의 Hands-on 코드 예시 6개를 각각 따로 읽습니다.
4. 같은 설계 철학을 OpenAI Agents SDK TypeScript 코드로 다시 읽습니다.

## 문서

- [Chapter 7 30문제](./docs/chapter-7-study-questions.md)
- [CrewAI blog crew 코드 설명](./docs/crewai-blog-crew-explanation.md)
- [Google ADK agent hierarchy 코드 설명](./docs/google-adk-agent-hierarchy-explanation.md)
- [Google ADK LoopAgent 코드 설명](./docs/google-adk-loop-agent-explanation.md)
- [Google ADK SequentialAgent 코드 설명](./docs/google-adk-sequential-agent-explanation.md)
- [Google ADK ParallelAgent 코드 설명](./docs/google-adk-parallel-agent-explanation.md)
- [Google ADK Agent as Tool 코드 설명](./docs/google-adk-agent-as-tool-explanation.md)

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI blog crew 코드](./openai-blog-crew.ts) / [설명](./docs/openai-blog-crew-explanation.md)
- [OpenAI hierarchy 코드](./openai-hierarchy.ts) / [설명](./docs/openai-hierarchy-explanation.md)
- [OpenAI loop workflow 코드](./openai-loop.ts) / [설명](./docs/openai-loop-explanation.md)
- [OpenAI sequential workflow 코드](./openai-sequential.ts) / [설명](./docs/openai-sequential-explanation.md)
- [OpenAI parallel workflow 코드](./openai-parallel.ts) / [설명](./docs/openai-parallel-explanation.md)
- [OpenAI agent-as-tool 코드](./openai-agent-as-tool.ts) / [설명](./docs/openai-agent-as-tool-explanation.md)

실행 기본값은 루트 `.env`의 `API_KEY`, `BASE_URL`, `MODEL`을 사용합니다. `BASE_URL`과 `MODEL`이 없으면 GLM 학습용 기본값을 사용합니다.

학습을 위해 OpenAI 예제 6개는 GLM 실행 준비 코드를 각 파일 안에 반복해서 둡니다. 따라서 한 파일만 열어도 `.env` 읽기, `OpenAIProvider`, `Runner`, 출력 문자열화, CLI 실행 보호 흐름을 함께 볼 수 있습니다.

## 단원 핵심

- 복잡한 목표는 작은 하위 문제로 나눌 수 있습니다.
- 각 하위 문제는 가장 알맞은 도구, 데이터, 추론 능력을 가진 agent에게 맡길 수 있습니다.
- multi-agent system의 품질은 agent 수보다 역할 분리, 통신 방식, 결과 조합 방식에 달려 있습니다.
- 이 장의 코드는 CrewAI의 순차 crew와 Google ADK의 계층, 반복, 순차, 병렬, agent-as-tool 패턴을 보여주고, 같은 생각을 OpenAI Agents SDK로 다시 구현합니다.
