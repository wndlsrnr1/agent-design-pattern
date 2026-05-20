# Pattern Map

이 지도는 repository를 pattern, implementation boundary, 그리고 verification style에 따라 그룹화합니다. 특정 framework를 정확히 보존하는 것보다 agent workflow의 형태를 비교하는 데 중점을 둡니다.

| Chapter | Pattern | Framework or concept | Verification boundary | Live dependency |
| --- | --- | --- | --- | --- |
| 01 | Prompt chaining | OpenAI-style workflow decomposition | 주입된 runner 출력 | optional |
| 02 | Routing | coordinator/router agents | route 선택 contract | optional |
| 03 | Parallelization | concurrent subtasks | 병렬 결과 집계 | optional |
| 04 | Reflection | critique/revision loop | baseline reflection 동작 | optional |
| 05 | Tool use | tool schemas and adapters | tool contract 및 인자 흐름 | optional |
| 06 | Planning | plan then execute | executor 주입 | optional |
| 07 | Multi-agent collaboration | sequential, parallel, hierarchy, loop, agent-as-tool | fake runner 및 상태 assertions | optional |
| 08 | Memory management | session, scratchpad, long-term, procedural memory | in-memory 저장소 | optional |
| 09 | Learning and adaptation | preference and policy update loops | deterministic 업데이트 규칙 | optional |
| 10 | MCP | tools, resources, prompts, transports | MCP capability contracts | optional |
| 11 | Goal setting and monitoring | contracts, monitoring loop, reviewer, escalation | 타입이 지정된 DTOs, logger, fake runner | optional |
| 12 | Exception handling and recovery | retry, fallback, graceful failure | recovery 상태 | optional |
| 13 | Human-in-the-loop | policy-gated human review | deterministic escalation policy | optional |
| 14 | Knowledge retrieval and RAG | search, vector RAG, GraphRAG, agentic validation | in-memory search/vector/graph seams | optional |
| 15 | Inter-agent communication and A2A | agent cards, task lifecycle, streaming, secure delegation | in-memory A2A clients | optional |
| 16 | Resource-aware optimization | model routing, critique routing, fallback | routing policy 명세 | optional |
| 17 | Reasoning techniques | chain-of-thought style prompting, ToT, ReAct, deep research | trace 형태의 테스트 출력 | optional |
| 18 | Guardrails and safety | input, output, tool, layered safety | policy 및 권한 검사 | optional |
| 19 | Evaluation and monitoring | metrics, judge, trajectory, compliance | scorer 및 monitor seams | optional |
| 20 | Prioritization | task ranking and constrained selection | 우선순위 점수 contract | optional |
| 21 | Agentic mission control | capstone composition of earlier patterns | end-to-end fake runner 명세 | optional |

## Framework alignment

- OpenAI Agents SDK는 예제가 agents, tools, handoffs, guardrails, tracing 또는 sandboxed code execution에서 이점을 얻는 곳에 사용됩니다.
- MCP 예제는 tools, resources, prompts를 분리하여 코드에서 capability boundary를 명확히 볼 수 있게 합니다.
- Google ADK와 LangChain 예제는 agent composition, tool integration, 그리고 tracing 중심의 architecture에 대한 비교 포인트로 유지됩니다.
- Evaluation 예제는 agent workflow가 datasets, graders, traces, 반복 가능한 eval 실행을 통해 향상된다는 관점을 따릅니다.

공통점은 각 chapter가 외부 model 호출을 경계(edge)에 둔다는 것입니다. Pattern 동작은 로컬의 deterministic seams로 테스트 가능하게 유지됩니다.
