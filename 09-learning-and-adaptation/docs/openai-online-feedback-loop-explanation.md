# OpenAI Online Feedback Loop 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-online-feedback-loop.ts`의 `AdaptiveInstructionStore`, `FeedbackEvaluator`, `runOpenAiOnlineFeedbackLoop`입니다. 이 코드는 Chapter 9의 online learning과 feedback-driven adaptation 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Runner.run()`은 agent를 한 번 실행하고 `finalOutput`을 돌려줍니다. 이 결과는 다음 실행에 자동으로 기억되지 않습니다. 다음 행동이 바뀌려면 workflow가 `finalOutput`, feedback, score를 저장하고 다음 input이나 instructions에 명시적으로 넣어야 합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 한 번의 실행 결과를 반환합니다.
- 반환값은 자동으로 agent의 장기 기억이나 instructions가 되지 않습니다.
- adaptation은 workflow가 결과를 저장하고 다시 연결할 때 생깁니다.

### 이해 확인 문제
문제:
`OnlineFeedbackAgent`가 좋은 답변을 만들었다면 그 답변이 다음 실행의 instructions로 자동 반영되나요?

풀이:
SDK는 `finalOutput`을 반환할 뿐입니다. 다음 실행 규칙으로 쓰려면 store에 저장하거나 input으로 다시 넣어야 합니다.

정답:
자동 반영되지 않습니다.

왜 이 문제가 필요한가:
OpenAI SDK 실행 결과와 학습 상태 저장을 구분해야 online feedback loop를 정확히 읽을 수 있기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 실제 fine-tuning을 하지 않고 Chapter 9의 learning signal을 instruction update로 표현합니다. `FeedbackEvaluator`는 답변과 feedback을 점수화하고, 점수가 `successThreshold`보다 낮으면 `OnlineInstructionAdaptationAgent`가 새 instructions를 만듭니다. 테스트에서는 evaluator와 runner를 주입해 네트워크 없이 같은 흐름을 검증합니다.

이 단계의 핵심 요약 3줄

- feedback score는 adaptation 여부를 정하는 외부 신호입니다.
- 낮은 점수는 새 instructions를 만들기 위한 두 번째 agent 실행으로 이어집니다.
- 모델 학습이 아니라 TypeScript store의 instructions가 바뀝니다.

### 이해 확인 문제
문제:
`successThreshold`보다 낮은 score가 나오면 이 코드에서 실제로 갱신되는 대상은 무엇인가요?

풀이:
`OnlineInstructionAdaptationAgent`의 출력이 `AdaptiveInstructionStore.put()`으로 저장됩니다.

정답:
instruction store의 instructions입니다.

왜 이 문제가 필요한가:
learning과 model training을 혼동하지 않고, 이 예제의 저장 단위를 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`InMemoryAdaptiveInstructionStore`는 현재 instructions와 interaction record를 저장합니다. `runOpenAiOnlineFeedbackLoop()`는 현재 instructions를 읽어 `OnlineFeedbackAgent`를 실행하고, `FeedbackEvaluator.evaluate()`로 score를 받습니다. 점수가 낮으면 `OnlineInstructionAdaptationAgent`를 실행해 `instructionsAfter`를 만들고 store에 저장합니다. 마지막으로 task, answer, feedback, score, 전후 instructions를 `InteractionRecord`로 남깁니다.

한 문장 요약:
이 파일은 feedback이 낮을 때 다음 실행 규칙을 바꾸고 그 근거를 interaction record로 남기는 online adaptation 예제입니다.

### 이해 확인 문제
문제:
`InteractionRecord`에 `instructionsBefore`와 `instructionsAfter`가 모두 들어가는 이유는 무엇인가요?

풀이:
feedback 전후의 행동 규칙 차이를 비교해야 어떤 경험이 어떤 adaptation으로 이어졌는지 알 수 있습니다.

정답:
경험에 따른 instruction 변화를 추적하기 위해서입니다.

왜 이 문제가 필요한가:
학습 loop는 답변만 저장하는 것이 아니라 변화의 근거와 결과를 함께 남긴다는 점을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 9의 online learning은 agent가 feedback을 경험으로 삼아 다음 행동을 바꾸는 패턴입니다. OpenAI Agents SDK에서는 그 변화가 `Runner.run()` 내부에서 숨겨져 일어나지 않습니다. 이 파일은 답변 생성 run, score 평가, instruction adaptation run, store 기록을 명시적으로 나눕니다. 그래서 학습자는 "모델이 배웠다"가 아니라 "workflow가 어떤 상태를 바꿨다"는 관점으로 adaptation을 추적할 수 있습니다.

### 이해 확인 문제
문제:
runner와 evaluator를 분리한 설계가 테스트에 주는 장점은 무엇인가요?

풀이:
fake runner로 agent 출력을 고정하고 fake evaluator로 score를 고정하면 네트워크 없이 adaptation 조건과 store update를 검증할 수 있습니다.

정답:
API 호출 없이 feedback loop의 상태 전이를 검증할 수 있습니다.

왜 이 문제가 필요한가:
OpenAI SDK wiring과 학습 신호 평가가 서로 다른 책임임을 이해하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()` 결과는 자동 기억이 아니라 workflow가 다시 연결해야 할 값입니다.
- 2단계에서 알아야 할 핵심: 낮은 feedback score가 instruction update run을 트리거합니다.
- 원문이 말하는 핵심: agent는 경험과 feedback을 이용해 다음 행동을 조정합니다.
- 문제를 통해 확인해야 할 핵심: 응답 생성, 평가, 규칙 갱신, 기록 저장은 분리된 단계입니다.
