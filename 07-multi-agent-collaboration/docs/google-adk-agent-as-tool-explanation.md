# Google ADK Agent as Tool Code Explanation

확인한 범위: the Agentic Design Patterns book Chapter 7, PDF 126-128쪽의 Google ADK `Agent as a Tool` 코드 예시입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "어떤 agent가 다른 agent의 능력을 도구처럼 사용한다"는 생각을 보여줍니다. 평소에 사람이 직접 그림을 그리지 않고 전문 디자이너에게 요청하듯, 상위 agent도 전문 agent를 호출해 특정 작업을 맡길 수 있습니다.

먼저 함수와 도구의 차이를 생각해볼 수 있습니다. 함수는 입력을 받아 결과를 돌려주는 작은 작업 단위입니다. 도구는 agent가 필요할 때 호출할 수 있는 기능입니다. 이 예시에서는 `generate_image(prompt)` 함수가 이미지 생성 기능을 흉내 내는 core capability이고, 그 기능을 image generation specialist agent가 사용합니다.

또 하나 중요한 개념은 wrapping입니다. wrapping은 어떤 대상을 다른 인터페이스로 감싸서 사용할 수 있게 만드는 것입니다. `AgentTool`은 agent를 tool처럼 감싸 parent agent가 호출할 수 있게 합니다. 초보자가 헷갈리기 쉬운 점은 parent agent가 image generation 함수를 직접 호출하는 것이 아니라, AgentTool로 감싼 `image_generator_agent`를 tool처럼 사용한다는 점입니다.

이 단계의 핵심 요약 3줄

- 함수는 입력을 받아 결과를 돌려주는 작업 단위입니다.
- tool은 agent가 필요할 때 호출할 수 있는 기능입니다.
- `AgentTool`은 agent를 다른 agent가 호출 가능한 tool처럼 감싸는 구조입니다.

### 이해 확인 문제
문제:
어떤 기능을 다른 객체가 쉽게 사용할 수 있도록 "감싸서" 제공하는 방식을 무엇이라고 볼 수 있나요?

풀이:
1. 내부 대상은 그대로 둘 수 있습니다.
2. 외부에서 쓰기 쉬운 형태로 포장합니다.
3. 이런 구조를 wrapping이라고 부를 수 있습니다.

정답:
Wrapping 또는 wrapper 구조입니다.

왜 이 문제가 필요한가:
Agent as a Tool 예시는 `AgentTool`이 agent를 tool 형태로 감싸는 구조이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

Google ADK에서 `LlmAgent`는 instruction과 tools를 가진 LLM 기반 agent를 만들 수 있습니다. 이 예시에는 두 수준의 agent가 있습니다. 하위 agent인 `image_generator_agent`는 실제 이미지 생성 기능을 수행하는 specialist이고, 상위 agent인 `artist_agent`는 창의적인 prompt를 만든 뒤 specialist agent를 tool처럼 호출합니다.

`generate_image(prompt: str) -> dict`는 실제 이미지 API 호출 대신 mock image bytes를 반환하는 function tool입니다. PDF 설명은 이 함수가 image creation을 simulate한다고 말합니다. 반환값에는 status, image bytes, mime type이 들어갑니다. 따라서 확인된 코드는 실제 이미지 파일을 만드는 production code가 아니라 agent-as-tool 구조를 설명하는 예시입니다.

`agent_tool.AgentTool`은 agent를 tool로 포장합니다. parent agent 입장에서는 이 tool description을 보고 언제 어떻게 호출할지 판단할 수 있습니다. 이 구조는 Chapter 7의 "Supervisor as a Tool" 또는 layered agent system과 연결해서 이해할 수 있습니다. 상위 agent가 하위 specialist agent의 능력을 직접 소유하지 않고, tool 호출처럼 활용합니다.

이 단계의 핵심 요약 3줄

- `generate_image`는 mock image data를 반환하는 function tool입니다.
- `image_generator_agent`는 그 function tool을 사용하는 specialist agent입니다.
- `AgentTool`은 specialist agent를 parent agent가 호출 가능한 tool로 감쌉니다.

### 이해 확인 문제
문제:
이 예시에서 parent agent가 직접 `generate_image`를 tools로 받는 대신 `image_tool`을 받는 이유는 무엇을 보여주기 위해서인가요?

풀이:
1. `generate_image`는 하위 specialist agent의 tool입니다.
2. parent는 specialist agent 자체를 tool처럼 호출합니다.
3. 이를 통해 agent-as-tool 구조를 보여줍니다.

정답:
한 agent가 다른 agent의 능력을 tool처럼 사용하는 구조를 보여주기 위해서입니다.

왜 이 문제가 필요한가:
이 예시의 핵심은 function tool 사용 자체보다 agent를 tool로 감싸는 구조입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 the Agentic Design Patterns book Chapter 7, PDF 126-128쪽의 Agent as a Tool 예시입니다. 확인한 코드 블록은 imports, `generate_image`, `image_generator_agent`, `image_tool = agent_tool.AgentTool(...)`, `artist_agent`입니다.

먼저 import 블록은 `LlmAgent`, `agent_tool`, `types`를 가져옵니다. PDF에 보이는 코드에서 `types`는 import되지만 이어지는 코드 조각에서 직접 사용하는 부분은 확인되지 않습니다. 따라서 확인된 범위 기준으로 핵심은 `LlmAgent`와 `agent_tool.AgentTool`입니다.

`generate_image(prompt: str) -> dict`는 textual prompt를 입력받아 이미지 생성 결과 형태의 dictionary를 반환합니다. 함수 안에서는 `print`로 어떤 prompt에 대해 이미지를 생성하는지 출력합니다. 실제 구현이라면 image generation API를 호출하겠지만, 이 예시는 mock data를 반환합니다. 반환 dictionary에는 `"status": "success"`, `"image_bytes"`, `"mime_type": "image/png"`가 들어갑니다.

`image_generator_agent = LlmAgent(...)`는 이미지 생성 specialist agent입니다. 이름은 `"ImageGen"`, 모델은 `"gemini-2.0-flash"`, description은 detailed text prompt 기반 이미지를 생성한다고 설명합니다. instruction은 사용자의 전체 요청을 `generate_image` tool의 prompt argument로 사용하고, tool이 image bytes를 반환한 뒤 반드시 image를 output하라고 지시합니다. tools 목록에는 `generate_image` 함수가 들어갑니다.

`image_tool = agent_tool.AgentTool(...)`은 방금 만든 `image_generator_agent`를 tool로 감쌉니다. description은 parent agent가 보는 설명입니다. 이 설명은 원하는 이미지를 나타내는 descriptive prompt를 input으로 넣으라고 안내합니다. 즉 `image_tool`은 parent가 specialist agent를 직접 호출할 수 있게 만든 bridge입니다.

`artist_agent = LlmAgent(...)`는 상위 agent입니다. 이름은 `"Artist"`, 모델은 `"gemini-2.0-flash"`입니다. instruction은 먼저 creative하고 descriptive한 image prompt를 invent한 다음, 그 prompt로 `ImageGen` tool을 사용해 이미지를 생성하라고 지시합니다. tools 목록에는 function이 아니라 `image_tool`이 들어갑니다. 따라서 artist는 이미지 생성 함수를 직접 쓰는 것이 아니라, ImageGen agent를 tool처럼 호출합니다.

한 문장 요약:
이 코드는 mock image function을 가진 ImageGen agent를 AgentTool로 감싸 Artist agent가 전문 image generation agent를 tool처럼 호출하게 만듭니다.

### 이해 확인 문제
문제:
`artist_agent`의 tools 목록에 들어가는 것은 `generate_image` 함수인가요, 아니면 `image_tool`인가요?

풀이:
1. `generate_image`는 `image_generator_agent`의 tools에 들어갑니다.
2. `image_generator_agent`는 `AgentTool`로 감싸져 `image_tool`이 됩니다.
3. `artist_agent`는 이 `image_tool`을 tools로 받습니다.

정답:
`image_tool`입니다.

왜 이 문제가 필요한가:
이 구조의 핵심은 parent agent가 function을 직접 호출하지 않고 agent-wrapped tool을 호출한다는 점입니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 함수 tool, LlmAgent, AgentTool, parent agent가 겹쳐 보여서 어렵습니다. 하지만 전체 흐름은 "상위 artist가 prompt를 만들고, 이미지 전문 agent에게 그 prompt로 이미지 생성을 맡긴다"입니다.

기초적으로는 함수와 wrapper 개념이 필요합니다. `generate_image`는 prompt를 받아 mock image bytes를 돌려주는 함수입니다. Google ADK 배경에서는 `image_generator_agent`가 이 함수를 tool로 사용합니다. 그리고 `AgentTool`이 이 specialist agent를 다시 tool처럼 감싸 parent agent가 호출할 수 있게 합니다.

데이터 흐름을 따라가면 먼저 사용자 요청이 `artist_agent`로 들어간다고 볼 수 있습니다. artist는 instruction에 따라 creative image prompt를 만듭니다. 그다음 tools 목록에 있는 `image_tool`을 사용합니다. `image_tool`은 내부적으로 `image_generator_agent`를 호출합니다. image generator는 사용자의 요청 전체를 `generate_image`의 `prompt` argument로 사용하라는 instruction을 가지고 있고, `generate_image`는 mock image bytes와 mime type을 dictionary로 반환합니다. 마지막으로 image generator는 image를 output해야 한다는 지시를 받습니다.

만약 `image_generator_agent`를 `AgentTool`로 감싸지 않으면 artist agent가 그 agent를 tool처럼 호출하는 구조가 성립하지 않습니다. 만약 `generate_image`가 image_generator_agent의 tools에 없으면 specialist agent가 실제 image creation capability를 사용할 수 없습니다. 따라서 이 코드는 Chapter 7의 layered collaboration과 supervisor-as-a-tool 감각을 보여주는 예시로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드의 호출 흐름을 짧게 쓰세요.

풀이:
1. Artist가 creative prompt를 만듭니다.
2. Artist가 `image_tool`을 호출합니다.
3. `image_tool`이 ImageGen agent를 실행하고, ImageGen이 `generate_image`를 사용합니다.

정답:
Artist -> image_tool -> ImageGen agent -> generate_image

왜 이 문제가 필요한가:
agent-as-tool 구조에서는 누가 누구를 직접 호출하는지 흐름을 구분해야 합니다.

## 핵심만 다시 말하면

- 1단계에서 알아야 할 핵심: 함수, tool, wrapper의 차이를 알아야 합니다.
- 2단계에서 알아야 할 핵심: `AgentTool`은 specialist agent를 parent agent가 호출 가능한 tool로 감쌉니다.
- 선택한 코드가 하는 핵심: Artist agent가 ImageGen agent를 tool처럼 호출해 mock image generation 흐름을 만듭니다.
- 문제를 통해 확인해야 할 핵심: parent agent의 tool은 `generate_image`가 아니라 ImageGen을 감싼 `image_tool`입니다.
