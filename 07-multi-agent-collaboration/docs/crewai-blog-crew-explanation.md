# CrewAI Blog Crew Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 119-121쪽의 `Hands-On code (Crew AI)` 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드를 이해하려면 먼저 "역할을 나눈 작업 흐름"을 떠올리면 됩니다. 혼자서 조사하고 글을 쓰고 검토하는 사람도 있지만, 실제 팀에서는 조사 담당자와 글쓰기 담당자가 나뉘는 경우가 많습니다. 코드에서도 비슷하게 각 agent에게 역할을 주고, task를 맡긴 뒤, 정해진 순서대로 실행하게 만들 수 있습니다.

함수는 어떤 일을 묶어둔 작은 절차입니다. `setup_environment()`는 실행 전에 필요한 준비를 확인하는 함수이고, `main()`은 실제 흐름을 시작하는 함수입니다. 입력이 들어오면 함수 안의 단계들이 순서대로 실행되고, 필요하면 결과나 오류가 밖으로 드러납니다.

또 하나 중요한 개념은 "side effect"입니다. 이 코드는 단순 계산만 하는 것이 아니라 환경 변수를 읽고, 외부 LLM 모델을 호출할 준비를 하고, crew를 실행하고, 결과를 화면에 출력합니다. 초보자가 헷갈리기 쉬운 점은 `Agent` 객체를 만든다고 바로 모델이 답변하는 것은 아니라는 점입니다. 실제 실행은 crew의 `kickoff()`가 호출될 때 일어납니다.

이 단계의 핵심 요약 3줄

- 함수는 실행 절차를 이름 붙여 묶은 것입니다.
- agent와 task를 만든다고 바로 실행되는 것은 아닙니다.
- 이 코드는 환경 확인, agent/task 구성, crew 실행, 출력이라는 side effect가 있습니다.

### 이해 확인 문제
문제:
함수 `prepare()`가 설정을 확인하고, 함수 `run()`이 실제 작업을 실행한다면 두 함수를 나누는 가장 큰 이유는 무엇인가요?

풀이:
1. 설정 확인과 실제 작업은 책임이 다릅니다.
2. 책임이 나뉘면 어디서 문제가 났는지 찾기 쉽습니다.
3. 실행 전 준비를 별도로 검증할 수도 있습니다.

정답:
준비 단계와 실행 단계를 분리해 흐름을 더 명확하고 안전하게 만들기 위해서입니다.

왜 이 문제가 필요한가:
CrewAI 예시도 `setup_environment()`와 `main()`으로 준비와 실행을 나누기 때문에 이 구분을 먼저 이해해야 합니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

이 예시는 CrewAI 프레임워크의 기본 구성 요소를 보여줍니다. PDF 코드에서 사용하는 핵심 객체는 `Agent`, `Task`, `Crew`, `Process`입니다. `Agent`는 역할을 가진 작업자이고, `Task`는 그 agent가 수행할 일입니다. `Crew`는 여러 agent와 task를 묶어서 실행 단위로 만든 것이고, `Process.sequential`은 task를 순서대로 실행하겠다는 뜻입니다.

LLM 연결은 `ChatGoogleGenerativeAI(model="gemini-2.0-flash")`로 표현됩니다. 이 객체는 agent들이 실제 언어 모델을 사용할 수 있게 하는 모델 설정입니다. 다만 PDF 코드에서는 agent 생성 시 각 agent에 `llm`을 직접 넣기보다 crew 생성 시 `llm=llm`을 전달합니다. 따라서 이 예시의 중심은 개별 agent 호출이 아니라 crew 전체가 같은 모델 설정 아래에서 순차 실행되는 구조입니다.

또 하나 중요한 배경은 task 간 context입니다. `writing_task`는 `context=[research_task]`를 갖습니다. 이것은 writer가 아무 근거 없이 글을 쓰는 것이 아니라, 먼저 수행된 research task의 결과를 받아 글쓰기 task에 사용한다는 의미입니다. Chapter 7의 multi-agent collaboration 관점에서는 이 부분이 "sequential handoff"의 코드 표현입니다.

이 단계의 핵심 요약 3줄

- CrewAI에서는 `Agent`, `Task`, `Crew`, `Process`가 협업 단위를 만듭니다.
- `Process.sequential`은 task를 순서대로 실행하겠다는 설정입니다.
- `context=[research_task]`는 앞 task의 결과를 뒤 task가 쓰게 하는 연결입니다.

### 이해 확인 문제
문제:
CrewAI에서 `writer` agent가 `research_task` 결과를 보고 글을 쓰려면 어떤 연결이 필요할까요?

풀이:
1. `research_task`가 먼저 수행되어야 합니다.
2. `writing_task`가 그 결과를 입력 맥락으로 받아야 합니다.
3. PDF 코드에서는 `context=[research_task]`가 이 연결을 담당합니다.

정답:
`writing_task`에 `context=[research_task]`를 설정해야 합니다.

왜 이 문제가 필요한가:
이 연결을 이해해야 이 코드가 단순히 agent 두 개를 만든 것이 아니라 순차 협업을 만든 것임을 알 수 있습니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 119-121쪽의 CrewAI blog creation crew 전체입니다. 확인한 코드 블록은 imports, `setup_environment`, `main`, LLM 생성, 두 agent 생성, 두 task 생성, `Crew` 생성, `kickoff()` 실행, 예외 처리, `if __name__ == "__main__"` 실행부입니다.

먼저 import 블록은 필요한 도구를 가져옵니다. `os`는 환경 변수 확인에 쓰이고, `load_dotenv`는 `.env` 파일 값을 환경 변수로 올리는 데 쓰입니다. `Agent`, `Task`, `Crew`, `Process`는 CrewAI 협업 구조를 만들기 위한 클래스이고, `ChatGoogleGenerativeAI`는 Gemini 계열 모델을 LangChain 인터페이스로 쓰기 위한 모델 객체입니다.

`setup_environment()`는 실행 전 `GOOGLE_API_KEY`가 있는지 확인합니다. `load_dotenv()`로 `.env` 파일을 읽은 뒤, `os.getenv("GOOGLE_API_KEY")`가 비어 있으면 `ValueError`를 발생시킵니다. 확인된 동작은 "API key가 없으면 crew 실행 전에 멈춘다"입니다. 의도는 네트워크 호출 단계에서 애매하게 실패하지 않도록 초기에 원인을 분명히 하는 것으로 볼 수 있습니다.

`main()`은 전체 실행 흐름의 중심입니다. 먼저 `setup_environment()`를 호출해 준비를 끝냅니다. 그다음 `ChatGoogleGenerativeAI(model="gemini-2.0-flash")`로 LLM 객체를 만듭니다. PDF 주석은 Gemini 2.0 계열 모델을 사용한다는 점과 preview 모델을 선택할 수도 있다는 점을 설명합니다.

다음으로 `researcher` agent를 만듭니다. 이 agent의 role은 `Senior Research Analyst`이고 goal은 최신 AI trend를 찾고 요약하는 것입니다. backstory는 이 agent가 핵심 trend를 찾고 정보를 종합하는 경험 많은 analyst라는 성격을 부여합니다. `verbose=True`는 실행 로그를 자세히 보이게 하며, `allow_delegation=False`는 이 agent가 다른 agent에게 다시 위임하지 않도록 제한합니다.

그다음 `writer` agent를 만듭니다. role은 `Technical Content Writer`이고 goal은 research findings를 바탕으로 명확하고 흥미로운 blog post를 쓰는 것입니다. writer도 `verbose=True`, `allow_delegation=False`를 갖습니다. 여기서 beginner가 헷갈리기 쉬운 점은 role, goal, backstory가 실제 Python 제어문이 아니라 agent에게 주는 행동 지침이라는 점입니다.

`research_task`는 researcher에게 맡기는 첫 번째 task입니다. description은 2024-2025년 emerging AI trends 3개를 조사하라고 하고, expected_output은 key points와 sources를 포함한 detailed summary입니다. `agent=researcher`로 이 task의 담당자를 정합니다.

`writing_task`는 writer에게 맡기는 두 번째 task입니다. description은 research findings를 바탕으로 500-word blog post를 쓰라고 합니다. expected_output은 AI trends에 대한 완성된 blog post입니다. 중요한 부분은 `context=[research_task]`입니다. 이 설정 때문에 writing task는 research task의 결과를 바탕으로 실행됩니다.

`blog_creation_crew = Crew(...)`는 agent 두 명과 task 두 개를 하나의 실행 단위로 묶습니다. `agents=[researcher, writer]`, `tasks=[research_task, writing_task]`, `process=Process.sequential`, `llm=llm`, `verbose=2`가 들어갑니다. 여기서 실행 순서는 task 배열과 sequential process가 함께 결정합니다. research가 먼저, writing이 나중입니다.

마지막 실행부에서는 안내 문구를 출력하고, `blog_creation_crew.kickoff()`로 crew를 실제 실행합니다. 성공하면 구분선과 함께 `Crew Final Output`을 출력하고 결과를 보여줍니다. 실패하면 `except Exception as e`에서 예외 메시지를 출력합니다. 마지막의 `if __name__ == "__main__": main()`은 이 파일을 직접 실행할 때만 `main()`을 호출하게 하는 Python 관례입니다.

한 문장 요약:
이 코드는 API key를 확인한 뒤 researcher가 AI trend를 조사하고 writer가 그 결과로 blog post를 쓰도록 CrewAI의 sequential crew를 구성하고 실행합니다.

### 이해 확인 문제
문제:
`writing_task`에서 `context=[research_task]`를 제거하면 이 코드의 협업 의미는 어떻게 약해질까요?

풀이:
1. research task는 여전히 존재할 수 있습니다.
2. 하지만 writing task가 research 결과를 명시적으로 입력 맥락으로 받지 않습니다.
3. 그러면 writer가 앞 단계 산출물을 소비하는 sequential handoff 구조가 흐려집니다.

정답:
writer가 researcher의 결과에 명시적으로 의존하지 않게 되어 순차 협업의 핵심이 약해집니다.

왜 이 문제가 필요한가:
이 코드의 핵심은 agent 두 개가 있다는 사실이 아니라 앞 task의 산출물이 뒤 task의 맥락이 된다는 점이기 때문입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 `Agent`, `Task`, `Crew`, `Process`, `llm`, `context` 같은 개념이 한꺼번에 나와서 복잡해 보입니다. 하지만 큰 그림은 단순합니다. "조사 담당자에게 먼저 자료를 만들게 하고, 글쓰기 담당자에게 그 자료를 바탕으로 글을 쓰게 한다"는 팀 작업을 코드로 만든 것입니다.

기초적으로는 함수가 실행 흐름을 나눕니다. `setup_environment()`는 API key가 있는지 확인하고, `main()`은 실제 crew를 구성하고 실행합니다. 기술적으로는 CrewAI가 agent와 task를 묶어 협업 단위를 만들고, `Process.sequential`이 실행 순서를 고정합니다. PDF 본문에서 말한 multi-agent collaboration의 핵심인 역할 분리와 sequential handoff가 여기서 코드로 드러납니다.

데이터 흐름을 따라가면 먼저 환경 변수에서 `GOOGLE_API_KEY`를 읽습니다. 그다음 `llm` 객체를 만들고, researcher와 writer agent를 정의합니다. research task는 researcher에게 배정되고, writing task는 writer에게 배정됩니다. writing task는 `context=[research_task]`를 통해 앞선 research 결과를 받습니다. 마지막으로 crew가 kickoff되면 research task가 먼저 실행되고, 그 산출물이 writing task의 맥락으로 들어가 최종 blog post가 만들어집니다.

API key가 없으면 `setup_environment()`에서 `ValueError`가 발생해 실행이 멈춥니다. crew 실행 중 예상하지 못한 문제가 생기면 `try/except`가 오류 메시지를 출력합니다. 이 구조 덕분에 학습자는 "agent를 여러 개 만드는 법"보다 "앞 agent의 산출물을 뒤 agent가 쓰게 만드는 법"을 배울 수 있습니다. 이 코드는 Chapter 7의 multi-agent collaboration을 CrewAI의 sequential workflow로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드에서 최종 blog post가 만들어지기까지의 순서를 간단히 쓰세요.

풀이:
1. 환경 변수와 API key를 확인합니다.
2. LLM, researcher, writer, research task, writing task를 만듭니다.
3. sequential crew가 research task를 먼저 실행하고 writing task가 그 결과를 사용합니다.

정답:
환경 확인 -> LLM 및 agent/task 구성 -> research task 실행 -> writing task 실행 -> 최종 결과 출력

왜 이 문제가 필요한가:
전체 흐름을 순서대로 말할 수 있어야 CrewAI 코드가 Chapter 7의 sequential collaboration을 어떻게 구현하는지 이해한 것입니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: 함수, side effect, 실행 시점의 차이를 알아야 합니다.
- 2단계에서 알아야 할 핵심: CrewAI의 `Agent`, `Task`, `Crew`, `Process.sequential`, `context`가 협업 구조를 만듭니다.
- 선택한 코드가 하는 핵심: researcher가 조사하고 writer가 그 조사 결과로 blog post를 쓰는 sequential crew를 실행합니다.
- 문제를 통해 확인해야 할 핵심: `context=[research_task]`가 앞 단계 산출물을 뒤 단계 입력으로 연결하는 핵심 장치입니다.
