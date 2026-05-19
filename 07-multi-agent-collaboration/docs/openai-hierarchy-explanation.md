# OpenAI Agents SDK Hierarchy 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-hierarchy.ts`의 `buildOpenAiHierarchyAgents`와 `runOpenAiHierarchy`, 132-199행입니다. 이 코드는 PDF 121-123쪽의 Google ADK hierarchy 예제를 OpenAI Agents SDK의 handoff 구조로 바꾼 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "조율자와 전문가" 구조를 보여줍니다. 회사에서 팀장이 모든 일을 직접 하지 않고, 인사 담당이나 작업 담당에게 일을 넘기는 상황을 떠올리면 쉽습니다. 여기서 coordinator는 팀장이고, greeter와 task specialist는 하위 전문가입니다.

프로그래밍 관점에서는 객체를 여러 개 만들고 그 관계를 설정합니다. 각 agent는 이름, 모델, instructions를 가진 독립 객체입니다. coordinator는 `handoffs` 목록을 통해 자신이 넘길 수 있는 전문가 목록을 압니다.

초보자가 헷갈리기 쉬운 점은 handoff가 일반 함수 호출과 다르다는 점입니다. 함수 호출은 개발자가 바로 실행하지만, handoff는 모델이 대화 흐름 안에서 "이 전문 agent에게 넘기는 것이 맞다"고 판단할 때 사용되는 위임 수단입니다.

이 단계의 핵심 요약 3줄

- hierarchy는 조율자와 전문가 역할을 나누는 구조입니다.
- 각 agent는 이름과 지시문을 가진 독립 실행 단위입니다.
- handoff는 한 agent가 다른 agent에게 대화 제어를 넘기는 위임 방식입니다.

### 이해 확인 문제
문제:
coordinator가 모든 일을 직접 처리하지 않고 specialist에게 넘기는 이유는 무엇인가요?

풀이:
1. 역할별 책임이 명확해집니다.
2. 각 specialist는 자기 일에 맞는 지시문을 가질 수 있습니다.
3. coordinator는 라우팅과 조율에 집중할 수 있습니다.

정답:
역할 분리를 통해 협업 구조를 더 명확하게 만들기 위해서입니다.

왜 이 문제가 필요한가:
hierarchy 예제의 핵심이 parent agent와 specialist agent의 책임 분리이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

OpenAI Agents SDK에서 `handoffs`는 agent 간 위임을 표현합니다. 공식 SDK 개념상 handoff가 발생하면 specialist agent가 대화를 이어받습니다. 따라서 이 예제는 "상위 agent가 하위 agent를 도구처럼 잠깐 쓰는 구조"가 아니라 "필요한 specialist에게 제어권을 넘기는 구조"입니다.

`buildOpenAiHierarchyAgents`는 실행까지 하지 않고 관계만 만듭니다. 이 분리는 테스트와 학습에 도움이 됩니다. 테스트는 coordinator가 실제로 두 handoff target을 갖는지 확인할 수 있고, 실행 함수는 그 구조를 사용해 runner를 호출합니다.

`handoffDescription`도 중요합니다. SDK는 handoff 대상이 무엇을 잘하는지 모델에게 알려줄 수 있습니다. 그래서 `GreeterAgent`에는 greeting 설명이, `TaskSpecialistAgent`에는 predefined task 설명이 들어갑니다.

이 단계의 핵심 요약 3줄

- OpenAI SDK의 handoff는 specialist agent에게 제어권을 넘기는 방식입니다.
- 관계 생성 함수와 실행 함수를 분리해 테스트하기 쉽게 만들었습니다.
- `handoffDescription`은 coordinator가 specialist를 고를 때 도움을 주는 설명입니다.

### 이해 확인 문제
문제:
`handoffDescription`이 비어 있으면 어떤 점이 약해질까요?

풀이:
1. specialist agent가 무엇을 담당하는지 설명이 줄어듭니다.
2. coordinator 모델이 언제 handoff해야 하는지 판단하기 어려워질 수 있습니다.
3. 협업 구조의 의도가 코드에서 덜 드러납니다.

정답:
handoff 대상의 역할이 덜 명확해집니다.

왜 이 문제가 필요한가:
hierarchy 구조에서는 specialist를 언제 선택할지 알려주는 설명이 중요합니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-hierarchy.ts` 132-199행입니다. 132-173행의 `buildOpenAiHierarchyAgents`는 coordinator, greeter, task specialist를 만들고 관계를 묶어 반환합니다.

135-143행은 `GreeterAgent`를 만듭니다. 이 agent는 friendly greeting만 담당합니다. 145-154행은 `TaskSpecialistAgent`를 만들고, predefined task가 성공적으로 끝났다고 보고하는 역할을 줍니다.

156-166행은 `CoordinatorAgent`를 `Agent.create`로 만듭니다. instructions는 greeting 요청이면 `GreeterAgent`에게, task execution 요청이면 `TaskSpecialistAgent`에게 handoff하라고 말합니다. `handoffs: [greeter, taskSpecialist]`가 바로 hierarchy 연결입니다.

175-199행의 `runOpenAiHierarchy`는 실제 실행 함수입니다. 설정과 runner를 준비하고, `buildOpenAiHierarchyAgents`로 만든 coordinator를 실행합니다. 결과가 비어 있으면 오류를 내고, 성공하면 요청, 최종 응답, handoff target 이름, model 이름을 담은 `HierarchyResult`를 반환합니다.

한 문장 요약:
이 코드는 coordinator agent가 greeting과 task specialist에게 handoff할 수 있는 계층형 협업 구조를 만들고 실행합니다.

### 이해 확인 문제
문제:
`handoffs: [greeter, taskSpecialist]`가 없다면 coordinator는 무엇을 잃게 되나요?

풀이:
1. coordinator는 specialist agent 목록을 갖지 못합니다.
2. 모델이 사용할 handoff 선택지가 사라집니다.
3. hierarchy 구조가 단일 agent 실행에 가까워집니다.

정답:
전문 agent에게 위임할 수 있는 연결을 잃습니다.

왜 이 문제가 필요한가:
이 코드에서 hierarchy는 agent를 따로 만드는 것만으로 생기지 않고 handoff 목록으로 만들어지기 때문입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 ADK의 parent-child 관계와 OpenAI SDK의 handoff가 완전히 같은 것처럼 보일 수 있어 어렵습니다. 정확히는 설계 철학을 옮긴 것입니다. ADK의 `sub_agents`는 parent 아래 child를 붙이고, 여기서는 coordinator가 specialist들을 `handoffs`로 보유합니다.

먼저 greeter와 task specialist가 각각 자기 역할을 가진 agent로 정의됩니다. 그 다음 coordinator가 만들어지고, instructions 안에 어떤 요청을 어느 specialist에게 넘길지 규칙이 들어갑니다. 마지막으로 coordinator의 `handoffs` 배열에 두 agent가 등록됩니다.

실행 시 데이터는 사용자의 `request`에서 시작합니다. `runner.run`은 coordinator를 시작 agent로 실행합니다. coordinator가 요청을 보고 handoff가 필요하다고 판단하면 specialist에게 넘길 수 있습니다. 최종 결과는 `finalResponse` 문자열로 정리되어 `HierarchyResult`로 반환됩니다.

전체적으로 이 코드는 "상위 조율자가 요청을 분류하고, 적합한 전문가에게 제어권을 넘기는 supervisor-style 구조"로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 예제가 agent-as-tool 예제와 다른 점은 무엇인가요?

풀이:
1. handoff는 specialist가 대화를 이어받는 방식입니다.
2. agent-as-tool은 원래 agent가 제어권을 유지하며 specialist를 도구처럼 호출합니다.
3. 이 예제는 coordinator가 specialist에게 넘길 수 있으므로 handoff에 가깝습니다.

정답:
이 예제는 specialist에게 제어권을 넘기는 handoff 구조입니다.

왜 이 문제가 필요한가:
7장에는 hierarchy와 agent-as-tool이 모두 나오므로 두 협업 방식을 구분해야 합니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: hierarchy는 조율자와 전문가의 역할 분리입니다.
- 2단계에서 알아야 할 핵심: OpenAI SDK에서는 handoff가 specialist에게 대화 제어를 넘깁니다.
- 선택한 코드가 하는 핵심: CoordinatorAgent가 GreeterAgent와 TaskSpecialistAgent를 handoff target으로 갖습니다.
- 문제를 통해 확인해야 할 핵심: hierarchy 연결은 `handoffs` 배열로 만들어집니다.
