# Google ADK Agent Hierarchy Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 121-123쪽의 Google ADK hierarchical agent structure 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "부모와 자식" 관계를 코드로 만든 예시입니다. 회사나 학교에서 전체 일을 조율하는 사람이 있고, 특정 일을 맡는 담당자가 따로 있는 것처럼, agent 시스템에서도 coordinator가 하위 agent에게 일을 맡길 수 있습니다.

객체지향에서 class는 같은 종류의 객체를 만들기 위한 설계도입니다. PDF 코드의 `TaskExecutor`는 `BaseAgent`를 상속해 새로운 종류의 agent를 정의합니다. 상속은 기존 class가 가진 기본 규칙을 물려받고, 필요한 행동만 직접 구현하는 방식입니다.

또 하나 중요한 기초 개념은 비동기 generator입니다. `async def`는 비동기 함수를 뜻하고, `yield`는 값을 하나씩 내보낸다는 뜻입니다. 이 코드에서는 custom agent가 실행 중 `Event`를 하나 만들어 밖으로 내보냅니다. 초보자가 헷갈리기 쉬운 점은 `yield Event(...)`가 `return`과 다르다는 것입니다. `return`은 함수를 끝내며 값을 돌려주지만, `yield`는 실행 흐름 중간에서 이벤트를 흘려보내는 느낌입니다.

이 단계의 핵심 요약 3줄

- class는 객체를 만들기 위한 설계도입니다.
- 상속은 기존 agent 규칙을 물려받아 새 agent를 만드는 방식입니다.
- `yield Event(...)`는 agent 실행 중 발생한 일을 이벤트로 내보내는 구조입니다.

### 이해 확인 문제
문제:
`class Child(Parent)`처럼 class를 정의하면 일반적으로 어떤 의미인가요?

풀이:
1. `Child`는 새 class입니다.
2. `Parent`의 기본 성질이나 규칙을 물려받습니다.
3. 필요한 부분을 새로 구현하거나 덧붙일 수 있습니다.

정답:
`Child`가 `Parent`를 상속한다는 뜻입니다.

왜 이 문제가 필요한가:
`TaskExecutor(BaseAgent)`를 이해하려면 상속의 기본 의미를 먼저 알아야 합니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

Google ADK 예시에서 `LlmAgent`는 LLM을 사용하는 agent이고, `BaseAgent`는 custom agent를 만들 때 기반이 되는 agent class입니다. PDF 설명에 따르면 `TaskExecutor`는 특정 non-LLM task를 수행하는 custom agent입니다. 즉 모든 agent가 반드시 LLM 호출만 하는 것은 아니고, 어떤 agent는 정해진 로직을 실행할 수도 있습니다.

ADK에서 agent는 hierarchy를 가질 수 있습니다. parent agent는 `sub_agents` 목록을 통해 자식 agent들을 품습니다. 이 예시에서는 `Coordinator`가 parent이고, `Greeter`와 `TaskExecutor`가 sub-agent입니다. parent의 instruction은 어떤 요청을 어떤 sub-agent에게 넘길지 안내합니다.

또한 ADK는 `sub_agents`에 agent를 넣으면 parent-child relationship을 자동으로 설정합니다. PDF 코드 마지막의 `assert greeter.parent_agent == coordinator`와 `assert task_doer.parent_agent == coordinator`는 이 관계가 실제로 만들어졌는지 확인합니다. 이 assert는 실행 결과를 만드는 핵심 로직은 아니지만, hierarchy가 의도대로 구성됐는지 검증하는 안전장치입니다.

이 단계의 핵심 요약 3줄

- `LlmAgent`는 LLM 기반 agent이고 `BaseAgent`는 custom agent의 기반입니다.
- `sub_agents`는 parent agent 아래에 child agent를 배치합니다.
- `assert`는 parent-child 관계가 제대로 만들어졌는지 확인합니다.

### 이해 확인 문제
문제:
`Coordinator`가 `sub_agents=[greeter, task_doer]`를 갖는다면 `Coordinator`는 어떤 역할에 가까울까요?

풀이:
1. 하위 agent들을 목록으로 갖습니다.
2. 요청에 따라 적절한 하위 agent에게 일을 맡길 수 있습니다.
3. 따라서 개별 worker라기보다 조율자에 가깝습니다.

정답:
하위 agent들을 조율하는 parent 또는 coordinator 역할입니다.

왜 이 문제가 필요한가:
이 예시의 핵심은 agent를 계층적으로 묶는 구조이기 때문입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 121-123쪽의 Google ADK hierarchy 예시입니다. 확인한 코드 블록은 imports, `TaskExecutor` class, `_run_async_impl`, `greeter`, `task_doer`, `coordinator`, parent-child assert, 성공 메시지 출력입니다.

먼저 import 블록은 ADK agent와 event 관련 class를 가져옵니다. `LlmAgent`는 모델과 instruction을 가진 agent를 만들 때 사용됩니다. `BaseAgent`는 직접 동작을 구현하는 custom agent의 기반입니다. `InvocationContext`는 실행 중 session이나 상태 같은 맥락을 담는 객체이고, `Event`는 agent가 실행 중 발생시킨 결과나 신호를 표현합니다. `AsyncGenerator`는 비동기적으로 이벤트를 하나씩 낼 수 있음을 타입으로 표현합니다.

`TaskExecutor`는 `BaseAgent`를 상속합니다. 이 class는 `name`을 `"TaskExecutor"`, `description`을 `"Executes a predefined task."`로 둡니다. 이 값들은 agent가 무엇인지 설명하는 metadata 역할을 합니다. `_run_async_impl(self, context)`는 custom agent가 실제 실행될 때 호출되는 구현부입니다.

`_run_async_impl` 안에서는 복잡한 작업 대신 `Event(author=self.name, content="Task finished successfully.")`를 `yield`합니다. 확인된 동작은 이 custom agent가 실행되면 성공 메시지가 담긴 이벤트를 하나 내보낸다는 것입니다. 주석상 의도는 실제 custom logic이 들어갈 자리를 보여주기 위한 간단한 예시입니다.

그다음 `greeter`는 `LlmAgent`로 만들어집니다. 이름은 `"Greeter"`, 모델은 `"gemini-2.0-flash-exp"`, instruction은 friendly greeter로 행동하라는 내용입니다. `task_doer = TaskExecutor()`는 방금 정의한 custom agent를 실제 객체로 만든 것입니다.

`coordinator`도 `LlmAgent`입니다. 이름은 `"Coordinator"`이고, description은 greet와 task execution을 수행할 수 있는 coordinator라고 설명합니다. instruction은 사용자가 greet을 요청하면 `Greeter`에게 위임하고, task 수행을 요청하면 `TaskExecutor`에게 위임하라고 안내합니다. `sub_agents`에는 `greeter`와 `task_doer`가 들어갑니다.

마지막으로 `assert greeter.parent_agent == coordinator`와 `assert task_doer.parent_agent == coordinator`가 실행됩니다. 이 assert가 통과한다는 것은 ADK가 sub-agent 목록을 바탕으로 parent relationship을 자동 설정했다는 뜻입니다. 마지막 print는 hierarchy가 성공적으로 만들어졌다고 알려줍니다.

한 문장 요약:
이 코드는 LLM 기반 Greeter와 custom TaskExecutor를 Coordinator 아래에 두어 Google ADK의 parent-child agent hierarchy를 구성하고 검증합니다.

### 이해 확인 문제
문제:
`task_doer = TaskExecutor()`만 있고 `coordinator`의 `sub_agents`에 넣지 않으면 parent-child 관계는 어떻게 될까요?

풀이:
1. `TaskExecutor` 객체는 만들어집니다.
2. 하지만 parent agent 아래에 등록되지 않습니다.
3. 따라서 `task_doer.parent_agent == coordinator`라고 볼 근거가 사라집니다.

정답:
TaskExecutor 객체는 존재하지만 Coordinator의 child agent로 연결되지 않습니다.

왜 이 문제가 필요한가:
이 코드에서 hierarchy는 객체 생성만으로 생기는 것이 아니라 `sub_agents` 설정으로 만들어지기 때문입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 ADK의 class 이름과 비동기 이벤트 구조가 섞여 있어 어렵게 느껴집니다. 하지만 실제로는 "coordinator 한 명 아래에 인사 담당 agent와 작업 수행 agent를 붙이는 예시"입니다.

기초적으로는 class 상속으로 custom agent를 만들고, 객체 생성으로 agent instance를 만듭니다. ADK 배경에서는 `LlmAgent`가 LLM 기반 역할을 담당하고, `BaseAgent`를 상속한 `TaskExecutor`는 정해진 custom logic을 실행합니다. 이 둘은 같은 parent 아래에 들어갈 수 있습니다.

데이터와 실행 구조를 따라가면 먼저 `TaskExecutor` class가 정의됩니다. 이 agent가 실행되면 성공 이벤트를 하나 냅니다. 이후 `Greeter` LLM agent와 `TaskExecutor` custom agent가 만들어지고, `Coordinator` LLM agent의 `sub_agents` 목록에 들어갑니다. Coordinator의 instruction은 어떤 요청을 어떤 child에게 맡길지 설명합니다. ADK는 이 목록을 보고 child들의 `parent_agent`를 coordinator로 설정합니다.

마지막 assert는 이 관계가 실제로 만들어졌는지 확인합니다. 만약 `sub_agents` 연결이 없거나 잘못됐다면 assert가 실패할 수 있습니다. 따라서 이 예시는 Chapter 7의 hierarchical structure를 코드로 보여주는 가장 작은 형태입니다. 전체적으로는 "parent agent가 여러 specialized child agent를 품고 delegation의 중심이 되는 구조"로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드가 Chapter 7의 어떤 관계 모델을 가장 직접적으로 보여주나요?

풀이:
1. 하나의 Coordinator가 있습니다.
2. Coordinator 아래에 Greeter와 TaskExecutor가 있습니다.
3. parent가 child들을 조율하는 구조입니다.

정답:
Hierarchical 또는 supervisor-style agent structure입니다.

왜 이 문제가 필요한가:
코드 구조를 Chapter 7의 관계 모델과 연결해야 단순 문법이 아니라 설계 패턴으로 이해할 수 있습니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: class 상속, 비동기 이벤트, parent-child 관계를 이해해야 합니다.
- 2단계에서 알아야 할 핵심: Google ADK의 `LlmAgent`, `BaseAgent`, `sub_agents`, `parent_agent`가 hierarchy를 만듭니다.
- 선택한 코드가 하는 핵심: Coordinator 아래에 Greeter와 TaskExecutor를 child agent로 붙이고 관계를 assert로 확인합니다.
- 문제를 통해 확인해야 할 핵심: hierarchy는 agent 객체만 만든다고 생기지 않고 `sub_agents` 연결로 만들어집니다.
