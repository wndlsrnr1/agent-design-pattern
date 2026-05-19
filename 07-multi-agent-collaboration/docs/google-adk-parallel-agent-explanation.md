# Google ADK ParallelAgent Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 125-126쪽의 Google ADK `ParallelAgent` 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "서로 독립적인 일을 동시에 맡기는 구조"를 보여줍니다. 예를 들어 여행 계획을 세울 때 한 사람은 날씨를 확인하고, 다른 사람은 뉴스를 확인할 수 있습니다. 두 작업은 서로의 결과를 기다리지 않아도 되므로 동시에 진행할 수 있습니다.

병렬 작업을 이해할 때 중요한 것은 독립성과 결과 수집입니다. 서로 의존하지 않는 작업은 병렬로 실행하기 좋습니다. 하지만 병렬로 실행한 뒤에는 각 결과가 섞이지 않도록 따로 저장해야 합니다. 이 예시에서는 날씨 결과와 뉴스 결과를 각각 다른 key에 저장합니다.

초보자가 헷갈리기 쉬운 점은 "병렬"이 항상 더 좋은 것은 아니라는 점입니다. 한 작업의 결과가 다음 작업의 입력이면 sequential이 맞고, 서로 독립적인 작업이면 parallel이 더 자연스럽습니다. 이 코드는 weather와 news처럼 서로 다른 정보를 따로 모으는 상황에 맞습니다.

이 단계의 핵심 요약 3줄

- 병렬 실행은 독립적인 작업을 동시에 처리하는 방식입니다.
- 병렬 결과는 서로 섞이지 않게 분리 저장해야 합니다.
- 앞뒤 의존성이 강한 작업은 병렬보다 순차 실행이 더 적합합니다.

### 이해 확인 문제
문제:
날씨 조회와 뉴스 조회가 서로의 결과를 기다릴 필요가 없다면 어떤 실행 방식이 어울릴까요?

풀이:
1. 두 작업은 서로 독립적입니다.
2. 한쪽 결과가 다른 쪽 입력이 아닙니다.
3. 동시에 실행해도 흐름이 깨지지 않습니다.

정답:
병렬 실행이 어울립니다.

왜 이 문제가 필요한가:
ParallelAgent 예시는 독립적인 정보 수집 작업을 병렬로 실행하는 구조입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

Google ADK의 `ParallelAgent`는 여러 sub-agent를 동시에 실행하도록 orchestration하는 agent입니다. PDF 설명에 따르면 `data_gatherer`는 `weather_fetcher`와 `news_fetcher`를 concurrent하게 실행합니다.

각 agent는 `output_key`를 갖습니다. `weather_fetcher`는 결과를 `session.state["weather_data"]`에 저장하고, `news_fetcher`는 결과를 `session.state["news_data"]`에 저장합니다. 이처럼 병렬 실행에서는 결과 key를 분리해야 나중에 어떤 결과가 어떤 agent에서 왔는지 명확합니다.

PDF 코드 주석은 실제 현업에서는 fetching logic을 tool로 정의하는 편이 더 좋다고 말합니다. 하지만 이 예시에서는 단순성을 위해 agent instruction 안에 fetching logic을 넣습니다. 따라서 확인된 코드는 tool 사용 예시라기보다 ParallelAgent의 구조와 output key 분리를 보여주는 예시입니다.

이 단계의 핵심 요약 3줄

- `ParallelAgent`는 여러 sub-agent를 병렬로 실행합니다.
- 각 sub-agent의 `output_key`는 결과 저장 위치를 분리합니다.
- 이 예시는 병렬 구조 학습을 위해 fetching logic을 instruction에 단순화해 넣습니다.

### 이해 확인 문제
문제:
두 병렬 agent가 같은 `output_key`를 사용하면 어떤 문제가 생길 수 있나요?

풀이:
1. 두 결과가 같은 저장 위치를 사용합니다.
2. 어떤 결과가 마지막에 남을지 헷갈릴 수 있습니다.
3. 결과 출처를 구분하기 어려워집니다.

정답:
결과가 덮어써지거나 섞여서 weather 결과와 news 결과를 구분하기 어려울 수 있습니다.

왜 이 문제가 필요한가:
병렬 workflow에서는 결과 저장 key를 명확히 나누는 것이 중요합니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 125-126쪽의 ParallelAgent 예시입니다. 확인한 코드 블록은 imports, tool 사용에 대한 주석, `weather_fetcher`, `news_fetcher`, `data_gatherer = ParallelAgent(...)`입니다.

먼저 `from google.adk.agents import Agent, ParallelAgent`는 일반 agent와 병렬 실행 agent를 가져옵니다. 이 예시는 Google ADK에서 병렬 sub-agent 묶음을 만드는 최소 구조를 보여줍니다.

주석은 중요한 설계 힌트를 줍니다. 실제 scenario에서는 fetching logic을 tools로 정의하는 것이 더 좋지만, 예시에서는 간단히 agent instruction 안에 logic을 넣는다고 설명합니다. 즉 이 코드는 실제 날씨 API나 뉴스 API를 호출하는 코드가 아니라, 병렬 agent 구성 방식을 설명하기 위한 구조입니다.

`weather_fetcher`는 이름이 `"weather_fetcher"`인 agent입니다. 모델은 `"gemini-2.0-flash-exp"`이고, instruction은 주어진 location의 weather를 가져와 weather report만 반환하라고 합니다. `output_key="weather_data"`가 있으므로 결과는 `session.state["weather_data"]`에 저장됩니다.

`news_fetcher`는 이름이 `"news_fetcher"`인 agent입니다. 같은 모델을 사용하고, instruction은 주어진 topic의 top news story를 가져와 그 story만 반환하라고 합니다. `output_key="news_data"`가 있으므로 결과는 `session.state["news_data"]`에 저장됩니다.

`data_gatherer = ParallelAgent(...)`는 두 agent를 병렬 실행 단위로 묶습니다. 이름은 `"data_gatherer"`이고, `sub_agents`에 `weather_fetcher`와 `news_fetcher`가 들어갑니다. PDF 설명에 따르면 이 ParallelAgent가 두 sub-agent의 실행을 orchestrate하고, 실행이 끝나면 weather와 news 결과가 session state에 모입니다.

한 문장 요약:
이 코드는 weather_fetcher와 news_fetcher를 ParallelAgent 아래에 두어 날씨와 뉴스 정보를 동시에 모으고 각각 `weather_data`, `news_data`에 저장하게 합니다.

### 이해 확인 문제
문제:
이 코드에서 weather 결과와 news 결과가 서로 섞이지 않는 이유는 무엇인가요?

풀이:
1. weather_fetcher는 `output_key="weather_data"`를 사용합니다.
2. news_fetcher는 `output_key="news_data"`를 사용합니다.
3. 두 결과가 다른 state key에 저장됩니다.

정답:
각 agent가 서로 다른 `output_key`를 사용하기 때문입니다.

왜 이 문제가 필요한가:
병렬 실행에서는 결과를 분리해서 저장하는 구조를 이해해야 합니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 sequential 예시와 비슷해 보일 수 있습니다. 둘 다 sub-agent 목록을 만들고 state에 결과를 저장하기 때문입니다. 하지만 핵심 차이는 실행 순서입니다. SequentialAgent는 앞 단계 결과를 뒤 단계가 쓰지만, ParallelAgent는 서로 독립적인 sub-agent들이 동시에 실행될 수 있습니다.

기초적으로는 독립 작업의 병렬 처리입니다. Google ADK 배경에서는 `ParallelAgent`가 병렬 orchestration을 맡고, 각 `Agent`는 자기 instruction에 따라 독립적인 정보를 가져옵니다. 결과는 `output_key`를 통해 state에 분리 저장됩니다.

데이터 흐름을 보면 `weather_fetcher`는 location에 대한 weather report를 만들고 `weather_data`에 저장합니다. `news_fetcher`는 topic에 대한 top news story를 만들고 `news_data`에 저장합니다. `data_gatherer`는 이 둘을 동시에 실행하는 묶음입니다. 이후 실행 결과를 읽는 쪽은 final_state에서 두 key를 각각 확인할 수 있습니다.

만약 weather 결과가 news 결과에 의존한다면 이 구조는 맞지 않을 수 있습니다. 하지만 Chapter 7의 parallel processing처럼 문제의 서로 다른 부분을 동시에 처리하고 나중에 결합하는 상황이라면 이 구조가 적합합니다. 전체적으로 이 코드는 "독립적인 정보 수집 agent들을 병렬로 돌리고 결과를 state에 분리해 모으는 패턴"으로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 예시가 sequential handoff보다 parallel processing에 가까운 이유를 설명하세요.

풀이:
1. weather_fetcher와 news_fetcher는 서로의 결과를 입력으로 쓰지 않습니다.
2. 두 작업은 독립적인 정보 수집입니다.
3. `ParallelAgent`가 둘을 같은 orchestration 단위에서 병렬로 실행합니다.

정답:
두 sub-agent가 독립적인 작업을 수행하고 결과만 나중에 state에 모이기 때문입니다.

왜 이 문제가 필요한가:
Chapter 7의 협업 형태를 실제 ADK 코드 구조와 연결하기 위해서입니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: 병렬 실행은 독립적인 작업을 동시에 처리하고 결과를 나중에 모으는 방식입니다.
- 2단계에서 알아야 할 핵심: `ParallelAgent`와 서로 다른 `output_key`가 병렬 결과 수집 구조를 만듭니다.
- 선택한 코드가 하는 핵심: weather와 news agent를 병렬로 실행하고 결과를 각각 state에 저장합니다.
- 문제를 통해 확인해야 할 핵심: 병렬 구조에서는 작업 독립성과 결과 key 분리가 중요합니다.
