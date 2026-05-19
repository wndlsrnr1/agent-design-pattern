# Pattern Map

This map groups the repository by pattern, implementation boundary, and verification style. The emphasis is on comparing agent workflow shapes rather than preserving one exact framework.

| Chapter | Pattern | Framework or concept | Verification boundary | Live dependency |
| --- | --- | --- | --- | --- |
| 01 | Prompt chaining | OpenAI-style workflow decomposition | injected runner output | optional |
| 02 | Routing | coordinator/router agents | route selection contract | optional |
| 03 | Parallelization | concurrent subtasks | parallel result aggregation | optional |
| 04 | Reflection | critique/revision loop | baseline reflection behavior | optional |
| 05 | Tool use | tool schemas and adapters | tool contract and argument flow | optional |
| 06 | Planning | plan then execute | executor injection | optional |
| 07 | Multi-agent collaboration | sequential, parallel, hierarchy, loop, agent-as-tool | fake runner plus state assertions | optional |
| 08 | Memory management | session, scratchpad, long-term, procedural memory | in-memory stores | optional |
| 09 | Learning and adaptation | preference and policy update loops | deterministic update rules | optional |
| 10 | MCP | tools, resources, prompts, transports | MCP capability contracts | optional |
| 11 | Goal setting and monitoring | contracts, monitoring loop, reviewer, escalation | typed DTOs, logger, fake runner | optional |
| 12 | Exception handling and recovery | retry, fallback, graceful failure | recovery states | optional |
| 13 | Human-in-the-loop | policy-gated human review | deterministic escalation policy | optional |
| 14 | Knowledge retrieval and RAG | search, vector RAG, GraphRAG, agentic validation | in-memory search/vector/graph seams | optional |
| 15 | Inter-agent communication and A2A | agent cards, task lifecycle, streaming, secure delegation | in-memory A2A clients | optional |
| 16 | Resource-aware optimization | model routing, critique routing, fallback | routing policy specs | optional |
| 17 | Reasoning techniques | chain-of-thought style prompting, ToT, ReAct, deep research | trace-shaped test outputs | optional |
| 18 | Guardrails and safety | input, output, tool, layered safety | policy and permission checks | optional |
| 19 | Evaluation and monitoring | metrics, judge, trajectory, compliance | scorer and monitor seams | optional |
| 20 | Prioritization | task ranking and constrained selection | priority score contract | optional |
| 21 | Agentic mission control | capstone composition of earlier patterns | end-to-end fake runner spec | optional |

## Framework alignment

- OpenAI Agents SDK is used where the example benefits from agents, tools, handoffs, guardrails, tracing, or sandboxed code execution.
- MCP examples separate tools, resources, and prompts so the capability boundary is visible in code.
- Google ADK and LangChain examples remain as comparison points for agent composition, tool integration, and tracing-oriented architectures.
- Evaluation examples follow the idea that agent workflows improve through datasets, graders, traces, and repeatable eval runs.

The common thread is that each chapter keeps external model calls at the edge. Pattern behavior stays testable with local, deterministic seams.
