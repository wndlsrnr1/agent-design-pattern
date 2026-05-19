# OpenAI Procedural Memory 코드 설명

확인한 범위: `08-memory-management/openai-procedural-memory.ts`의 `InstructionMemoryStore`, `InMemoryInstructionMemoryStore`, `ProceduralMemoryTrace`, `ProceduralMemoryResult`, `RunProceduralMemoryOptions`, `runOpenAiProceduralMemory`입니다. 이 코드는 PDF 146-148쪽의 procedural memory와 reflection 기반 instruction update 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`의 instructions는 모델이 어떤 방식으로 답해야 하는지 정하는 실행 규칙입니다. `Runner.run()`은 agent와 input을 받아 한 번의 실행을 만들고, 결과로 `finalOutput`을 돌려줍니다. 이 `finalOutput`은 사용자에게 보여줄 답변일 수도 있고, 다음 실행을 위한 재료일 수도 있습니다.

따라서 여러 `Runner.run()` 호출을 명시적으로 이어 붙이면 workflow를 만들 수 있습니다. 예를 들어 첫 번째 agent가 답변을 만들고, 두 번째 agent가 그 답변과 feedback을 보고 새 instructions를 만들고, 세 번째 실행이 그 instructions로 다시 답하는 흐름을 구성할 수 있습니다.

이 단계의 핵심 요약 3줄

- instructions는 agent의 응답 절차와 태도를 정하는 실행 규칙입니다.
- `Runner.run()`의 `finalOutput`은 다음 실행이나 store update의 재료가 될 수 있습니다.
- procedural memory workflow는 여러 agent 실행을 명시적으로 연결해 만듭니다.

### 이해 확인 문제
문제:
reflection agent가 새 instructions를 `finalOutput`으로 반환했습니다. 이 값이 다음 실행에 자동으로 적용되나요?

풀이:
`finalOutput`은 반환값일 뿐입니다. workflow가 그 값을 저장하거나 다음 `Runner.run()` input에 넣어야 다음 실행에 반영됩니다.

정답:
자동으로 적용되지 않습니다.

왜 이 문제가 필요한가:
procedural memory가 모델 내부 자동 갱신이 아니라 runner chaining과 store update로 만들어진다는 점을 이해하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

원문은 memory를 semantic, episodic, procedural로 나눕니다. semantic memory가 사실 정보에 가깝다면 procedural memory는 agent가 앞으로 어떻게 행동해야 하는지에 대한 규칙입니다. 이 예제에서는 그 규칙을 instructions 문자열로 표현하고 `InstructionMemoryStore`에 저장합니다.

`runOpenAiProceduralMemory()`는 GLM-compatible runner를 준비하고, 현재 instructions로 initial response를 만듭니다. 그다음 `InstructionReflectionAgent`가 task, initial response, feedback을 보고 updated instructions만 반환하게 합니다. workflow는 이 값을 `store.put()`으로 저장하고, updated instructions를 포함한 input으로 다시 agent를 실행합니다.

이제 실행 중에는 `onLog` 이벤트가 각 단계마다 바로 발생하고, 최종 결과에는 `trace`도 포함됩니다. 둘 다 모델 내부 raw transport 로그가 아니라 workflow가 직접 남기는 관찰 기록입니다. `onLog`의 CLI 출력은 긴 prompt 원문을 그대로 찍지 않고, instructions, task, answer, state update처럼 파싱된 핵심 값만 보여줍니다. `trace.runs`와 `trace.memoryUpdate`는 같은 정보를 최종 결과에서 다시 볼 수 있게 보존합니다.

이 단계의 핵심 요약 3줄

- procedural memory는 agent의 행동 규칙을 저장합니다.
- reflection agent의 final output은 새 instructions 후보입니다.
- 새 instructions는 store에 저장되고 다음 agent 실행에 들어가야 의미가 있습니다.

### 이해 확인 문제
문제:
reflection 결과를 만들었지만 `store.put()`을 하지 않으면 procedural memory가 갱신되었다고 볼 수 있나요?

풀이:
새 instructions가 다음 실행에서 읽힐 저장소에 남지 않았습니다. 따라서 workflow의 장기 규칙으로 보존되지 않습니다.

정답:
갱신되었다고 보기 어렵습니다.

왜 이 문제가 필요한가:
procedural memory update는 생성뿐 아니라 저장과 다음 실행 연결까지 포함한다는 점을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`InstructionMemoryStore`는 `get(key)`와 `put(key, instructions)`만 가진 작은 저장소 계약입니다. `InMemoryInstructionMemoryStore`는 학습용 구현체이며, 실제 서비스에서는 이 인터페이스 뒤를 DB나 다른 장기 저장소로 바꿀 수 있습니다.

`RunProceduralMemoryOptions`는 task, feedback, instructionKey, store, runtimeConfig, runner, onLog를 바꿔 끼울 수 있게 합니다. 그래서 테스트는 fake runner와 in-memory store로 네트워크 없이 instruction update 흐름을 검증하고, onLog로 각 단계의 즉시 로그 순서도 확인합니다.

`runOpenAiProceduralMemory(options): Promise<ProceduralMemoryResult>`는 현재 instructions 읽기, `InstructionUsingAgent` initial run, `InstructionReflectionAgent` reflection run, updated instructions 저장, updated instructions 기반 final run 순서로 움직입니다. 결과 객체에는 initialInstructions, initialResponse, updatedInstructions, finalResponse가 모두 들어 있어 규칙 변화와 응답 변화를 함께 볼 수 있습니다.

`ProceduralMemoryLogEvent`는 실행 중 바로 나가는 로그 이벤트입니다. `llm_input`, `llm_output`, `memory_update` phase를 가지며 CLI 직접 실행에서는 `formatProceduralMemoryLogEvent()`를 거쳐 즉시 `console.log`로 출력됩니다. 그래서 화면에는 `[initial_answer request]`, `[reflection_update response]`, `[store_put state update]`처럼 단계별 제목과 파싱된 값만 보입니다. `ProceduralMemoryTrace`는 같은 흐름을 최종 결과에 남깁니다. `runs`에는 `initial_answer`, `reflection_update`, `final_answer` 단계의 agent 이름, model 이름, LLM input, raw output, text output이 들어갑니다. `memoryUpdate`에는 기존 instructions, reflection으로 만들어진 updated instructions, store에서 다시 읽은 stored instructions가 들어갑니다.

한 문장 요약:
이 파일은 reflection 결과로 agent instructions를 갱신하고, 갱신된 instructions를 다음 `Runner.run()` 입력에 넣어 행동 변화를 보여주는 procedural memory 예제입니다. onLog는 그 과정에서 LLM으로 들어가는 요청을 파싱한 값, LLM에서 나온 답변, store에 저장된 상태 업데이트를 주고받는 순간마다 보여주고, trace는 같은 내용을 최종 결과에 남깁니다.

### 이해 확인 문제
문제:
이 workflow에서 `InstructionUsingAgent`가 두 번 실행되는 이유는 무엇인가요?

풀이:
첫 번째 실행은 기존 instructions의 결과를 만들고, 두 번째 실행은 갱신된 instructions가 다음 행동에 실제로 쓰이는지 보여줍니다.

정답:
instruction 갱신 전후의 실행 흐름을 보여주기 위해서입니다.

왜 이 문제가 필요한가:
procedural memory가 저장값 변경에서 끝나지 않고 다음 agent 실행에 영향을 줘야 한다는 점을 이해하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

procedural memory는 agent의 장기 기억 중에서도 "앞으로 어떻게 행동할 것인가"를 다룹니다. OpenAI Agents SDK 예제로 옮기면 이 기억은 고정된 코드 상수 하나가 아니라 `InstructionMemoryStore`에서 읽고 쓰는 instructions가 됩니다. 그리고 그 instructions는 `Runner.run()` input에 들어갈 때 다음 응답 방식을 바꿉니다.

이 파일의 구조는 그래서 순차적입니다. 먼저 현재 규칙으로 답변을 만들고, reflection agent가 feedback을 바탕으로 새 규칙을 만들고, workflow가 그 규칙을 store에 저장합니다. 마지막 run은 updated instructions를 사용합니다. 이 흐름 전체가 원문의 "reflection을 통해 procedural memory를 개선한다"는 개념을 OpenAI SDK 실행 연결로 풀어낸 부분입니다.

onLog와 trace는 이 순서를 눈으로 확인하기 위한 장치입니다. CLI 직접 실행은 각 `Runner.run()` 전후와 store update 직후에 즉시 로그를 찍고, 마지막 요약에서는 같은 trace JSON을 다시 출력하지 않아 중복 로그처럼 보이지 않게 합니다. `formatProceduralMemoryResult()`는 기본값으로 `### LLM trace`와 `### Procedural memory update`를 출력할 수 있지만, CLI에서는 `includeTrace: false`로 instruction 변화 요약만 남깁니다.

### 이해 확인 문제
문제:
procedural memory를 단순히 `finalResponse`만 저장하는 방식으로 구현하면 무엇이 빠지나요?

풀이:
`finalResponse`는 한 번의 답변 결과입니다. 다음 행동을 바꾸려면 instructions 같은 실행 규칙이 저장되고 다음 run에 다시 들어가야 합니다.

정답:
다음 실행을 바꿀 instruction update가 빠집니다.

왜 이 문제가 필요한가:
응답 저장과 절차적 규칙 저장을 구분해야 procedural memory를 정확히 설계할 수 있기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Runner.run()` 결과는 다음 실행이나 store update의 재료가 될 수 있습니다.
- 2단계에서 알아야 할 핵심: procedural memory는 instructions를 저장하고 reflection으로 갱신하는 흐름이며, onLog와 trace는 그 실행 경로를 관찰합니다.
- 원문이 말하는 핵심: reflection은 최근 상호작용과 feedback을 보고 절차적 메모리를 개선합니다.
- 문제를 통해 확인해야 할 핵심: 갱신된 instructions가 다음 agent 실행 입력에 들어가고 store에도 저장되어야 합니다.
