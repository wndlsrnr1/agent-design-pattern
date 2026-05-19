# OpenAI CoT Query Reasoning 코드 설명

확인한 범위: `17-reasoning-techniques/openai-cot-query-reasoning.ts`의 `buildCotReasoningPrompt`, `runOpenAiCotQueryReasoning`, `CotQueryReasoningResult`입니다. 이 코드는 Chain-of-Thought를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 지시문과 모델명을 가진 실행 단위이고, `Runner.run()`은 그 agent에 입력 문자열을 전달해 `finalOutput`을 받습니다. 이 예제에서 중요한 기초는 CoT를 hidden reasoning 출력으로 다루지 않는다는 점입니다. 대신 학습자가 확인할 수 있는 공개용 `Reasoning brief`와 `Final answer` 구조를 prompt 계약으로 만듭니다.

이 단계의 핵심 요약 3줄

- `Agent`는 역할 정의이고 `Runner.run()`은 실행 지점입니다.
- hidden reasoning이 아니라 공개 가능한 reasoning brief를 요청합니다.
- local context는 prompt에 넣어야 모델이 볼 수 있습니다.

### 이해 확인 문제
문제:
`contextSnippets` 배열을 함수 옵션에 넣기만 하면 모델이 자동으로 읽을 수 있나요?

풀이:
모델은 TypeScript local 변수를 직접 볼 수 없습니다. `buildCotReasoningPrompt()`가 snippets를 문자열로 만들어 입력에 넣습니다.

정답:
아니요. prompt에 명시해야 합니다.

왜 이 문제가 필요한가:
SDK 실행 입력과 애플리케이션 local state를 구분해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 17의 CoT는 복잡한 문제를 query analysis, retrieval plan, synthesis로 나누는 reasoning technique입니다. 이 파일은 그 단계를 `buildCotReasoningPrompt()` 안에 고정합니다. `runOpenAiCotQueryReasoning()`은 Codex OAuth runtime 설정, runner 주입, agent 생성, 빈 출력 검증을 담당합니다.

이 단계의 핵심 요약 3줄

- CoT 구조는 prompt builder에 드러납니다.
- `AgentRunner` seam 덕분에 네트워크 없이 테스트할 수 있습니다.
- 빈 `finalOutput`은 학습용 답변으로 인정하지 않습니다.

### 이해 확인 문제
문제:
fake runner 테스트가 실제 모델 답변 품질 대신 확인하는 것은 무엇인가요?

풀이:
runner가 받은 입력에 Query analysis, Retrieval plan, Final answer 요구가 들어갔는지 확인합니다.

정답:
workflow 입력 계약입니다.

왜 이 문제가 필요한가:
모델 품질과 코드 계약을 분리해 검증하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildCotReasoningPrompt(query, contextSnippets)`는 사용자 질문과 근거 조각을 하나의 구조화된 입력으로 바꿉니다. `runOpenAiCotQueryReasoning()`은 `ChainOfThoughtReasoningAgent`를 만들고 `runner.run()`으로 실행합니다. 출력은 `reasoningBrief`와 `finalAnswer`에 담기며, 테스트에서는 같은 문자열을 사용해 구조와 non-empty 계약을 확인합니다.

한 문장 요약:
이 파일은 CoT를 공개 가능한 reasoning brief와 final answer를 요구하는 OpenAI agent 실행으로 표현합니다.

### 이해 확인 문제
문제:
`runOpenAiCotQueryReasoning()`의 결과 타입에 `modelName`이 들어가는 이유는 무엇인가요?

풀이:
학습자가 어떤 실행 설정으로 결과가 만들어졌는지 확인할 수 있게 하기 위해서입니다.

정답:
실행 모델 설정을 결과에서 추적하기 위해서입니다.

왜 이 문제가 필요한가:
OpenAI SDK 예제에서는 설정, 입력, 출력의 연결을 읽을 수 있어야 합니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 코드는 CoT를 모델 내부 사고의 긴 노출로 만들지 않습니다. 대신 TypeScript가 공개 가능한 답변 구조를 prompt로 만들고, Agents SDK가 그 구조를 수행하게 합니다. 그래서 학습자는 Agent, Runner, prompt builder, fake runner seam을 한 파일에서 함께 볼 수 있습니다.

### 이해 확인 문제
문제:
CoT 예제가 `AgentRunner` interface를 따로 두는 이유는 무엇인가요?

풀이:
실제 `Runner`와 테스트 fake runner가 같은 `run()` 계약을 공유하게 하기 위해서입니다.

정답:
API-free 테스트를 가능하게 하기 위해서입니다.

왜 이 문제가 필요한가:
SDK workflow는 외부 API 없이도 구조를 검증할 수 있어야 합니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()`은 agent 실행 API입니다.
- 2단계에서 알아야 할 핵심: CoT 구조는 prompt 계약으로 고정됩니다.
- 원문이 말하는 핵심: 복잡한 질문은 분석, 검색 계획, 종합으로 나눌 수 있습니다.
- 문제를 통해 확인해야 할 핵심: local state는 명시적으로 모델 입력에 넣어야 합니다.
