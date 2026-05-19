# OpenAI Agents SDK Agent As Tool 코드 설명

확인한 범위: `07-multi-agent-collaboration/openai-agent-as-tool.ts`의 `createMockImageTool`, `buildImageAgentToolSystem`, `runOpenAiAgentAsTool`, 171-253행입니다. 이 코드는 PDF 126-128쪽의 Google ADK Agent as Tool 예제를 OpenAI Agents SDK의 `agent.asTool()`로 옮긴 것입니다.

## 1단계. 코드 이해를 위한 가장 기초 개념

이 코드는 "전문가를 도구처럼 사용하기"를 보여줍니다. 어떤 사람이 직접 그림을 그리지 않고 이미지 전문가에게 요청하듯, 한 agent도 다른 agent를 tool처럼 호출할 수 있습니다.

먼저 함수 tool과 agent tool을 구분해야 합니다. 함수 tool은 `generate_mock_image`처럼 입력을 받아 정해진 작업을 수행하는 함수입니다. agent tool은 agent 전체를 tool 인터페이스로 감싼 것입니다.

초보자가 헷갈리기 쉬운 점은 artist agent가 `generate_mock_image`를 직접 호출하지 않는다는 점입니다. artist는 image specialist agent를 감싼 `generate_image_with_specialist` tool을 호출하고, specialist가 내부에서 mock image tool을 사용합니다.

이 단계의 핵심 요약 3줄

- tool은 agent가 필요할 때 호출할 수 있는 능력입니다.
- 함수 tool은 단일 함수이고, agent tool은 agent 전체를 감싼 도구입니다.
- 이 예제는 parent agent가 specialist agent를 tool처럼 사용하는 구조입니다.

### 이해 확인 문제
문제:
함수 하나를 tool로 쓰는 것과 agent를 tool로 감싸는 것의 차이는 무엇인가요?

풀이:
1. 함수 tool은 정해진 함수 하나를 실행합니다.
2. agent tool은 지시문과 도구를 가진 agent 전체를 실행합니다.
3. agent tool은 내부 reasoning과 tool 사용을 specialist에게 맡길 수 있습니다.

정답:
agent tool은 단순 함수가 아니라 specialist agent 전체를 호출 가능한 도구로 만든 것입니다.

왜 이 문제가 필요한가:
이 코드의 핵심이 `agent.asTool()`로 specialist agent를 감싸는 것이기 때문입니다.

## 2단계. 이 코드 범위를 이해하기 위한 프로젝트/기술 배경

OpenAI Agents SDK의 `Agent.asTool()`은 agent를 다른 agent가 호출할 수 있는 function tool 형태로 바꿉니다. handoff와 달리 agent-as-tool은 원래 agent가 대화 제어권을 유지합니다. 즉 ArtistAgent가 ImageGeneratorAgent를 호출해 결과를 받고, 다시 ArtistAgent가 최종 응답을 만듭니다.

이 예제에는 두 층의 tool이 있습니다. 아래층에는 `generate_mock_image` function tool이 있고, 이것은 mock image metadata를 만듭니다. 위층에는 `ImageGeneratorAgent`를 감싼 `generate_image_with_specialist` tool이 있고, ArtistAgent는 이 위층 tool만 봅니다.

GLM 실행도 고려되어 있습니다. `imageGeneratorAgent.asTool`에 `runConfig: createGlmRunConfig(config)`를 넣어 nested agent 실행도 같은 GLM provider 설정을 사용하게 합니다.

이 단계의 핵심 요약 3줄

- `Agent.asTool()`은 specialist agent를 호출 가능한 tool로 바꿉니다.
- agent-as-tool은 handoff와 달리 parent agent가 제어권을 유지합니다.
- nested agent도 GLM 설정을 쓰도록 `runConfig`를 넘깁니다.

### 이해 확인 문제
문제:
ArtistAgent의 tools 목록에 `generate_mock_image`가 아니라 `generate_image_with_specialist`가 들어가는 이유는 무엇인가요?

풀이:
1. `generate_mock_image`는 ImageGeneratorAgent 내부 tool입니다.
2. ArtistAgent는 specialist agent 자체를 tool처럼 써야 합니다.
3. 그래서 `agent.asTool()`로 만든 wrapper tool을 받습니다.

정답:
agent-as-tool 구조를 보여주기 위해 ImageGeneratorAgent를 감싼 tool을 ArtistAgent에게 제공합니다.

왜 이 문제가 필요한가:
이 예제의 핵심은 function tool 직접 호출이 아니라 specialist agent 위임입니다.

## 3단계. 선택한 코드 범위에 대한 쉬운 설명

선택한 코드 범위는 `openai-agent-as-tool.ts` 171-253행입니다. 171-187행의 `createMockImageTool`은 `generate_mock_image` function tool을 만듭니다. 입력은 `prompt`이고, 결과는 mock image bytes, mime type, prompt를 담은 객체입니다.

189-227행의 `buildImageAgentToolSystem`은 agent-as-tool 구조를 만듭니다. 192-201행에서 `ImageGeneratorAgent`를 만들고, 이 specialist agent에게 `generate_mock_image` tool을 줍니다. 203-208행에서는 `imageGeneratorAgent.asTool(...)`을 호출해 `generate_image_with_specialist`라는 tool로 감쌉니다.

210-220행의 `ArtistAgent`는 parent agent입니다. instructions는 먼저 이미지 prompt를 만들고, 그 다음 `generate_image_with_specialist`를 사용하라고 말합니다. tools에는 raw function이 아니라 203-208행에서 만든 `imageTool`이 들어갑니다.

229-253행의 `runOpenAiAgentAsTool`은 실행 함수입니다. 설정과 runner를 준비하고, system을 만든 뒤 ArtistAgent를 실행합니다. 최종 응답이 비어 있으면 오류를 내고, 성공하면 request, image tool 이름, final response, model 이름을 반환합니다.

한 문장 요약:
이 코드는 ImageGeneratorAgent를 `agent.asTool()`로 감싸 ArtistAgent가 이미지 전문 agent를 tool처럼 호출하게 합니다.

### 이해 확인 문제
문제:
`ArtistAgent`가 직접 보는 tool 이름은 무엇인가요?

풀이:
1. `ImageGeneratorAgent` 내부에는 `generate_mock_image`가 있습니다.
2. `ImageGeneratorAgent`는 `asTool`로 감싸집니다.
3. 그 wrapper tool 이름은 `generate_image_with_specialist`입니다.

정답:
`generate_image_with_specialist`입니다.

왜 이 문제가 필요한가:
parent agent가 직접 함수 tool을 보는지, specialist wrapper tool을 보는지 구분해야 합니다.

## 4단계. 전체 흐름으로 엮은 최종 설명

이 코드는 처음 보면 tool이 두 번 나와서 어렵습니다. 하나는 실제 mock image metadata를 만드는 함수 tool이고, 다른 하나는 image specialist agent 전체를 감싼 agent tool입니다.

기초적으로는 "상위 agent가 전문 agent에게 일을 맡긴다"는 구조입니다. OpenAI SDK 배경에서는 `Agent.asTool()`이 이 구조를 만들어 줍니다. handoff라면 specialist가 대화를 이어받지만, agent-as-tool에서는 ArtistAgent가 specialist 결과를 받아 최종 응답을 계속 만듭니다.

데이터 흐름은 사용자 요청에서 시작합니다. ArtistAgent는 이미지 prompt를 만들고 `generate_image_with_specialist` tool을 호출할 수 있습니다. 이 tool은 내부적으로 ImageGeneratorAgent를 실행합니다. ImageGeneratorAgent는 `generate_mock_image` function tool을 사용해 mock image metadata를 만들고, 그 결과가 다시 ArtistAgent 쪽으로 돌아옵니다.

따라서 이 코드는 "parent agent가 제어권을 유지한 채 specialist agent를 도구처럼 호출하는 layered agent system"으로 이해하면 됩니다.

### 이해 확인 문제
문제:
이 코드의 호출 흐름을 순서대로 쓰세요.

풀이:
1. ArtistAgent가 사용자 요청을 받습니다.
2. ArtistAgent가 `generate_image_with_specialist` tool을 호출합니다.
3. 그 tool이 ImageGeneratorAgent를 실행하고, ImageGeneratorAgent가 `generate_mock_image`를 사용합니다.

정답:
ArtistAgent -> generate_image_with_specialist -> ImageGeneratorAgent -> generate_mock_image

왜 이 문제가 필요한가:
agent-as-tool 구조에서는 parent, wrapper tool, specialist, function tool의 위치를 구분해야 합니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: tool은 agent가 호출할 수 있는 능력이고, agent도 tool처럼 감쌀 수 있습니다.
- 2단계에서 알아야 할 핵심: `Agent.asTool()`은 handoff와 달리 parent agent가 제어권을 유지하게 합니다.
- 선택한 코드가 하는 핵심: ImageGeneratorAgent를 tool로 감싸 ArtistAgent가 호출하게 합니다.
- 문제를 통해 확인해야 할 핵심: ArtistAgent가 직접 보는 것은 `generate_mock_image`가 아니라 `generate_image_with_specialist`입니다.
