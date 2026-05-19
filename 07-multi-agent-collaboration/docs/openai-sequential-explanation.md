# OpenAI Agents SDK Sequential Workflow 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-sequential.ts`의 `runOpenAiSequentialWorkflow`, 130-185행입니다. 이 코드는 PDF 124-125쪽의 Google ADK SequentialAgent 예제를 OpenAI Agents SDK와 local state로 옮긴 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "파이프라인"입니다. 파이프라인은 한 단계의 결과가 다음 단계로 흘러가는 구조입니다. 예를 들어 1단계에서 자료를 모으고, 2단계에서 그 자료를 요약하는 흐름입니다.

여기서 중요한 것은 중간 결과를 잃어버리지 않는 것입니다. 1단계 결과가 다음 단계에서 필요하다면, 그 결과를 이름 있는 장소에 저장해야 합니다. 이 코드에서는 `state.data`가 그 장소입니다.

초보자가 헷갈리기 쉬운 점은 순서만 맞으면 자동으로 데이터가 전달된다고 생각하는 것입니다. 실제로는 "어디에 저장하고, 어디에서 읽을지"가 맞아야 합니다. 그래서 2단계 입력에는 `state['data']`라는 표현과 실제 data 내용이 함께 들어갑니다.

이 단계의 핵심 요약 3줄

- sequential workflow는 단계를 정해진 순서로 실행합니다.
- 앞 단계 결과는 다음 단계가 읽을 수 있게 저장해야 합니다.
- 순서와 데이터 저장 위치가 함께 맞아야 합니다.

### 이해 확인 문제
문제:
1단계 결과를 2단계가 써야 한다면 1단계 결과는 어떻게 처리되어야 하나요?

풀이:
1. 결과를 그냥 버리면 2단계가 볼 수 없습니다.
2. 공유 가능한 이름 아래 저장해야 합니다.
3. 2단계는 그 이름을 알고 읽어야 합니다.

정답:
중간 상태에 저장하고 2단계 입력에서 그 값을 읽게 해야 합니다.

왜 이 문제가 필요한가:
이 코드의 핵심이 `state.data`를 통한 단계 간 데이터 전달이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

PDF의 ADK 예제는 `output_key="data"`로 step1의 결과를 session state에 저장합니다. 이 OpenAI SDK 버전은 ADK session state 대신 TypeScript 객체 `SequentialWorkflowState`를 사용합니다. 즉 `state.data`가 PDF의 `session.state["data"]` 역할을 합니다.

OpenAI Agents SDK의 agent는 각각 독립적으로 실행됩니다. 그래서 step1 agent를 실행한 뒤, 개발자가 결과를 꺼내 local state에 저장하고, step2 agent 입력에 그 값을 넣어야 합니다. 이 구조는 데이터 흐름이 코드에서 직접 보이기 때문에 학습용으로 읽기 쉽습니다.

테스트에서는 fake runner를 넣어 실제 API 호출 없이 `Step1FetchAgent`와 `Step2ProcessAgent`가 어떤 순서와 입력으로 실행되는지 확인합니다.

이 단계의 핵심 요약 3줄

- ADK의 `output_key`는 이 코드에서 `state.data`로 표현됩니다.
- OpenAI SDK에서는 단계 간 입력 전달을 TypeScript 코드가 명시합니다.
- runner 주입 덕분에 순차 데이터 흐름을 네트워크 없이 테스트합니다.

### 이해 확인 문제
문제:
step1 결과는 `state.data`에 저장했는데 step2 입력에 그 값을 넣지 않으면 어떤 일이 생길 수 있나요?

풀이:
1. state에는 값이 존재합니다.
2. 하지만 step2 agent는 입력으로 그 값을 받지 못합니다.
3. 그러면 step2가 앞 단계 결과를 활용하지 못할 수 있습니다.

정답:
순차 pipeline의 데이터 연결이 끊길 수 있습니다.

왜 이 문제가 필요한가:
저장과 전달이 모두 있어야 sequential workflow가 완성되기 때문입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-sequential.ts` 130-185행의 `runOpenAiSequentialWorkflow`입니다. 133-136행에서는 GLM 설정, runner, 입력 문장을 준비합니다.

138-146행의 `Step1FetchAgent`는 source information을 만드는 첫 번째 agent입니다. 148-156행의 `Step2ProcessAgent`는 `state['data']`에 있는 정보를 분석해 summary를 만드는 두 번째 agent입니다.

158-161행에서 step1을 먼저 실행하고 결과를 `state.data`로 저장합니다. 결과가 비어 있으면 162-164행에서 오류를 냅니다. 166-169행에서는 step2 입력을 만들며, 이 입력 안에 `state['data']:\n${state.data}`가 들어갑니다.

170-176행에서 step2를 실행하고 summary를 확인합니다. 마지막 178-184행에서는 원래 입력, 중간 data, 최종 summary, model 이름을 `SequentialWorkflowResult`로 반환합니다.

한 문장 요약:
이 코드는 Step1FetchAgent 결과를 `state.data`에 저장한 뒤 Step2ProcessAgent가 그 값을 요약하게 하는 순차 pipeline입니다.

### 이해 확인 문제
문제:
`Step2ProcessAgent`가 실행되기 전에 반드시 만들어져야 하는 값은 무엇인가요?

풀이:
1. step2는 `state['data']`를 분석하라는 지시를 받습니다.
2. 그 값은 step1 실행 결과에서 옵니다.
3. 따라서 step1 결과인 `state.data`가 먼저 필요합니다.

정답:
`state.data`입니다.

왜 이 문제가 필요한가:
순차 workflow에서는 뒤 단계가 앞 단계 산출물에 의존한다는 점을 확인해야 합니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 agent 두 개를 그냥 차례로 실행하는 코드처럼 보입니다. 하지만 중요한 점은 첫 번째 agent의 출력이 이름 있는 상태인 `state.data`가 되고, 두 번째 agent가 그 상태를 입력으로 받는다는 점입니다.

기본 아이디어는 자료 수집과 자료 처리의 분리입니다. 프로젝트 배경에서는 ADK의 `output_key` 개념을 OpenAI SDK에 그대로 기대하지 않고, TypeScript 객체로 직접 표현합니다. 그래서 코드만 읽어도 "step1 output이 어디로 가고 step2가 무엇을 읽는지"가 보입니다.

데이터는 사용자 입력에서 시작해 `Step1FetchAgent`로 들어갑니다. 그 출력은 `state.data`가 됩니다. 이후 `Step2ProcessAgent` 입력에 `state['data']`라는 이름과 실제 데이터가 함께 들어가고, 최종 summary가 만들어집니다.

따라서 이 코드는 "순서대로 실행한다"가 아니라 "앞 단계 산출물을 명시적 상태 계약으로 뒤 단계에 넘긴다"는 sequential handoff 예제로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드의 중간 계약을 한 줄로 말하면 무엇인가요?

풀이:
1. Step1은 source data를 만듭니다.
2. 그 결과는 `state.data`에 저장됩니다.
3. Step2는 그 값을 읽어 summary를 만듭니다.

정답:
`state.data`가 Step1과 Step2 사이의 중간 계약입니다.

왜 이 문제가 필요한가:
중간 계약을 이해해야 순차 agent workflow의 데이터 흐름을 이해할 수 있습니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 순차 pipeline은 앞 단계 결과를 뒤 단계가 쓰는 구조입니다.
- 2단계에서 알아야 할 핵심: ADK의 session state를 이 코드에서는 local `state.data`로 표현합니다.
- 선택한 코드가 하는 핵심: Step1 결과를 저장하고 Step2 입력에 넣어 summary를 만듭니다.
- 문제를 통해 확인해야 할 핵심: `state.data`가 두 agent 사이의 중간 산출물 계약입니다.
