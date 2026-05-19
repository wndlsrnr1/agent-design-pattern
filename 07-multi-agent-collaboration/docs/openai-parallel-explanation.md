# OpenAI Agents SDK Parallel Workflow 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-parallel.ts`의 `runOpenAiParallelWorkflow`, 134-198행입니다. 이 코드는 PDF 125-126쪽의 Google ADK ParallelAgent 예제를 OpenAI Agents SDK와 `Promise.all` fan-out/fan-in 구조로 옮긴 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "독립적인 일을 동시에 처리하기"를 보여줍니다. 날씨 확인과 뉴스 확인은 서로의 결과를 기다릴 필요가 없습니다. 그래서 두 작업을 동시에 시작하고, 둘 다 끝나면 결과를 모을 수 있습니다.

병렬 처리에서 중요한 것은 결과가 섞이지 않게 저장하는 것입니다. 날씨 결과는 weather data로, 뉴스 결과는 news data로 따로 저장해야 나중에 합칠 때 헷갈리지 않습니다.

초보자가 헷갈리기 쉬운 점은 병렬이 항상 좋은 선택은 아니라는 점입니다. 한 작업의 결과가 다음 작업의 입력이라면 순차가 맞습니다. 하지만 서로 독립적인 작업이라면 병렬이 자연스럽습니다.

이 단계의 핵심 요약 3줄

- 병렬 처리는 독립적인 작업을 동시에 실행하는 방식입니다.
- 병렬 결과는 서로 다른 이름으로 보관해야 합니다.
- 의존성이 있는 작업은 병렬보다 순차 실행이 맞습니다.

### 이해 확인 문제
문제:
날씨 조회와 뉴스 조회가 서로의 결과를 필요로 하지 않는다면 어떤 실행 방식이 적합한가요?

풀이:
1. 두 작업은 서로 독립적입니다.
2. 한쪽 결과가 다른 쪽 입력이 아닙니다.
3. 동시에 실행해도 흐름이 깨지지 않습니다.

정답:
병렬 실행이 적합합니다.

왜 이 문제가 필요한가:
이 코드가 `Promise.all`로 weather agent와 news agent를 동시에 실행하는 이유를 이해할 수 있습니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

OpenAI Agents SDK의 agent는 runner로 실행됩니다. 이 예제에서는 ADK의 `ParallelAgent` class 대신 JavaScript의 `Promise.all`을 사용합니다. 이렇게 하면 두 agent 실행을 동시에 시작하고, 두 결과가 모두 준비될 때까지 기다릴 수 있습니다.

이후 fan-in 단계가 있습니다. fan-out은 weather/news agent를 나눠 동시에 실행하는 단계이고, fan-in은 두 결과를 `SynthesisAgent`에게 넣어 하나의 사용자용 요약으로 합치는 단계입니다.

PDF의 `output_key="weather_data"`와 `output_key="news_data"`는 이 코드에서 `ParallelWorkflowState`의 `weatherData`, `newsData`로 표현됩니다. 결과 key를 분리하는 설계 철학은 유지됩니다.

이 단계의 핵심 요약 3줄

- `Promise.all`은 독립 agent들을 동시에 실행하는 fan-out에 사용됩니다.
- `SynthesisAgent`는 병렬 결과를 다시 합치는 fan-in 단계입니다.
- ADK의 output key 분리는 TypeScript state의 별도 필드로 표현됩니다.

### 이해 확인 문제
문제:
weather와 news 결과를 같은 변수에 저장하면 어떤 문제가 생길 수 있나요?

풀이:
1. 두 결과의 출처가 섞입니다.
2. 어떤 값이 날씨이고 어떤 값이 뉴스인지 알기 어려워집니다.
3. synthesis 단계가 잘못된 입력을 받을 수 있습니다.

정답:
결과 출처가 불명확해지고 나중에 합칠 때 오류가 생길 수 있습니다.

왜 이 문제가 필요한가:
병렬 workflow에서는 결과 분리가 핵심 안전장치이기 때문입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-parallel.ts` 134-198행의 `runOpenAiParallelWorkflow`입니다. 137-141행에서 GLM 설정, runner, location, topic을 준비합니다.

143-160행에서는 세 agent를 만듭니다. `WeatherFetcherAgent`는 location의 weather report를 만들고, `NewsFetcherAgent`는 topic의 top news story를 만듭니다. `SynthesisAgent`는 두 결과를 하나로 합칩니다.

162-165행이 병렬 실행입니다. `Promise.all` 안에서 weather agent와 news agent를 동시에 실행합니다. 두 실행이 모두 끝난 뒤 167-170행에서 결과를 각각 `weatherData`, `newsData`로 저장합니다. 하나라도 비어 있으면 171-173행에서 오류를 냅니다.

175-181행은 fan-in입니다. weather와 news 결과를 `synthesisInput`에 함께 넣고 `SynthesisAgent`를 실행합니다. 182-187행에서 combined summary를 확인하고, 마지막 189-197행에서 전체 결과를 반환합니다.

한 문장 요약:
이 코드는 weather agent와 news agent를 병렬로 실행한 뒤, 두 결과를 synthesis agent가 하나의 요약으로 합치게 합니다.

### 이해 확인 문제
문제:
`SynthesisAgent`가 실행되기 전에 필요한 두 값은 무엇인가요?

풀이:
1. synthesis는 weather와 news를 합치는 단계입니다.
2. 따라서 weather agent 결과가 필요합니다.
3. news agent 결과도 필요합니다.

정답:
`weatherData`와 `newsData`입니다.

왜 이 문제가 필요한가:
fan-in 단계는 병렬 결과가 모두 준비된 뒤에야 의미가 있기 때문입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 순차 예제와 비슷하게 agent 여러 개를 실행하는 코드처럼 보입니다. 하지만 핵심 차이는 weather와 news 작업이 서로 기다리지 않고 동시에 시작된다는 점입니다.

기초적으로는 독립 작업을 나눠 맡기는 병렬 처리입니다. 프로젝트 배경에서는 ADK의 `ParallelAgent`를 그대로 쓰지 않고, TypeScript의 `Promise.all`로 실행 방식을 명시했습니다. 이 선택은 학습자가 "어떤 agent들이 동시에 실행되는지"를 코드에서 바로 볼 수 있게 합니다.

데이터는 location과 topic에서 시작합니다. location은 weather agent로, topic은 news agent로 들어갑니다. 두 결과는 `weatherData`, `newsData`에 따로 저장됩니다. 그 다음 두 값이 synthesis agent 입력으로 들어가 `combinedSummary`가 됩니다.

전체적으로 이 코드는 "독립 작업은 병렬로 fan-out하고, 결과는 분리 저장한 뒤, 마지막에 fan-in한다"는 parallel collaboration 예제로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드가 sequential workflow가 아니라 parallel workflow인 이유는 무엇인가요?

풀이:
1. weather agent와 news agent가 서로의 결과를 필요로 하지 않습니다.
2. 두 agent 실행이 `Promise.all` 안에서 함께 시작됩니다.
3. 결과가 모인 뒤에야 synthesis 단계로 넘어갑니다.

정답:
독립적인 두 agent를 동시에 실행하고 나중에 결과를 합치기 때문입니다.

왜 이 문제가 필요한가:
7장의 parallel processing 패턴을 코드 구조와 연결하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 병렬 실행은 독립 작업을 동시에 처리하는 방식입니다.
- 2단계에서 알아야 할 핵심: `Promise.all`은 fan-out, `SynthesisAgent`는 fan-in 역할을 합니다.
- 선택한 코드가 하는 핵심: weather/news agent를 병렬 실행하고 결과를 합쳐 combined summary를 만듭니다.
- 문제를 통해 확인해야 할 핵심: 병렬 구조에서는 독립성과 결과 분리가 중요합니다.
