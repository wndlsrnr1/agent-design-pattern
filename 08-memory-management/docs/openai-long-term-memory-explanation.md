# OpenAI Long-Term Memory 코드 설명

확인한 범위: `08-memory-management/openai-long-term-memory.ts`의 `MemoryRecord`, `MemorySearchResult`, `LongTermMemoryStore`, `InMemoryLongTermMemoryStore`, `createRecallMemoryTool`, `runOpenAiLongTermMemory`입니다. 이 코드는 PDF 142-150쪽의 MemoryService, searchable long-term memory, RAG/store 개념을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `tool()`은 agent가 모델 밖의 TypeScript 코드를 호출할 수 있게 하는 연결점입니다. tool은 이름, 설명, zod parameters, execute 함수를 갖고, `Runner.run()`의 agent loop 안에서 모델이 필요하다고 판단하면 호출됩니다. tool 결과는 다시 모델 흐름으로 돌아가 최종 `finalOutput`을 만드는 재료가 됩니다.

장기 메모리 검색은 모델이 혼자 할 수 있는 일이 아닙니다. 저장소, 검색 함수, namespace 비교, ranking은 TypeScript 코드나 외부 DB가 맡습니다. agent가 그 검색 기능을 쓰려면 검색 함수를 `tool()`로 감싸 agent에게 연결해야 합니다.

이 단계의 핵심 요약 3줄

- `tool()`은 모델이 외부 TypeScript 기능을 호출하게 하는 SDK 연결점입니다.
- `Runner.run()`은 tool 호출과 tool 결과 반영을 agent loop 안에서 이어 줍니다.
- 장기 메모리 검색은 store 코드를 tool이나 input으로 agent 실행에 연결해야 쓸 수 있습니다.

### 이해 확인 문제
문제:
장기 메모리가 DB에 저장되어 있어도 agent에게 검색 tool이나 검색 결과를 연결하지 않으면 모델이 그 내용을 사용할 수 있나요?

풀이:
모델은 현재 run의 input과 tool result로 전달된 정보만 볼 수 있습니다. 저장소에만 있는 정보는 모델 입력으로 들어오지 않습니다.

정답:
사용할 수 없습니다.

왜 이 문제가 필요한가:
long-term memory의 핵심이 저장 자체가 아니라 recall 결과를 현재 agent 실행에 연결하는 일임을 이해하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

원문의 ADK `MemoryService`와 LangGraph store는 session 밖의 지식을 저장하고 검색하는 책임을 갖습니다. 이 예제는 그 책임을 `LongTermMemoryStore` 인터페이스의 `put(record)`와 `search(namespace, query, limit)`로 줄입니다. 실제 DB나 hosted vector store가 없어도 저장/검색 계약과 workflow 연결을 학습할 수 있게 하기 위한 구조입니다.

`InMemoryLongTermMemoryStore`는 namespace가 같은 record만 검색하고, query token과 text의 겹침으로 간단한 score를 계산합니다. `createRecallMemoryTool()`은 이 store 검색을 `recall_memory` tool로 감쌉니다. `runOpenAiLongTermMemory()`는 검색 결과를 agent input의 memory block에도 넣어, 검색된 장기 기억이 현재 short-term context로 들어오는 장면을 명시적으로 보여줍니다.

이 단계의 핵심 요약 3줄

- `LongTermMemoryStore`의 핵심 계약은 `put`과 `search`입니다.
- namespace는 사용자나 앱 범위를 섞지 않기 위한 검색 경계입니다.
- recall tool과 memory block은 검색 결과를 현재 agent 실행에 연결합니다.

### 이해 확인 문제
문제:
`user-a` namespace로 검색했는데 `user-b`의 memory가 함께 반환되면 어떤 문제가 생기나요?

풀이:
다른 사용자의 선호나 과거 정보를 바탕으로 답하게 되어 개인화가 틀리고 정보 경계도 깨질 수 있습니다.

정답:
잘못된 개인화와 privacy 경계 문제가 생깁니다.

왜 이 문제가 필요한가:
long-term memory에서 namespace 분리가 정확도와 안전성의 기본 조건임을 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`MemoryRecord`는 `namespace`, `key`, `text`, `metadata`를 가진 장기 기억 단위입니다. `MemorySearchResult`는 record와 score를 함께 반환해 검색 결과 순서를 설명할 수 있게 합니다. `LongTermMemoryStore`는 구현체를 바꿀 수 있도록 최소 저장/검색 계약만 정의합니다.

`InMemoryLongTermMemoryStore.put()`은 record를 namespace와 key 조합으로 저장하고, `search()`는 같은 namespace의 record만 가져와 score 순서로 반환합니다. `createDefaultMemoryRecords()`는 학습용 seed memory를 제공하고, `createRecallMemoryTool()`은 agent가 필요할 때 store를 검색할 수 있는 `recall_memory` tool을 만듭니다.

`runOpenAiLongTermMemory(options): Promise<LongTermMemoryResult>`는 seed memory 저장, namespace 검색, recalled memory block 생성, `LongTermMemoryAgent` 실행, 최종 answer 반환 순서로 움직입니다. 테스트는 fake runner와 in-memory store로 검색 순서와 namespace 분리를 네트워크 없이 확인합니다.

한 문장 요약:
이 파일은 장기 메모리를 namespace별로 저장/검색하고, recall tool과 agent input을 통해 검색 결과를 현재 OpenAI agent 실행에 넣는 예제입니다.

### 이해 확인 문제
문제:
`recalledMemories`가 비어 있으면 agent는 무엇을 근거로 개인화 답변을 해야 하나요?

풀이:
검색된 장기 기억이 없으므로 현재 question과 일반 instructions만 근거로 답해야 합니다. 없는 memory를 임의로 꾸며내면 안 됩니다.

정답:
현재 입력과 일반 지시문만 근거로 답해야 합니다.

왜 이 문제가 필요한가:
검색 실패 시 장기 기억을 억지로 가정하지 않는 workflow 설계가 필요하기 때문입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

장기 메모리는 session 밖에 남는 지식이지만, OpenAI agent가 사용하려면 현재 실행으로 다시 들어와야 합니다. 이 파일은 그 과정을 store, recall tool, runner input 구성으로 나눠 보여줍니다. store는 SDK 바깥의 저장/검색 책임이고, `tool()`은 agent가 그 store를 호출하는 연결점입니다.

동시에 workflow는 검색된 memory를 agent input에 직접 포함합니다. 이것은 "장기 기억이 현재 context로 들어오는 순간"을 학습자가 눈으로 확인하게 하려는 장치입니다. 실제 서비스에서는 in-memory store 뒤를 vector DB나 hosted search로 바꿀 수 있지만, `put`/`search` 계약과 recalled memory를 현재 run에 연결하는 흐름은 유지되어야 합니다.

### 이해 확인 문제
문제:
이 예제에서 in-memory store를 vector DB로 바꿔도 유지되어야 할 설계 계약은 무엇인가요?

풀이:
저장은 `put`, 검색은 `search`로 하고, 검색 결과는 namespace 경계를 지키며 현재 agent 실행의 input이나 tool result로 전달되어야 합니다.

정답:
`LongTermMemoryStore`의 `put`/`search` 계약과 recalled memory를 현재 agent 실행에 연결하는 흐름입니다.

왜 이 문제가 필요한가:
특정 저장소 제품보다 OpenAI workflow에 연결되는 memory 책임이 핵심임을 이해하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `tool()`은 agent가 외부 검색 코드를 호출하게 하는 SDK 연결점입니다.
- 2단계에서 알아야 할 핵심: 장기 메모리는 `put`/`search` store와 recall 연결로 구성됩니다.
- 원문이 말하는 핵심: 검색된 장기 기억은 현재 context에 통합되어야 실제 응답에 쓰입니다.
- 문제를 통해 확인해야 할 핵심: namespace 경계와 recalled memory 주입이 장기 메모리의 핵심입니다.
