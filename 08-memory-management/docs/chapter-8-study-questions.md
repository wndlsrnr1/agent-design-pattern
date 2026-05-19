# Chapter 8 OpenAI 리팩터링 코드 학습 문제

## 범위 확인

이 문제 세트는 `08-memory-management`의 OpenAI TypeScript 코드 4개와 각 설명 문서를 근거로 작성했다. 사용 범위는 session memory, state scratchpad, long-term memory, procedural memory 예제의 타입 계약, 상태 흐름, runner/test seam, 오류 처리, 설계 의도이다.

## 핵심 개념 요약

- `MemorySession`은 같은 session 객체를 여러 `Runner.run()` 호출에 전달해 short-term conversation history를 유지한다.
- state scratchpad는 모델에게 자동 노출되는 prompt가 아니라 tool context가 읽고 갱신하는 로컬 상태이다.
- long-term memory는 session 밖의 검색 가능한 기록이며, 검색 결과를 현재 agent input으로 다시 주입해야 한다.
- procedural memory는 답변 결과가 아니라 다음 행동 규칙인 instructions를 저장하고 갱신하며, onLog와 trace로 세 번의 LLM 실행과 store update를 관찰할 수 있다.
- 모든 예제는 GLM 호환 `OpenAIProvider`, `Runner`, fake runner/store seam을 통해 실제 API 없이 핵심 흐름을 검증한다.

## 문제 세트

문제 번호: 1  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: `runOpenAiSessionMemory()`에서 여러 turn 사이의 short-term memory를 유지하기 위해 같은 객체로 전달되는 것은 무엇인가?  
선택지:  
A. `MemorySession`  
B. `InMemoryLongTermMemoryStore`  
C. `InstructionMemoryStore`  
D. `LoginStateDelta`  
E. `OpenAIProvider`  
정답: A  
해설: session memory 예제는 같은 `MemorySession`을 각 `runner.run()` 호출의 `options.session`에 넘겨 conversation history를 유지한다.  
오답 해설: B는 long-term memory store이고, C는 procedural memory store이며, D는 state delta이고, E는 모델 provider 설정이다.  
출제 의도: session memory의 핵심 저장 단위를 확인한다.

문제 번호: 2  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: `buildRecentHistorySessionInputCallback(2)`가 하는 일을 한 문장으로 설명하라.  
정답: 기존 session history 중 최근 항목 일부와 새 turn 입력을 합쳐 다음 agent 실행 입력으로 만든다.  
해설: 테스트에서는 history의 뒤쪽 2개와 새 user message가 결합되는지를 확인한다.  
출제 의도: session callback이 memory를 자동 무제한 전달하는 것이 아니라 최근 history를 제어한다는 점을 확인한다.

문제 번호: 3  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: state scratchpad 예제에서 `context.state`에 대한 설명으로 가장 정확한 것은 무엇인가?  
선택지:  
A. 모델 prompt에 자동으로 포함되는 system message이다.  
B. tool handler가 읽고 갱신할 수 있는 TypeScript 로컬 객체이다.  
C. long-term memory search 결과만 저장하는 전용 객체이다.  
D. `MemorySession`이 내부적으로 만드는 assistant message이다.  
E. final output을 자동으로 직렬화하는 formatter이다.  
정답: B  
해설: `Runner.run(agent, input, { context })`로 넘긴 context는 tool 실행 중 접근되는 로컬 데이터이며 모델에게 자동 노출되지 않는다.  
오답 해설: A와 D는 모델/세션 메시지로 오해한 것이고, C는 long-term memory 개념이며, E는 출력 formatter 역할이 아니다.  
출제 의도: local state와 model-visible input의 차이를 확인한다.

문제 번호: 4  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 분석  
문항: state scratchpad 예제에서 `applyLoginStateDelta()`와 `state.last_greeting = greeting`이 분리되어 있는 이유를 설명하라.  
정답: `applyLoginStateDelta()`는 tool 실행 중 발생한 state delta를 기록하고, `state.last_greeting = greeting`은 agent final output을 이후 workflow에서 다시 쓸 state 값으로 명시적으로 저장한다.  
해설: 전자는 ADK의 `state_delta` 감각이고, 후자는 `output_key`처럼 final output을 저장하는 단계이다. 둘은 갱신 경로와 책임이 다르다.  
출제 의도: state delta와 final output 저장 책임을 구분한다.

문제 번호: 5  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: `createLogUserLoginTool()`에서 context가 없으면 발생하는 오류는 어떤 상황을 방지하기 위한 것인가?  
선택지:  
A. API key가 없을 때 잘못된 기본 모델을 쓰는 상황  
B. session history가 너무 길어지는 상황  
C. tool이 갱신해야 할 state scratchpad 없이 실행되는 상황  
D. long-term memory namespace가 섞이는 상황  
E. procedural instructions가 비어 있는 상황  
정답: C  
해설: 해당 tool은 `runContext.context.state`를 갱신해야 하므로 context가 없으면 state update 계약을 지킬 수 없다.  
오답 해설: A는 runtime config, B는 session callback, D는 long-term store, E는 procedural memory의 문제이다.  
출제 의도: tool context가 state update에 필요한 이유를 확인한다.

문제 번호: 6  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: long-term memory 예제에서 memory record를 user별로 분리하기 위해 쓰는 필드는 무엇인가?  
정답: `namespace`이다.  
해설: `MemoryRecord`와 store search는 `namespace` 배열을 사용해 user 또는 agent별 기억 범위를 분리한다.  
출제 의도: long-term memory store의 격리 단위를 확인한다.

문제 번호: 7  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: `InMemoryLongTermMemoryStore.search()`가 보여주는 핵심 설계 의도는 무엇인가?  
선택지:  
A. 모든 session message를 그대로 모델에게 전달한다.  
B. final response를 procedural instructions로 저장한다.  
C. tool call 없이 context.state를 수정한다.  
D. 같은 namespace 안에서 query와 맞는 memory를 찾아 현재 답변 단계에 주입할 수 있게 한다.  
E. MCP server의 tool list를 function tool로 변환한다.  
정답: D  
해설: long-term memory는 session 밖에 저장된 기록을 검색하고, 관련 memory를 현재 agent input에 넣어 답변에 반영한다.  
오답 해설: A는 short-term session, B는 procedural memory, C는 state scratchpad, E는 Chapter 10 MCP 개념이다.  
출제 의도: long-term memory의 검색과 재주입 흐름을 확인한다.

문제 번호: 8  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 평가  
문항: long-term memory에서 기억을 저장하는 것만으로 충분하지 않고 검색 결과를 현재 input에 넣어야 하는 이유를 설명하라.  
정답: 저장된 memory는 모델이 자동으로 볼 수 없다. 현재 질문에 필요한 memory를 검색하고 그 결과를 agent input이나 tool 결과로 넣어야 답변 생성에 실제로 반영된다.  
해설: 설명 문서는 memory 저장과 현재 context 주입을 분리해서 설명한다.  
출제 의도: 저장과 사용을 구분하는 설계 감각을 평가한다.

문제 번호: 9  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: procedural memory 예제에서 agent의 다음 행동 규칙을 저장하는 최소 계약은 무엇인가?  
선택지:  
A. `MemorySession`  
B. `LoginStateDelta`  
C. `LongTermMemoryStore`  
D. `FeedbackEvaluator`  
E. `InstructionMemoryStore`  
정답: E  
해설: procedural memory 예제는 `InstructionMemoryStore`의 `get`과 `put`으로 instructions를 저장하고 다시 읽는다.  
오답 해설: A는 session memory, B는 state delta, C는 long-term memory, D는 Chapter 9 feedback 평가 seam이다.  
출제 의도: procedural memory의 저장 계약을 확인한다.

문제 번호: 10  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: procedural memory 예제에서 `InstructionUsingAgent`가 두 번 실행되는 이유는 무엇인가?  
정답: 첫 번째 실행은 기존 instructions의 결과를 만들고, 두 번째 실행은 갱신된 instructions가 다음 행동에 반영되는지 보여주기 위해서이다.  
해설: workflow는 initial response, reflection update, final response 순서로 진행된다.  
출제 의도: instruction 갱신 전후의 실행 흐름을 이해했는지 확인한다.

문제 번호: 11  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: `runOpenAiProceduralMemory()`에서 `store.put(instructionKey, updatedInstructions)` 직후 `onLog`와 `trace.memoryUpdate.storedInstructions`로 저장 결과를 보여주는 이유는 무엇인가?  
선택지:  
A. API key 검증이 실패한다.  
B. 새 instructions가 실제 store에 procedural memory로 남았는지 관찰하고 검증하기 위해서이다.  
C. session item count가 0이 된다.  
D. state scratchpad의 login count가 증가하지 않는다.  
E. long-term memory namespace가 삭제된다.  
정답: B  
해설: reflection agent가 새 instructions를 생성해도 store에 저장되지 않으면 procedural memory로 유지되지 않는다. onLog는 저장 직후 즉시 보여주고, trace의 `memoryUpdate`는 previous, updated, stored instructions를 나란히 보여줘 생성과 저장을 구분하게 한다.  
오답 해설: A는 runtime config, C는 session memory, D는 state scratchpad, E는 long-term memory와 관련된다.  
출제 의도: procedural memory update가 생성, 저장, 관찰 가능한 검증을 모두 포함함을 확인한다.

문제 번호: 12  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: 네 예제에서 공통으로 API-free 테스트를 가능하게 하는 대표적인 seam 하나를 쓰라.  
정답: `AgentRunner`이다.  
해설: 각 예제는 실제 `Runner` 대신 같은 `run` 계약을 가진 fake runner를 주입할 수 있게 한다.  
출제 의도: 테스트 가능성을 위한 의존성 주입 지점을 확인한다.

문제 번호: 13  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 이해  
문항: `buildGlmRuntimeConfig()`에 대한 설명으로 맞는 것은 무엇인가?  
선택지:  
A. `MemorySession`의 history limit을 계산한다.  
B. tool zod schema를 만든다.  
C. MCP server lifecycle을 관리한다.  
D. `.env` 또는 테스트 env에서 API key, base URL, model name을 읽어 runtime config를 만든다.  
E. long-term memory 검색 점수를 정렬한다.  
정답: D  
해설: 이 함수는 `API_KEY`를 필수로 확인하고 `BASE_URL`, `MODEL`이 없으면 GLM 기본값을 사용한다.  
오답 해설: 나머지는 각각 session, tool, MCP, memory store의 책임이다.  
출제 의도: 반복되는 runtime config 흐름을 확인한다.

문제 번호: 14  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 적용  
문항: "사용자가 짧고 직접적인 TypeScript 예제를 선호한다"는 정보를 다음 대화 밖에서도 재사용하려면 네 예제 중 어떤 패턴을 선택해야 하며, 이유는 무엇인가?  
정답: long-term memory 패턴을 선택한다. 이 정보는 현재 session 안의 임시 상태가 아니라 session 밖에 저장하고 이후 질문에서 검색해 다시 주입할 사용자 선호 기억이기 때문이다.  
해설: session memory는 현재 대화 history이고, state scratchpad는 작업 진행 상태이며, procedural memory는 행동 규칙이다. 사용자 선호 기록은 long-term memory store에 적합하다.  
출제 의도: memory 유형을 상황에 맞게 적용하는 능력을 확인한다.

문제 번호: 15  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: state scratchpad와 long-term memory의 가장 중요한 차이는 무엇인가?  
선택지:  
A. state scratchpad는 tool context의 현재 작업 상태이고, long-term memory는 session 밖의 검색 가능한 기록이다.  
B. state scratchpad는 항상 모델 가중치를 바꾸고, long-term memory는 prompt를 지운다.  
C. state scratchpad는 MCP tool list이고, long-term memory는 server command이다.  
D. state scratchpad는 only-read store이고, long-term memory는 write-only store이다.  
E. state scratchpad는 테스트 불가능하고, long-term memory만 fake runner를 쓸 수 있다.  
정답: A  
해설: state는 현재 workflow의 로컬 작업 데이터이고, long-term memory는 session 밖에 남아 검색되는 기억이다.  
오답 해설: B-E는 제공된 코드/문서의 계약과 맞지 않는다.  
출제 의도: memory category 간 책임 경계를 비교한다.

문제 번호: 16  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: `toTextOutput()`이 필요한 이유를 설명하라.  
정답: agent의 `finalOutput`이 문자열이 아닐 수도 있으므로 state, store, CLI 출력에 넣을 수 있게 문자열로 변환하기 위해서이다.  
해설: 네 예제는 `finalOutput`을 결과 객체나 저장소에 넣기 전에 `toTextOutput()`으로 처리한다.  
출제 의도: SDK 출력과 학습용 결과 저장 사이의 변환 단계를 이해한다.

문제 번호: 17  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 적용  
문항: 현재 대화의 최근 turn만 제한해서 다음 agent 입력으로 보내고 싶을 때 가장 직접적으로 관련된 함수는 무엇인가?  
선택지:  
A. `createRecallMemoryTool()`  
B. `applyLoginStateDelta()`  
C. `buildRecentHistorySessionInputCallback()`  
D. `runOpenAiProceduralMemory()`  
E. `formatStateScratchpadResult()`  
정답: C  
해설: 이 callback은 history limit에 따라 최근 session item과 새 입력을 결합한다.  
오답 해설: A는 long-term recall tool, B는 state delta, D는 procedural workflow, E는 formatter이다.  
출제 의도: 요구 상황에 맞는 session memory API를 고르게 한다.

문제 번호: 18  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 평가  
문항: procedural memory를 단순히 `finalResponse`만 저장하는 방식으로 구현하면 무엇이 빠지는지 설명하라.  
정답: `finalResponse`는 한 번의 답변 결과일 뿐이다. 다음 행동을 바꾸려면 instructions 같은 실행 규칙이 저장되고 다음 run에 다시 들어가야 한다.  
해설: procedural memory의 핵심은 답변 보관이 아니라 미래 행동 규칙의 갱신이다.  
출제 의도: 결과 저장과 행동 규칙 저장을 구분하게 한다.

문제 번호: 19  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: `applyLoginStateDelta()`가 반환하는 값의 성격으로 맞는 것은 무엇인가?  
선택지:  
A. 전체 session history  
B. long-term memory 검색 결과  
C. procedural instruction revision  
D. MCP server tool 목록  
E. 이번 login tool 실행으로 바뀐 state 값 묶음  
정답: E  
해설: `LoginStateDelta`는 login tool 실행으로 갱신된 count, status, timestamp, validation flag를 담는다.  
오답 해설: A-D는 각각 다른 예제 또는 다른 장의 개념이다.  
출제 의도: 전체 state와 delta의 차이를 확인한다.

문제 번호: 20  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 분석  
문항: `runOpenAiLongTermMemory()`에서 fake runner 테스트가 input에 특정 기억 문장이 포함되었는지 확인하는 이유는 무엇인가?  
정답: 검색된 long-term memory가 실제 답변 생성 단계의 input으로 주입되었는지 검증하기 위해서이다.  
해설: 저장소에 memory가 있는 것만으로는 모델이 볼 수 없으므로 input 연결을 테스트해야 한다.  
출제 의도: memory retrieval과 model-visible injection의 연결을 확인한다.

문제 번호: 21  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 이해  
문항: `isDirectModule()`의 목적은 무엇인가?  
선택지:  
A. import만 했을 때 예제가 자동 실행되지 않게 하고 CLI 직접 실행을 구분한다.  
B. long-term memory 검색 점수를 계산한다.  
C. zod schema를 function tool로 변환한다.  
D. `API_KEY`가 없을 때 기본 key를 만든다.  
E. instructions revision을 증가시킨다.  
정답: A  
해설: 테스트 import와 CLI 실행을 구분해 import만으로 네트워크 실행이 발생하지 않도록 한다.  
오답 해설: B-E는 해당 함수의 역할이 아니다.  
출제 의도: direct-run guard의 필요성을 확인한다.

문제 번호: 22  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 기억  
문항: state scratchpad 예제에서 기본 login 전 상태의 `task_status` 값은 무엇인가?  
정답: `"idle"`이다.  
해설: `createInitialMemoryState()`는 `"user:login_count": 0`과 `task_status: "idle"`을 반환한다.  
출제 의도: 초기 state 계약을 확인한다.

문제 번호: 23  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: session memory와 procedural memory의 runner chaining 차이를 가장 잘 설명한 것은 무엇인가?  
선택지:  
A. session memory는 MCP server를 연결하고 procedural memory는 server를 닫는다.  
B. session memory는 같은 session으로 여러 prompt를 실행하고, procedural memory는 initial answer, reflection, updated answer 실행을 순서대로 연결한다.  
C. session memory는 zod tool만 실행하고 procedural memory는 tool을 쓰지 못한다.  
D. session memory는 long-term store를 검색하고 procedural memory는 namespace를 정렬한다.  
E. session memory는 API key 없이 실행되고 procedural memory는 API key가 필수다.  
정답: B  
해설: session memory는 같은 `MemorySession` 재사용이 핵심이고, procedural memory는 instructions update를 위해 여러 agent run을 명시적으로 이어 붙인다.  
오답 해설: A, C, D, E는 제공된 예제의 핵심 차이가 아니다.  
출제 의도: 두 workflow의 실행 구조를 비교한다.

문제 번호: 24  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 확장  
문항: "모델에게 자동으로 보이는 데이터"와 "workflow가 로컬에서 관리하는 데이터"를 혼동하면 네 예제에서 어떤 문제가 생길 수 있는지 예를 들어 설명하라.  
정답: `context.state`나 long-term store에 값이 있다고 해서 모델이 자동으로 볼 수 있다고 생각하면 필요한 정보를 input이나 tool 결과로 주입하지 않게 된다. 그러면 state update나 memory retrieval은 일어나도 답변에는 반영되지 않을 수 있다.  
해설: state scratchpad와 long-term memory 설명은 로컬 데이터와 model-visible input의 차이를 반복해서 강조한다.  
출제 의도: 네 예제를 관통하는 데이터 가시성 원칙을 적용하게 한다.

문제 번호: 25  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 기억  
문항: long-term memory 예제에서 검색 가능한 memory를 저장하고 찾는 학습용 구현체는 무엇인가?  
선택지:  
A. `InMemoryInstructionMemoryStore`  
B. `MemorySession`  
C. `InMemoryLongTermMemoryStore`  
D. `CatalogMcpServer`  
E. `KeywordFeedbackEvaluator`  
정답: C  
해설: `InMemoryLongTermMemoryStore`는 `put`과 `search`로 namespace별 memory를 저장하고 검색한다.  
오답 해설: A는 procedural store, B는 session memory, D와 E는 다른 장의 개념이다.  
출제 의도: long-term memory 구현체를 식별한다.

문제 번호: 26  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 적용  
문항: 실제 OpenAI/GLM 호출 없이 session memory 흐름을 테스트하려면 어떤 의존성을 주입하면 되는가?  
정답: `AgentRunner` fake 구현과 필요하면 테스트용 `MemorySession`을 주입한다.  
해설: 테스트는 fake runner가 session에 message를 추가하고 `finalOutput`을 반환하도록 구성한다.  
출제 의도: API-free test seam을 구체적으로 설명하게 한다.

문제 번호: 27  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 평가  
문항: procedural memory의 reflection 결과가 비어 있을 때 오류를 내는 이유로 가장 적절한 것은 무엇인가?  
선택지:  
A. 비어 있는 instructions를 저장하면 다음 행동 규칙을 잃게 되기 때문이다.  
B. 빈 문자열은 항상 JSON 직렬화가 불가능하기 때문이다.  
C. `MemorySession`은 빈 assistant message를 저장할 수 없기 때문이다.  
D. zod schema가 빈 문자열을 허용하지 않기 때문이다.  
E. long-term namespace가 빈 값이면 삭제되기 때문이다.  
정답: A  
해설: `InstructionReflectionAgent returned empty instructions.` 오류는 다음 실행 규칙이 비는 것을 막는다.  
오답 해설: B-E는 해당 코드의 근거가 아니다.  
출제 의도: 오류 처리의 설계 목적을 이해한다.

문제 번호: 28  
문제 유형: 단답형  
난이도: 중급  
평가 역량: 이해  
문항: `OpenAIProvider`를 만들 때 `useResponses: false`를 설정하는 이유는 이 코드 기준으로 무엇과 관련되는가?  
정답: GLM의 Chat Completions 호환 API를 Agents SDK model provider로 연결하기 위해서이다.  
해설: 각 파일의 `createGlmModelProvider()` 주석은 GLM 호환 endpoint를 Chat Completions 방식으로 연결한다고 설명한다.  
출제 의도: runtime provider 설정의 목적을 확인한다.

문제 번호: 29  
문제 유형: 5지선다 객관식  
난이도: 중급  
평가 역량: 분석  
문항: 네 예제의 공통 설계 원칙으로 가장 적절한 것은 무엇인가?  
선택지:  
A. 모든 기억을 모델 내부 상태에 맡긴다.  
B. 모든 예제를 하나의 공유 런타임 파일에 숨긴다.  
C. 코드 파일마다 runtime config, runner seam, 결과 타입을 명시해 한 파일만 읽어도 흐름을 이해하게 한다.  
D. 테스트에서는 실제 API를 호출해 모델 품질을 검증한다.  
E. final output은 항상 자동으로 state에 저장된다고 가정한다.  
정답: C  
해설: Chapter 8 README와 코드들은 학습을 위해 GLM 실행 준비와 runner seam을 각 파일 안에 반복해 둔다.  
오답 해설: A, D, E는 자동 기억 오해이고, B는 이 장의 의도와 반대이다.  
출제 의도: 파일 구성의 학습 목적을 파악한다.

문제 번호: 30  
문제 유형: 서술형  
난이도: 중급  
평가 역량: 종합  
문항: 네 가지 memory 예제를 "현재 대화 유지", "현재 작업 상태", "과거 지식 검색", "미래 행동 규칙"이라는 관점으로 각각 대응시키고 핵심 차이를 요약하라.  
정답: session memory는 현재 대화의 최근 history를 유지한다. state scratchpad는 현재 session 안의 작업 상태와 tool delta를 관리한다. long-term memory는 session 밖의 검색 가능한 과거 지식을 저장하고 현재 input으로 주입한다. procedural memory는 다음 행동을 바꾸는 instructions를 저장하고 reflection으로 갱신한다.  
해설: 네 예제는 모두 memory지만 저장 위치, 가시성, 갱신 시점, 다음 실행에 연결되는 방식이 다르다.  
출제 의도: Chapter 8 전체 구조를 통합적으로 설명하게 한다.

## 총평

이 문제 세트는 Chapter 8 OpenAI 예제의 memory 유형 구분, OpenAI Agents SDK runner/context/session wiring, API-free 테스트 seam, 저장과 재주입의 차이를 확인한다. 복습할 때는 `MemorySession`, `context.state`, `LongTermMemoryStore`, `InstructionMemoryStore`가 각각 어떤 데이터를 보관하고 어떤 경로로 다음 실행에 연결되는지 다시 비교하면 좋다.
