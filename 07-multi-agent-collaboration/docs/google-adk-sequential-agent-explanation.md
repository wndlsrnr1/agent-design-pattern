# Google ADK SequentialAgent Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 124-125쪽의 Google ADK `SequentialAgent` 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "앞 단계 결과를 다음 단계가 사용하는 파이프라인"입니다. 요리를 예로 들면, 먼저 재료를 준비하고 그 재료를 사용해 조리하는 순서가 있습니다. 재료 준비가 끝나기 전에 조리 단계를 제대로 할 수 없습니다. 코드의 sequential workflow도 같은 생각입니다.

입력과 출력도 중요합니다. 어떤 단계가 결과를 만들면 그 결과는 다음 단계의 입력이나 참고 자료가 될 수 있습니다. 프로그램에서는 이런 중간 결과를 state에 저장해 다음 단계가 꺼내 쓰도록 만들 수 있습니다.

초보자가 헷갈리기 쉬운 점은 "순서대로 실행된다"와 "데이터가 자동으로 의미 있게 해석된다"가 다르다는 점입니다. 순서만 있어도 부족하고, 앞 단계 결과가 어디에 저장되는지, 뒤 단계가 그 값을 어떻게 사용해야 하는지 알려줘야 합니다. 이 예시에서는 `output_key="data"`와 step2 instruction이 그 역할을 합니다.

이 단계의 핵심 요약 3줄

- sequential workflow는 단계를 정해진 순서대로 실행합니다.
- 앞 단계 결과는 state에 저장해 뒤 단계가 사용할 수 있습니다.
- 실행 순서와 데이터 전달 위치를 함께 봐야 합니다.

### 이해 확인 문제
문제:
두 단계 작업에서 1단계 결과를 2단계가 써야 한다면 1단계 결과는 어떻게 처리되어야 할까요?

풀이:
1. 1단계 결과가 사라지면 2단계가 볼 수 없습니다.
2. 따라서 어딘가에 저장되어야 합니다.
3. 2단계는 저장 위치를 알고 있어야 합니다.

정답:
1단계 결과를 공유 가능한 상태나 저장 공간에 넣고, 2단계가 그 위치를 읽게 해야 합니다.

왜 이 문제가 필요한가:
SequentialAgent 예시의 핵심이 `session.state["data"]`를 통한 단계 간 전달이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

Google ADK의 `SequentialAgent`는 sub-agent들을 정해진 순서대로 실행하는 agent입니다. PDF 설명에 따르면 이 예시는 `step1`과 `step2`로 이루어진 간단한 pipeline입니다. `step1`이 먼저 실행되고 그 출력이 session state의 `"data"` key에 저장됩니다. 이후 `step2`가 그 data를 분석하고 요약합니다.

`Agent(name="Step1_Fetch", output_key="data")`에서 `output_key`는 agent의 출력을 state에 저장할 key를 지정합니다. 이 key가 있어야 다음 단계가 `"data"`라는 이름으로 앞 단계 결과를 찾을 수 있습니다.

`step2`의 instruction은 `"state['data']"`에서 정보를 찾아 분석하라고 말합니다. 이 instruction은 단순 설명이 아니라 agent가 어떤 state 값을 사용해야 하는지 알려주는 실행 지침입니다. 즉 데이터 전달은 `output_key`와 instruction이 함께 맞물려야 명확해집니다.

이 단계의 핵심 요약 3줄

- `SequentialAgent`는 sub-agent를 순서대로 실행합니다.
- `output_key="data"`는 step1 결과를 `session.state["data"]`에 저장한다는 뜻입니다.
- step2 instruction은 그 저장된 값을 읽어 분석하라고 알려줍니다.

### 이해 확인 문제
문제:
`step1`의 output_key가 `"data"`인데 `step2`가 `state['result']`를 보라고 지시받으면 어떤 문제가 생길 수 있나요?

풀이:
1. step1 결과는 `"data"` key에 저장됩니다.
2. step2는 `"result"` key를 찾으려 합니다.
3. 저장 위치와 읽는 위치가 달라 데이터 연결이 끊깁니다.

정답:
step2가 step1 결과를 제대로 찾지 못할 수 있습니다.

왜 이 문제가 필요한가:
순차 pipeline에서는 key 이름의 일관성이 데이터 흐름을 결정합니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 124-125쪽의 SequentialAgent 예시입니다. 확인한 코드 블록은 imports, `step1`, `step2`, `pipeline = SequentialAgent(...)`, 실행 시 데이터 흐름을 설명하는 주석입니다.

먼저 `from google.adk.agents import SequentialAgent, Agent`는 순차 실행을 담당하는 `SequentialAgent`와 일반 agent를 가져옵니다. 이 예시는 custom class나 복잡한 event를 만들지 않고, 간단한 pipeline 구조만 보여줍니다.

`step1 = Agent(name="Step1_Fetch", output_key="data")`는 첫 번째 agent를 만듭니다. 이름은 `Step1_Fetch`입니다. 중요한 설정은 `output_key="data"`입니다. PDF 설명에 따르면 이 agent의 output은 `session.state["data"]`에 저장됩니다. 즉 step1은 정보를 가져오고 그 결과를 `"data"`라는 key 아래에 남기는 역할입니다.

`step2 = Agent(...)`는 두 번째 agent입니다. 이름은 `Step2_Process`이고 instruction은 `state['data']`에 있는 정보를 분석하고 summary를 제공하라는 내용입니다. step2는 직접 `output_key`를 설정하지 않습니다. 이 예시에서 step2의 핵심은 앞 단계가 남긴 state 값을 사용하도록 지시받는다는 점입니다.

`pipeline = SequentialAgent(name="MyPipeline", sub_agents=[step1, step2])`는 두 agent를 순차 pipeline으로 묶습니다. `sub_agents` 배열의 순서가 중요합니다. 먼저 step1, 그다음 step2입니다. PDF 설명은 initial input이 들어오면 step1이 먼저 실행되고, response가 `session.state["data"]`에 저장된 뒤 step2가 실행된다고 설명합니다.

마지막 주석은 이 pipeline의 실행 의미를 다시 설명합니다. Step1의 response가 state에 저장되고 Step2가 instruction에 따라 그 state 정보를 사용합니다. 확인된 의도는 multi-step AI 또는 data processing pipeline에서 한 단계의 output이 다음 단계 input이 되는 구조를 보여주는 것입니다.

한 문장 요약:
이 코드는 Step1이 결과를 `session.state["data"]`에 저장하고 Step2가 그 값을 분석하도록 두 agent를 `SequentialAgent`로 순서대로 묶습니다.

### 이해 확인 문제
문제:
`sub_agents=[step2, step1]`처럼 순서를 바꾸면 왜 문제가 될 수 있나요?

풀이:
1. step2는 `state['data']`를 분석하라고 지시받았습니다.
2. 하지만 step1이 아직 실행되지 않으면 data가 없을 수 있습니다.
3. 따라서 step2가 필요한 입력 없이 먼저 실행될 위험이 있습니다.

정답:
step2가 step1의 결과가 저장되기 전에 실행되어 필요한 data를 찾지 못할 수 있습니다.

왜 이 문제가 필요한가:
SequentialAgent에서는 sub-agent 순서가 데이터 흐름과 직접 연결됩니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 너무 짧아서 오히려 중요한 점을 놓치기 쉽습니다. 핵심은 agent 두 개가 있다는 사실이 아니라, 첫 번째 agent의 출력이 state에 저장되고 두 번째 agent가 그 저장된 값을 사용한다는 점입니다.

기초적으로는 순차 pipeline입니다. 첫 단계가 자료를 만들고, 두 번째 단계가 그 자료를 처리합니다. Google ADK 배경에서는 `SequentialAgent`가 이 순서를 보장하고, `output_key`가 중간 결과의 저장 위치를 정합니다. step2의 instruction은 그 저장 위치를 읽어야 한다는 약속입니다.

실행 흐름을 따라가면 먼저 `Step1_Fetch`가 실행됩니다. 이 agent의 output은 `session.state["data"]`에 저장됩니다. 그다음 `Step2_Process`가 실행되고, instruction에 따라 `state['data']`의 정보를 분석해 summary를 제공합니다. 마지막으로 `MyPipeline`은 이 두 단계를 하나의 순차 workflow로 묶습니다.

만약 `output_key`가 없거나 step2가 다른 key를 보도록 지시받으면 데이터 전달이 깨질 수 있습니다. 만약 sub-agent 순서가 바뀌면 step2가 필요한 data 없이 먼저 실행될 수 있습니다. 따라서 이 코드는 Chapter 7의 sequential handoff를 Google ADK식 state 기반 pipeline으로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드에서 Step1과 Step2 사이의 "중간 계약"은 무엇인가요?

풀이:
1. Step1은 결과를 만들어야 합니다.
2. 그 결과는 `"data"` key로 state에 저장됩니다.
3. Step2는 그 `"data"`를 읽어 분석합니다.

정답:
`session.state["data"]`에 저장되는 Step1의 출력입니다.

왜 이 문제가 필요한가:
순차 협업에서 중간 산출물이 다음 단계 입력 계약이 된다는 점을 확인하기 위해서입니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: 순차 workflow는 앞 단계 결과를 뒤 단계가 쓰는 구조입니다.
- 2단계에서 알아야 할 핵심: `SequentialAgent`, `output_key`, state key가 데이터 전달을 만듭니다.
- 선택한 코드가 하는 핵심: Step1 결과를 `data`에 저장하고 Step2가 그 값을 분석하게 합니다.
- 문제를 통해 확인해야 할 핵심: sub-agent 순서와 state key가 맞아야 pipeline이 제대로 이어집니다.
