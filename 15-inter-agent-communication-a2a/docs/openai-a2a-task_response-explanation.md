# OpenAI A2A Task Request Response 코드 설명

확인한 범위: `15-inter-agent-communication-a2a/openai-a2a-task_response.ts`의 `buildTaskRequest`, `createInMemoryTaskClient`, `runOpenAiA2aTaskRequestResponse`입니다. 이 코드는 `A2A task request/response`를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI SDK의 `Runner.run()`은 로컬 agent 실행 결과로 `finalOutput`을 돌려줍니다. A2A task response는 원격 agent가 처리한 protocol 결과이며, task id, state history, artifact를 포함합니다. 이 둘은 연결될 수 있지만 같은 객체가 아닙니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 로컬 모델 실행입니다.
- A2A task는 원격 agent에게 위임한 작업 단위입니다.
- remote artifact를 local final output으로 포장하는 단계가 따로 있습니다.

### 이해 확인 문제
문제:
A2A task가 `completed`이면 `Runner.run()`을 생략해도 항상 사용자 친화적 문장이 만들어지는가?

풀이:
completed task는 artifact를 제공하지만, 사용자에게 어떤 문장으로 보여줄지는 local workflow가 정합니다.

정답:
항상 그렇지 않습니다.

왜 이 문제가 필요한가:
protocol 결과와 사용자 응답 생성을 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`A2aTaskRequest`는 JSON-RPC 2.0 스타일로 `method: "sendTask"`와 `params`를 갖습니다. `params.message.parts`에는 사용자의 text part가 들어가고, `acceptedOutputModes`는 client가 받을 수 있는 출력 형식을 나타냅니다. `A2aTaskClient` seam은 실제 HTTP 호출을 fake client로 대체할 수 있게 합니다.

이 단계의 핵심 요약 3줄

- task request는 id, session, message part, output mode를 명시합니다.
- remote agent는 state history와 artifact를 돌려줍니다.
- `A2aTaskClient` seam 덕분에 테스트가 네트워크 없이 동작합니다.

### 이해 확인 문제
문제:
`createInMemoryTaskClient()`가 실제 A2A 서버를 띄우는가?

풀이:
아닙니다. 요청을 배열에 기록하고 completed response를 돌려주는 fake client입니다.

정답:
띄우지 않습니다.

왜 이 문제가 필요한가:
학습 테스트가 protocol shape를 검증하는지, 외부 통합을 검증하는지 구분하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`buildTaskRequest()`는 사용자의 availability 질문을 A2A task request로 만듭니다. `runOpenAiA2aTaskRequestResponse()`는 client로 task를 보내고, completed가 아니면 오류를 냅니다. completed response의 artifact와 state history는 `A2aTaskResponseAgent` prompt에 들어가며, agent의 `finalOutput`이 최종 사용자 메시지가 됩니다.

한 문장 요약:
이 파일은 원격 agent task 결과를 로컬 OpenAI agent가 사용자 응답으로 정리하는 request/response 흐름입니다.

### 이해 확인 문제
문제:
테스트가 `stateHistory`를 `["submitted", "working", "completed"]`로 확인하는 이유는 무엇인가?

풀이:
A2A task가 단순 문자열이 아니라 상태 전이를 가진 작업 단위임을 고정하기 위해서입니다.

정답:
task lifecycle을 검증하기 위해서입니다.

왜 이 문제가 필요한가:
agent 간 delegation에서는 최종 답뿐 아니라 처리 과정의 상태도 중요한 계약입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

A2A request/response 예제의 핵심은 remote task와 local summary를 분리하는 것입니다. TypeScript workflow가 task request를 만들고, remote client seam이 task response를 돌려주며, OpenAI SDK agent는 그 결과를 읽기 쉬운 final message로 바꿉니다. 이 구조 덕분에 task state, artifact, final output을 각각 테스트할 수 있습니다.

### 이해 확인 문제
문제:
remote artifact를 그대로 사용자에게 보여주지 않고 `A2aTaskResponseAgent`를 거치는 이유는 무엇인가?

풀이:
artifact는 protocol output이고, final user message는 상황에 맞게 요약하거나 설명해야 할 수 있습니다.

정답:
protocol 결과를 사용자용 응답으로 변환하기 위해서입니다.

왜 이 문제가 필요한가:
A2A 결과 처리와 사용자 응답 설계를 분리하는 감각을 배우기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: A2A task response와 SDK final output은 다릅니다.
- 2단계에서 알아야 할 핵심: JSON-RPC 스타일 request shape와 client seam이 핵심입니다.
- 원문이 말하는 핵심: A2A는 task delegation과 artifact 반환을 표준화합니다.
- 문제를 통해 확인해야 할 핵심: state history, artifacts, final message를 따로 검증해야 합니다.
