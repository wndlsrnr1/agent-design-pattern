# 17 Reasoning Techniques

이 단원은 agent가 복잡한 질문을 단번에 답하지 않고, 여러 단계의 추론, 대안 탐색, 도구 사용, 추가 조사 예산을 통해 더 견고한 결론에 도달하는 흐름을 배우는 단원입니다.

PDF 기준 범위:

- Chapter 17 시작: the Agentic Design Patterns book 262쪽
- Chapter 17 끝: the Agentic Design Patterns book 285쪽
- Chapter 18 시작: the Agentic Design Patterns book 286쪽

## 학습 순서

1. 먼저 CoT를 숨겨진 사고 노출이 아니라 공개 가능한 reasoning brief와 final answer 분리로 읽습니다.
2. 그다음 ToT에서 여러 reasoning path를 만들고 critique score로 best path를 고르는 흐름을 확인합니다.
3. ReAct에서 `tool()`과 observation history가 Thought, Action, Observation loop를 어떻게 연결하는지 봅니다.
4. 마지막으로 Deep Research와 Scaling Inference Law를 search budget, follow-up inquiry, synthesis로 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI CoT query reasoning 코드](./openai-cot-query-reasoning.ts) / [설명](./docs/openai-cot-query-reasoning-explanation.md)
- [OpenAI tree of thought deliberation 코드](./openai-tree-of-thought-deliberation.ts) / [설명](./docs/openai-tree-of-thought-deliberation-explanation.md)
- [OpenAI ReAct tool loop 코드](./openai-react-tool-loop.ts) / [설명](./docs/openai-react-tool-loop-explanation.md)
- [OpenAI deep research inference scaling 코드](./openai-deep-research-inference-scaling.ts) / [설명](./docs/openai-deep-research-inference-scaling-explanation.md)
- [Chapter 17 학습 문제 30개](./docs/chapter-17-study-questions.md)

실행 설정은 로컬 Codex 인증 파일을 선택적으로 사용합니다. 공유 runner는 요청 전에 `codex login status`로 토큰 갱신을 Codex CLI에 맡기고, 기본 backend model은 `gpt-5.5`입니다.

학습을 위해 OpenAI 예제는 공유 Codex backend OAuth runner를 사용합니다. 따라서 한 파일만 열어도 `AgentRunner` 실행 경계, 출력 문자열화, Codex backend `/codex/responses` 호출 경계를 함께 볼 수 있습니다.

## 단원 핵심

- Chain-of-Thought는 private reasoning을 노출하는 일이 아니라, 공개 가능한 reasoning brief와 답변 구조를 설계하는 일입니다.
- Tree-of-Thought는 여러 후보 경로, critique, score, 선택 결과를 state로 남겨 대안 탐색을 학습 가능하게 만듭니다.
- ReAct는 reasoning과 acting을 섞되, observation history와 반복 상한을 TypeScript workflow가 통제해야 안전합니다.
- Deep Research는 initial search, follow-up inquiry, synthesis를 search budget 안에서 수행하는 inference-time compute 설계입니다.
- 이 장의 예제는 실제 웹 검색이나 외부 도구 호출 없이 fake runner, fake action tool, fake search client로 검증할 수 있습니다.
