# OpenAI A2A Agent Card Discovery 코드 설명

확인한 범위: `15-inter-agent-communication-a2a/openai-a2a-agent-card-discovery.ts`의 `discoverA2aAgentCard`, `filterAgentSkillsByTag`, `runOpenAiA2aAgentCardDiscovery`입니다. 이 코드는 `Agent Card discovery`를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Agent`는 로컬 애플리케이션에서 실행할 instructions, model, tools 같은 실행 설정입니다. 반면 A2A의 Agent Card는 원격 agent가 외부 client에게 공개하는 상호작용 계약입니다. `Runner.run()`은 로컬 `Agent`를 실행하지만, Agent Card를 읽는 행위 자체는 원격 agent의 내부 실행을 뜻하지 않습니다.

이 단계의 핵심 요약 3줄

- SDK `Agent`는 로컬 실행 설정입니다.
- A2A Agent Card는 원격 agent의 공개 metadata입니다.
- discovery와 model execution은 같은 일이 아닙니다.

### 이해 확인 문제
문제:
Agent Card를 받으면 원격 agent의 내부 prompt와 tool 구현까지 알 수 있는가?

풀이:
A2A 원격 agent는 opaque system입니다. card는 이름, URL, capability, skill, 인증 방식만 공개합니다.

정답:
알 수 없습니다.

왜 이 문제가 필요한가:
원격 agent의 공개 계약과 내부 구현을 분리해야 A2A를 안전하게 이해할 수 있습니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 `AgentCardSource`라는 seam을 둡니다. 실제 HTTP discovery 대신 `createStaticAgentCardSource()`가 Calendar Agent card를 돌려주므로 테스트가 네트워크 없이 동작합니다. `authentication.schemes`에는 `apiKey` 같은 방식만 있고 credential 원문은 없습니다. `filterAgentSkillsByTag()`는 전체 skill 중 현재 client가 사용할 skill만 좁힙니다.

이 단계의 핵심 요약 3줄

- `AgentCardSource`는 discovery 경계를 테스트 가능하게 만듭니다.
- card에는 credential 원문을 넣지 않습니다.
- skill filtering은 서버 능력과 현재 사용 능력을 분리합니다.

### 이해 확인 문제
문제:
`filterAgentSkillsByTag(card, "calendar")`가 전체 remote agent를 실행하는가?

풀이:
아닙니다. 이미 발견한 card metadata 중 tag가 맞는 skill 항목만 고릅니다.

정답:
실행하지 않고 metadata만 필터링합니다.

왜 이 문제가 필요한가:
discovery 단계와 delegation 단계를 섞지 않기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildCalendarAgentCard()`는 Chapter 15의 Calendar Agent 예시를 TypeScript 구조로 표현합니다. `discoverA2aAgentCard()`는 source에서 card를 받고 credential처럼 보이는 raw secret이 card에 섞이지 않았는지 확인합니다. `runOpenAiA2aAgentCardDiscovery()`는 선택적으로 `A2aAgentCardSummaryAgent`를 실행해 card를 사용자용 설명으로 바꿉니다.

한 문장 요약:
이 파일은 A2A 협업 전에 원격 agent가 무엇을 할 수 있는지 안전하게 발견하는 단계를 보여줍니다.

### 이해 확인 문제
문제:
`runOpenAiA2aAgentCardDiscovery()`에서 `runner`가 없으면 어떤 부분까지 실행되는가?

풀이:
runtime config, card discovery, skill filtering까지 실행되고 summary agent 호출은 생략됩니다.

정답:
card discovery와 skill filtering까지만 실행됩니다.

왜 이 문제가 필요한가:
모델 호출 없이도 protocol metadata 계약을 테스트할 수 있음을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

A2A에서 discovery는 협업의 첫 관문입니다. 원격 agent를 바로 믿고 task를 보내기 전에, client는 Agent Card로 URL, version, capability, input/output mode, authentication scheme, skill을 확인합니다. OpenAI SDK 예제에서는 이 정보를 로컬 `Agent`에게 설명시킬 수 있지만, 설명 agent는 card에 공개된 정보만 사용해야 합니다. 그래서 코드가 card source, skill filtering, optional runner summary를 분리합니다.

### 이해 확인 문제
문제:
Agent Card summary agent가 remote agent 내부 구현을 추측하면 왜 문제인가?

풀이:
Agent Card는 공개 계약만 제공하므로 내부 구현 추측은 근거 없는 정보가 됩니다.

정답:
공개 metadata의 범위를 넘어 hallucination을 만들 수 있기 때문입니다.

왜 이 문제가 필요한가:
A2A client는 공개 계약만 근거로 협업해야 한다는 경계를 배우기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: SDK `Agent`와 A2A Agent Card는 다른 층의 agent 설명입니다.
- 2단계에서 알아야 할 핵심: `AgentCardSource`와 skill filter가 discovery를 테스트 가능하게 만듭니다.
- 원문이 말하는 핵심: A2A는 Agent Card로 agent 간 상호운용을 시작합니다.
- 문제를 통해 확인해야 할 핵심: card는 내부 구현이나 credential 원문을 담지 않습니다.
