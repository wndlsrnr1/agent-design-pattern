# OpenAI Agents SDK Blog Crew 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-blog-crew.ts`의 GLM 실행 준비 코드와 `runOpenAiBlogCrew` 함수, 18-184행입니다. 이 코드는 PDF 119-121쪽의 CrewAI blog crew 예제를 OpenAI Agents SDK 형태로 옮긴 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드를 이해하려면 먼저 "작업을 순서대로 나누기"를 알아야 합니다. 글 하나를 만들 때도 바로 글을 쓰기보다 먼저 자료를 조사하고, 그 다음 조사 결과를 바탕으로 글을 씁니다. 프로그램에서도 한 단계의 출력이 다음 단계의 입력이 될 수 있습니다.

또 중요한 개념은 함수의 입력과 출력입니다. `runOpenAiBlogCrew`는 실행 옵션을 입력으로 받고, 마지막에는 `BlogCrewResult`라는 결과 객체를 돌려줍니다. 중간에는 researcher agent가 만든 `researchSummary`가 writer agent의 입력으로 들어갑니다.

초보자가 헷갈리기 쉬운 점은 `new Agent(...)`가 곧바로 모델을 실행하는 것이 아니라는 점입니다. agent는 역할과 지시문을 가진 설정이고, 실제 실행은 `runner.run(...)`을 호출할 때 일어납니다.

이 단계의 핵심 요약 3줄

- 복잡한 일은 순서 있는 작은 단계로 나눌 수 있습니다.
- 앞 단계의 출력은 다음 단계의 입력이 될 수 있습니다.
- agent 생성과 agent 실행은 서로 다른 일입니다.

### 이해 확인 문제
문제:
조사 단계와 글쓰기 단계를 나누면 어떤 장점이 있나요?

풀이:
1. 조사 담당은 자료를 모으는 일에 집중합니다.
2. 글쓰기 담당은 조사 결과를 읽기 쉬운 문장으로 바꾸는 일에 집중합니다.
3. 단계가 나뉘면 각 단계의 결과를 따로 확인할 수 있습니다.

정답:
역할과 책임이 분리되어 흐름이 더 명확해집니다.

왜 이 문제가 필요한가:
이 코드의 핵심이 researcher와 writer의 순차 협업이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

이 예제 파일은 `.env`의 GLM 설정을 OpenAI 호환 방식으로 직접 읽습니다. `buildGlmRuntimeConfig`, `createGlmRunner`, `toTextOutput`이 같은 파일 안에 있어서, 학습자는 이 파일 하나만 열어도 API key, base URL, model 이름이 어떻게 실행 설정으로 바뀌는지 볼 수 있습니다.

OpenAI Agents SDK에서는 `Agent`가 역할, 모델, instructions를 가집니다. 하지만 여러 agent를 순차로 실행하는 흐름은 개발자가 TypeScript 코드로 명시할 수 있습니다. 이 예제는 CrewAI의 `Task(context=[...])` 대신, researcher의 결과 문자열을 writer 입력 프롬프트에 직접 넣습니다.

테스트 가능성도 중요한 배경입니다. `RunBlogCrewOptions`에는 `runner?: AgentRunner`가 있어서 실제 네트워크 호출 없이 fake runner를 넣어 데이터 흐름을 검증할 수 있습니다. 학습용 코드이면서 테스트 가능한 코드가 되도록 만든 설계입니다.

이 단계의 핵심 요약 3줄

- GLM 연결 설정은 이 예제 파일 안의 런타임 준비 코드가 담당합니다.
- OpenAI Agents SDK의 `Agent`는 역할과 지시문을 담는 실행 단위입니다.
- 이 예제의 sequential handoff는 문자열 입력 계약으로 명시됩니다.

### 이해 확인 문제
문제:
`runner`를 외부에서 주입할 수 있게 하면 테스트에서 어떤 점이 좋아지나요?

풀이:
1. 실제 LLM API를 호출하지 않아도 됩니다.
2. researcher와 writer가 어떤 순서로 호출되는지 확인할 수 있습니다.
3. writer 입력에 researcher 출력이 들어갔는지 검증할 수 있습니다.

정답:
네트워크 없이 협업 흐름을 안정적으로 테스트할 수 있습니다.

왜 이 문제가 필요한가:
이 프로젝트의 예제들은 학습용이면서 자동 테스트로 데이터 흐름을 확인해야 하기 때문입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-blog-crew.ts` 18-184행입니다. 18-111행은 GLM 실행 준비 코드이고, 126-184행의 `runOpenAiBlogCrew`는 researcher agent와 writer agent를 만든 뒤 두 agent를 순서대로 실행합니다.

먼저 40-111행에서 `.env`를 `GlmRuntimeConfig`로 바꾸고, GLM용 `OpenAIProvider`와 `Runner`를 만드는 방법을 보여줍니다. 129-132행에서는 실행 옵션에서 `runtimeConfig`, `runner`, `topic`을 준비합니다. 옵션으로 설정이 들어오면 그것을 쓰고, 없으면 같은 파일 안의 함수로 실제 GLM runner를 만듭니다.

134-143행의 `ResearcherAgent`는 AI trend를 조사하는 역할입니다. instructions는 "top 3 trend를 찾고, 실용적 영향과 근거를 중심으로 bullet summary를 반환하라"는 내용입니다.

145-154행의 `BlogWriterAgent`는 조사 결과를 일반 독자가 읽기 좋은 blog post로 바꾸는 역할입니다. 이 agent는 독립적으로 조사하지 않고, 뒤에서 전달받는 `researchSummary`를 근거로 글을 씁니다.

156-164행에서 researcher를 먼저 실행하고 결과를 `researchSummary`로 정규화합니다. 결과가 비어 있으면 다음 단계로 넘어가지 않고 오류를 냅니다. 166-172행에서는 writer에게 넘길 입력을 만들며, 이 입력 안에 `Research summary:\n${researchSummary}`가 들어갑니다. 마지막으로 writer 결과를 `blogPost`로 만들고 178-184행에서 최종 객체를 반환합니다.

초보자가 헷갈리기 쉬운 부분은 "writer가 researcher 객체를 직접 참조하지 않는다"는 점입니다. OpenAI SDK 버전에서는 앞 단계 산출물을 문자열 계약으로 명시해서 다음 agent에게 전달합니다.

한 문장 요약:
`runOpenAiBlogCrew`는 researcher가 만든 조사 요약을 writer 입력에 넣어 blog post를 생성하는 순차 협업 예제입니다.

### 이해 확인 문제
문제:
writer 입력에 `Research summary`가 빠지면 어떤 문제가 생길 수 있나요?

풀이:
1. writer agent는 글을 쓰라는 요청만 받습니다.
2. 앞 단계 조사 결과를 명시적으로 보지 못합니다.
3. 그러면 researcher와 writer의 순차 연결이 약해집니다.

정답:
writer가 researcher의 결과를 근거로 글을 쓰지 못할 수 있습니다.

왜 이 문제가 필요한가:
이 코드의 핵심은 두 agent가 있다는 사실이 아니라 앞 단계 결과가 뒤 단계 입력이 된다는 점입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 OpenAI Agents SDK 코드처럼 보이지만, 실제로는 PDF의 CrewAI sequential crew 철학을 TypeScript로 풀어낸 것입니다. 어려운 점은 CrewAI의 `Task`와 `context`가 사라지고, 그 대신 직접 `runner.run`을 두 번 호출한다는 점입니다.

기본 아이디어는 단순합니다. 먼저 researcher agent가 주제에 대한 조사 요약을 만듭니다. 그 요약은 `researchSummary`라는 문자열이 됩니다. 다음으로 writer agent 입력에 그 문자열을 넣습니다. writer는 그 자료를 바탕으로 최종 blog post를 씁니다.

프로젝트 배경까지 함께 보면, 실행 설정과 실제 모델 runner 생성이 모두 `openai-blog-crew.ts` 안에 있습니다. 테스트에서는 이 runner를 가짜로 바꿔 끼워서 외부 API 없이 흐름을 확인합니다. 데이터는 topic에서 시작해 research summary로 바뀌고, 다시 blog post로 변환되어 `BlogCrewResult`로 반환됩니다.

결과적으로 이 코드는 "조사자와 작성자의 순차 협업"으로 이해하면 됩니다. CrewAI의 context 연결을 OpenAI Agents SDK에서는 명시적인 문자열 전달과 함수 반환 타입으로 표현한 코드입니다.

### 이해 확인 문제
문제:
이 코드의 데이터 흐름을 순서대로 쓰세요.

풀이:
1. `topic`이 researcher 입력으로 들어갑니다.
2. researcher 출력이 `researchSummary`가 됩니다.
3. `researchSummary`가 writer 입력에 포함되고 writer 출력이 `blogPost`가 됩니다.

정답:
topic -> researchSummary -> blogPost -> BlogCrewResult

왜 이 문제가 필요한가:
전체 흐름을 말할 수 있어야 이 코드가 sequential handoff를 어떻게 구현했는지 이해한 것입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: agent 생성과 실행은 다르고, 앞 단계 출력은 다음 단계 입력이 될 수 있습니다.
- 2단계에서 알아야 할 핵심: GLM runner 준비와 협업 흐름이 한 파일 안에 함께 드러납니다.
- 선택한 코드가 하는 핵심: researcher 결과를 writer 입력에 넣어 blog post를 만듭니다.
- 문제를 통해 확인해야 할 핵심: 순차 협업의 핵심은 agent 수가 아니라 중간 산출물 전달입니다.
