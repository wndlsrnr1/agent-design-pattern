# 09 Learning and Adaptation

이 단원은 agent가 경험, feedback, preference, benchmark 결과를 바탕으로 다음 행동을 어떻게 조정하는지 배우는 단원입니다.

PDF 기준 범위:

- Chapter 9 시작: the Agentic Design Patterns book 154쪽
- Chapter 9 끝: the Agentic Design Patterns book 165쪽
- Chapter 10 시작: the Agentic Design Patterns book 166쪽

## 학습 순서

1. 먼저 learning과 adaptation의 차이를 이해합니다.
2. 그다음 feedback score, preference pair, benchmark archive가 각각 어떤 학습 신호인지 구분합니다.
3. SICA처럼 과거 버전 archive를 보고 다음 후보를 만드는 흐름을 읽습니다.
4. AlphaEvolve/OpenEvolve처럼 후보 생성, 자동 평가, 선택이 반복되는 구조를 확인합니다.
5. 마지막으로 OpenAI Agents SDK 코드에서 `Runner.run()` 결과가 store, evaluator, archive를 통해 다음 실행에 연결되는 방식을 읽습니다.

## OpenAI Agents SDK 리팩토링 코드

- [OpenAI online feedback loop 코드](./openai-online-feedback-loop.ts) / [설명](./docs/openai-online-feedback-loop-explanation.md)
- [OpenAI preference policy update 코드](./openai-preference-policy-update.ts) / [설명](./docs/openai-preference-policy-update-explanation.md)
- [OpenAI self-improving coding agent 코드](./openai-self-improving-coding-agent.ts) / [설명](./docs/openai-self-improving-coding-agent-explanation.md)
- [OpenAI evolutionary optimizer 코드](./openai-evolutionary-optimizer.ts) / [설명](./docs/openai-evolutionary-optimizer-explanation.md)
- [Chapter 9 학습 문제 30개](./docs/chapter-9-study-questions.md)

실행 기본값은 루트 `.env`의 `API_KEY`, `BASE_URL`, `MODEL`을 사용합니다. `BASE_URL`과 `MODEL`이 없으면 GLM 학습용 기본값을 사용합니다.

학습을 위해 OpenAI 예제 4개는 GLM 실행 준비 코드를 각 파일 안에 반복해서 둡니다. 따라서 한 파일만 열어도 `.env` 읽기, `OpenAIProvider`, `Runner`, 출력 문자열화, CLI 실행 보호 흐름을 함께 볼 수 있습니다.

## 단원 핵심

- learning은 경험과 데이터를 이용해 agent 행동이나 지식을 바꾸는 과정입니다.
- adaptation은 그 learning 결과가 실제 다음 행동, 정책, 후보 선택에 드러나는 변화입니다.
- 이 단원의 코드는 실제 fine-tuning이나 파일 자기수정을 하지 않습니다.
- 대신 feedback, preference, benchmark 결과를 TypeScript store와 archive에 기록하고, 다음 `Runner.run()` 입력으로 다시 연결합니다.
- 중요한 것은 "agent가 똑똑해졌다"는 표현보다 어떤 신호가 어떤 저장값을 바꾸고 다음 실행에 어떻게 들어가는지 추적하는 일입니다.
