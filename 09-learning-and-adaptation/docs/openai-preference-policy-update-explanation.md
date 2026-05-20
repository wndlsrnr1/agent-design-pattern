# OpenAI Preference Policy Update 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-preference-policy-update.ts`의 `PreferenceExample`, `PreferencePolicyStore`, `runOpenAiPreferencePolicyUpdate`입니다. 이 코드는 Chapter 9의 PPO/DPO식 선호도 학습(preference learning) 감각을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 agent 입력(input)에 선호도 예시(preference examples)를 넣는 것은 한 번의 실행 컨텍스트(context)를 제공하는 일입니다. 이것만으로 모델 가중치가 바뀌거나 파인튜닝(fine-tuning)이 일어나지 않습니다. 다음 실행의 행동을 바꾸려면 agent가 만든 정책 지침(policy instructions)을 저장소(store)에 저장하고 다시 읽어야 합니다.

이 단계의 핵심 요약 3줄

- 선호도 예시는 `Runner.run()` 입력으로 들어갑니다.
- 입력 예시는 자동 파인튜닝이 아닙니다.
- 다음 행동 변화는 저장된 정책 지침을 다시 사용할 때 생깁니다.

### 이해 확인 문제
문제:
`PreferencePolicyAgent`에게 선택된/거부된(chosen/rejected) 예시를 보여주면 OpenAI 모델이 자동으로 학습되나요?

풀이:
예시는 현재 실행(run)의 입력입니다. 모델 학습은 별도 절차이며, 이 파일은 저장소의 policy만 갱신합니다.

정답:
자동으로 학습되지 않습니다.

왜 이 문제가 필요한가:
선호도 기반 지침 업데이트(preference-based instruction update)와 실제 모델 학습을 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 9는 PPO와 DPO처럼 선호도 또는 보상 신호(reward signal)를 이용해 행동을 개선하는 방법을 설명합니다. 이 파일은 복잡한 학습 알고리즘을 구현하지 않고, `PreferenceExample` 배열을 근거로 다음 실행에 쓸 `PolicyProfile.instructions`를 갱신합니다. `revision`은 policy가 몇 번째로 바뀌었는지 보여주는 학습용 추적 값입니다.

이 단계의 핵심 요약 3줄

- `PreferenceExample`은 프롬프트(prompt), 선호된 응답(preferred), 거부된 응답(rejected), 이유(reason)를 담습니다.
- `PolicyProfile`은 다음 실행에 적용할 지침(instructions)과 리비전(revision)을 갖습니다.
- 업데이트 결과는 `PreferencePolicyStore.put()`으로 저장되어야 합니다.

### 이해 확인 문제
문제:
이 코드에서 리비전(revision)이 증가하는 대상은 모델인가요, 정책 프로필(policy profile)인가요?

풀이:
코드는 모델을 학습시키지 않습니다. 저장소에 저장된 정책 프로필의 리비전만 증가합니다.

정답:
정책 프로필입니다.

왜 이 문제가 필요한가:
선호도 업데이트(preference update)의 저장 단위를 명확히 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiPreferencePolicyUpdate()`는 저장소에서 현재 policy를 읽고, 선호도 예시를 먼저 기록합니다. 그다음 `PreferencePolicyAgent`를 실행해 업데이트된 지침을 받습니다. 결과가 비어 있으면 오류를 내고, 정상 결과면 `revision`을 하나 올린 `policyAfter`를 저장합니다. 반환값에는 `policyBefore`, `policyAfter`, 사용한 예시, 모델 이름(model name)이 들어갑니다.

한 문장 요약:
이 파일은 선택/거부된 선호도 예시를 다음 실행 규칙으로 바꾸는 안전한 policy update 예제입니다.

### 이해 확인 문제
문제:
선호도 예시를 저장소에 기록한 뒤 policy를 저장하는 이유는 무엇인가요?

풀이:
어떤 선호 데이터가 어떤 policy 리비전의 근거가 되었는지 나중에 확인할 수 있어야 합니다.

정답:
policy update의 근거 데이터를 남기기 위해서입니다.

왜 이 문제가 필요한가:
학습 데이터(learning data)와 정책 변화(policy change)를 함께 추적하는 습관이 필요하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제의 핵심은 선호도 데이터(preference data)를 모델 학습처럼 과장하지 않고, OpenAI SDK 워크플로우(workflow) 안에서 안전한 policy update로 읽는 것입니다. `Runner.run()`은 새 지침을 만들고, TypeScript 저장소는 그 지침을 리비전과 함께 저장합니다. 다음 실행에서 이 policy를 다시 읽어 입력에 넣으면 선호도가 agent 행동에 반영됩니다.

### 이해 확인 문제
문제:
`policyAfter`를 저장했지만 다음 실행에서 읽어 쓰지 않으면 어떤 문제가 있나요?

풀이:
저장된 policy가 실제 agent 입력으로 들어가지 않으므로 다음 행동이 바뀌지 않습니다.

정답:
선호도 업데이트가 다음 행동에 연결되지 않습니다.

왜 이 문제가 필요한가:
policy 저장과 러너(Runner) 입력 연결이 함께 있어야 적응(adaptation)이 완성된다는 점을 확인하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 선호도 예시는 현재 실행의 입력이지 자동 학습이 아닙니다.
- 2단계에서 알아야 할 핵심: 이 파일은 선호도를 정책 지침(policy instructions)과 리비전으로 저장합니다.
- 원문이 말하는 핵심: 선호 신호는 agent 행동 개선의 근거가 될 수 있습니다.
- 문제를 통해 확인해야 할 핵심: 선호도 데이터, 정책 업데이트, 다음 실행 연결을 분리해서 봐야 합니다.
