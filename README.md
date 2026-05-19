# Agent Design Patterns Study Lab

Agent Design Patterns를 TypeScript/Python 코드로 다시 구현하며 정리한 학습 포트폴리오입니다. 핵심은 “AI 예제를 많이 실행해 봤다”가 아니라, **agent workflow를 패턴별로 분해하고, 모델 호출 없이도 검증 가능한 코드 구조로 정리했다**는 점입니다.

## 3분 요약

**이 저장소는 agent 개발 패턴을 제품 코드처럼 이해하고 검증하기 위한 실험실입니다.**

각 챕터는 하나의 패턴을 다룹니다. 예제 코드는 OpenAI Agents SDK 중심으로 작성했고, LangChain, Google ADK, MCP 예제는 같은 개념을 다른 프레임워크 관점에서 비교하기 위해 남겼습니다. 실제 API key가 없어도 대부분의 핵심 흐름은 fake runner, in-memory store, deterministic policy로 테스트할 수 있습니다.

```mermaid
flowchart LR
    source["Agent Design Patterns\nbook/reference"] --> chapters["01-21 pattern chapters"]
    chapters --> examples["TypeScript/Python examples"]
    chapters --> docs["README, explanations,\nstudy questions"]
    examples --> runtime["Shared runtime seam"]
    runtime --> fake["Fake runners\nlocal deterministic tests"]
    runtime --> live["Optional live model run\n.env only"]
    examples --> contracts["Typed workflow contracts\nstate, tools, memory,\neval, guardrails"]
```

## 핵심 메시지

| 관점 | 이 저장소에서 보여주는 것 |
| --- | --- |
| 전문성 포지션 | agent workflow를 단순 프롬프트가 아니라 상태, 도구, 평가, 안전장치가 있는 소프트웨어 구조로 다룹니다. |
| 구현 범위 | prompt chaining부터 mission control까지 21개 패턴을 코드와 문서로 정리했습니다. |
| 검증 방식 | live model 호출에 의존하지 않고 fake runner, in-memory adapter, deterministic evaluator로 테스트합니다. |
| 기술 구분 | OpenAI Agents SDK, LangChain, Google ADK, MCP의 역할을 구분해서 예제로 비교합니다. |
| 공개 안전성 | API key, 원문 PDF, 로컬 인증 파일, generated output, 기존 Git 이력은 공개 저장소에서 제외했습니다. |

## 먼저 볼 파일

| 목적 | 위치 | 왜 보는가 |
| --- | --- | --- |
| 전체 패턴 지도 | [docs/pattern-map.md](docs/pattern-map.md) | 01-21장이 어떤 agent pattern을 다루는지 한 번에 확인합니다. |
| 실행/검증 방법 | [docs/running-examples.md](docs/running-examples.md) | deterministic test와 optional live run의 차이를 확인합니다. |
| 공개 기준 | [docs/publication-notes.md](docs/publication-notes.md) | PDF, secret, 기존 Git history를 왜 제외했는지 확인합니다. |
| Human review | [13-human-in-the-loop/openai-human-review-escalation.ts](13-human-in-the-loop/openai-human-review-escalation.ts) | 사람이 개입해야 하는 조건을 deterministic policy로 분리한 예제입니다. |
| RAG | [14-knowledge-retrieval-rag/](14-knowledge-retrieval-rag/) | search, vector RAG, GraphRAG, source validation 흐름을 비교합니다. |
| A2A | [15-inter-agent-communication-a2a/](15-inter-agent-communication-a2a/) | agent card, task lifecycle, streaming, secure delegation을 다룹니다. |
| Evaluation | [19-evaluation-and-monitoring/](19-evaluation-and-monitoring/) | metrics, LLM-as-judge, trajectory, contract compliance를 다룹니다. |
| Capstone | [21-agentic-mission-control/](21-agentic-mission-control/) | goal, planning, prioritization, review, report를 하나의 workflow로 묶습니다. |

## 패턴 카탈로그

| Chapter | Pattern | Representative code | Verification |
| --- | --- | --- | --- |
| 01 | Prompt chaining | `01-prompts-chaining/*.workflow.ts` | runner injection |
| 02 | Routing | `02-routing-patterns/coordinator-routing-openai.ts` | route contract |
| 03 | Parallelization | `03-paralleization/parallelization_openai.ts` | fake runner |
| 04 | Reflection | `04-reflection/example-code/typescript/reflextion-openai.ts` | reflection baseline |
| 05 | Tool use | `05-tool/typescript/tooluse-googleadk.openai.ts` | tool schema/args |
| 06 | Planning | `06-planning-patterns/planning-pattern-openai.ts` | executor injection |
| 07 | Multi-agent collaboration | `07-multi-agent-collaboration/openai-*.ts` | crew/loop/parallel specs |
| 08 | Memory management | `08-memory-management/openai-*.ts` | in-memory state |
| 09 | Learning and adaptation | `09-learning-and-adaptation/openai-*.ts` | policy update rules |
| 10 | MCP | `10-model-context-protocol/openai-mcp-*.ts` | tool/resource/prompt contracts |
| 11 | Goal setting and monitoring | `11-goal-setting-and-monitoring/openai-*.ts` | contract, monitor, reviewer |
| 12 | Exception handling and recovery | `12-exception-handling-and-recovery/openai-robust-location-agent.ts` | retry/fallback states |
| 13 | Human-in-the-loop | `13-human-in-the-loop/openai-human-review-escalation.ts` | review policy |
| 14 | Knowledge retrieval and RAG | `14-knowledge-retrieval-rag/openai-*.ts` | search/vector/graph seams |
| 15 | Inter-agent communication and A2A | `15-inter-agent-communication-a2a/openai-a2a-*.ts` | task lifecycle |
| 16 | Resource-aware optimization | `16-resource-aware-optimization/openai-*.ts` | model routing/fallback |
| 17 | Reasoning techniques | `17-reasoning-techniques/openai-*.ts` | reasoning loop specs |
| 18 | Guardrails and safety | `18-guardrails-safety-patterns/openai-*.ts` | input/output/tool guardrails |
| 19 | Evaluation and monitoring | `19-evaluation-and-monitoring/openai-*.ts` | metrics/judge/trajectory |
| 20 | Prioritization | `20-prioritization/openai-project-task_priority.ts` | priority scoring |
| 21 | Agentic mission control | `21-agentic-mission-control/openai-agentic-mission-control.ts` | end-to-end workflow |

## 기술 구분

| 기술 | 이 저장소에서의 역할 |
| --- | --- |
| OpenAI Agents SDK | agent, tool, handoff, guardrail, tracing이 필요한 코드 중심 workflow 예제의 주축입니다. |
| LangChain | runnable/model abstraction과 tool integration을 비교하기 위한 보조 예제입니다. |
| Google ADK | agent composition, sequential/parallel/loop 구조 비교를 위한 보조 예제입니다. |
| MCP | tools, resources, prompts를 외부 capability로 분리하는 예제입니다. |
| Fake runner | 실제 모델 호출 없이 workflow 계약을 검증하기 위한 테스트 경계입니다. |

## 검증 기준

공개 스냅샷은 아래 명령을 기준으로 검증합니다.

```bash
npm ci
npm run typecheck
npm test
python3 -m compileall -q 01-prompts-chaining 02-routing-patterns 03-paralleization 04-reflection 05-tool
```

최근 정리 시점 기준으로 `npm test`는 182개 테스트가 통과하도록 맞췄습니다. 테스트는 모델 품질을 평가하지 않습니다. 대신 agent workflow의 입력, 상태, adapter 경계, guardrail, evaluation contract가 깨지지 않는지 확인합니다.

## 공개 저장소 기준

이 저장소는 이력서/포트폴리오용 공개 스냅샷입니다.

- 원문 PDF는 포함하지 않고 Springer 링크만 참고 자료로 남깁니다.
- `.env`, API key, 로컬 인증 파일, generated image, 기존 Git 이력은 포함하지 않습니다.
- live model 실행은 선택 사항이며, 핵심 검증은 local deterministic tests로 수행합니다.
- 일부 chapter는 학습 과정의 흔적을 남기지만, README 첫 화면은 검증 가능한 대표 예제 중심으로 안내합니다.

## References

- [OpenAI Agents SDK](https://developers.openai.com/api/docs/libraries#use-the-agents-sdk)
- [OpenAI agent evaluations](https://developers.openai.com/api/docs/guides/agent-evals)
- [MCP server concepts](https://modelcontextprotocol.io/docs/learn/server-concepts)
- [Google Agent Development Kit](https://adk.dev/)
- [LangChain overview](https://docs.langchain.com/oss/python/langchain/overview)
- [GitHub ignoring files](https://docs.github.com/en/get-started/git-basics/ignoring-files)
- [GitHub removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)
- [Agentic Design Patterns, Springer](https://link.springer.com/book/10.1007/978-3-032-01402-3)
