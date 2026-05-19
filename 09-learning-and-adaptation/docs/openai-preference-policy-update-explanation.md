# OpenAI Preference Policy Update 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-preference-policy-update.ts`의 `PreferenceExample`, `PreferencePolicyStore`, `runOpenAiPreferencePolicyUpdate`입니다. 이 코드는 Chapter 9의 PPO/DPO식 preference learning 감각을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 agent input에 preference examples를 넣는 것은 한 번의 실행 context를 제공하는 일입니다. 이것만으로 모델 가중치가 바뀌거나 fine-tuning이 일어나지 않습니다. 다음 실행의 행동을 바꾸려면 agent가 만든 policy instructions를 store에 저장하고 다시 읽어야 합니다.

이 단계의 핵심 요약 3줄

- preference examples는 `Runner.run()` 입력으로 들어갑니다.
- 입력 예시는 자동 fine-tuning이 아닙니다.
- 다음 행동 변화는 저장된 policy instructions를 다시 사용할 때 생깁니다.

### 이해 확인 문제
문제:
`PreferencePolicyAgent`에게 chosen/rejected 예시를 보여주면 OpenAI 모델이 자동으로 학습되나요?

풀이:
예시는 현재 run의 입력입니다. 모델 학습은 별도 절차이며, 이 파일은 store의 policy만 갱신합니다.

정답:
자동으로 학습되지 않습니다.

왜 이 문제가 필요한가:
preference 기반 instruction update와 실제 모델 학습을 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 9는 PPO와 DPO처럼 preference 또는 reward signal을 이용해 행동을 개선하는 방법을 설명합니다. 이 파일은 복잡한 학습 알고리즘을 구현하지 않고, `PreferenceExample` 배열을 근거로 다음 실행에 쓸 `PolicyProfile.instructions`를 갱신합니다. `revision`은 policy가 몇 번째로 바뀌었는지 보여주는 학습용 추적 값입니다.

이 단계의 핵심 요약 3줄

- `PreferenceExample`은 prompt, preferred, rejected, reason을 담습니다.
- `PolicyProfile`은 다음 실행에 적용할 instructions와 revision입니다.
- update 결과는 `PreferencePolicyStore.put()`으로 저장되어야 합니다.

### 이해 확인 문제
문제:
이 코드에서 revision이 증가하는 대상은 모델인가요, policy profile인가요?

풀이:
코드는 모델을 학습시키지 않습니다. store에 저장된 policy profile의 revision만 증가합니다.

정답:
policy profile입니다.

왜 이 문제가 필요한가:
preference update의 저장 단위를 명확히 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiPreferencePolicyUpdate()`는 store에서 현재 policy를 읽고, preference examples를 먼저 기록합니다. 그다음 `PreferencePolicyAgent`를 실행해 updated instructions를 받습니다. 결과가 비어 있으면 오류를 내고, 정상 결과면 `revision`을 하나 올린 `policyAfter`를 저장합니다. 반환값에는 `policyBefore`, `policyAfter`, 사용한 examples, model name이 들어갑니다.

한 문장 요약:
이 파일은 chosen/rejected preference examples를 다음 실행 규칙으로 바꾸는 안전한 policy update 예제입니다.

### 이해 확인 문제
문제:
preference examples를 store에 기록한 뒤 policy를 저장하는 이유는 무엇인가요?

풀이:
어떤 선호 데이터가 어떤 policy revision의 근거가 되었는지 나중에 확인할 수 있어야 합니다.

정답:
policy update의 근거 데이터를 남기기 위해서입니다.

왜 이 문제가 필요한가:
learning data와 policy change를 함께 추적하는 습관이 필요하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제의 핵심은 preference data를 모델 학습처럼 과장하지 않고, OpenAI SDK workflow 안에서 안전한 policy update로 읽는 것입니다. `Runner.run()`은 새 instructions를 만들고, TypeScript store는 그 instructions를 revision과 함께 저장합니다. 다음 실행에서 이 policy를 다시 읽어 input에 넣으면 preference가 agent 행동에 반영됩니다.

### 이해 확인 문제
문제:
`policyAfter`를 저장했지만 다음 실행에서 읽어 쓰지 않으면 어떤 문제가 있나요?

풀이:
저장된 policy가 실제 agent input으로 들어가지 않으므로 다음 행동이 바뀌지 않습니다.

정답:
preference update가 다음 행동에 연결되지 않습니다.

왜 이 문제가 필요한가:
policy 저장과 Runner 입력 wiring이 함께 있어야 adaptation이 완성된다는 점을 확인하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: preference examples는 현재 run의 입력이지 자동 학습이 아닙니다.
- 2단계에서 알아야 할 핵심: 이 파일은 preference를 policy instructions와 revision으로 저장합니다.
- 원문이 말하는 핵심: 선호 신호는 agent 행동 개선의 근거가 될 수 있습니다.
- 문제를 통해 확인해야 할 핵심: preference data, policy update, 다음 실행 연결을 분리해서 봐야 합니다.
