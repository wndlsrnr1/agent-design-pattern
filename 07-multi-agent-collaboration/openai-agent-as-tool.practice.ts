/**
 * 이 파일을 읽는 법: 현재 이 practice 파일은 비어 있는 학습용 자리표시자입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK 예제에서 설명 대상은 실제 코드에 등장하는 Agent, Runner, OpenAIProvider, tool, handoff,
 * Agent.asTool 같은 SDK 실행 단위입니다. 비어 있는 파일에는 아직 Agent 정의나 Runner.run workflow가 없으므로,
 * 설명할 코드 단위도 없습니다.
 * 이 단계의 핵심 요약 3줄:
 * 설명은 실제 코드의 SDK 개념을 기준으로 해야 합니다.
 * 비어 있는 파일에는 아직 Agent/Runner workflow가 없습니다.
 * practice 파일이 채워지면 그 코드의 SDK 배선을 기준으로 다시 설명해야 합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 Agent.asTool() 흐름을 설명할 수 있나요?
 * 풀이: 현재 파일에는 코드가 없으므로 Agent.asTool() 호출도, wrapper tool도 없습니다.
 * 정답: 아니요.
 * 왜 이 문제가 필요한가: 설명 대상이 없는 파일과 구현 파일을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * 실제 agent-as-tool 구현은 openai-agent-as-tool.ts에 있습니다. 그 파일에서는 ImageGeneratorAgent를 만들고,
 * imageGeneratorAgent.asTool(...) 결과를 ArtistAgent.tools에 넣습니다. 이 빈 practice 파일은 아직 그 구조를 복습하거나
 * 직접 다시 작성하기 위한 공간으로만 볼 수 있습니다.
 * 이 단계의 핵심 요약 3줄:
 * agent-as-tool의 실제 구현은 별도 파일에 있습니다.
 * practice 파일은 아직 실행 가능한 SDK workflow가 아닙니다.
 * 코드가 생기면 Agent, tool, asTool, Runner.run 연결을 기준으로 설명해야 합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일을 실행하면 OpenAIProvider나 Runner가 만들어지나요?
 * 풀이: 현재 파일은 주석뿐이므로 provider 생성 코드도 runner 생성 코드도 없습니다.
 * 정답: 아니요.
 * 왜 이 문제가 필요한가: 현재 파일의 역할을 과장해서 설명하지 않기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 파일이 비어 있던 practice 파일이라는 점입니다. 따라서 현재 시점의 정확한 설명은
 * "아직 agent-as-tool 코드를 작성하지 않은 자리표시자"입니다.
 * 한 문장 요약: 이 파일은 아직 OpenAI Agents SDK 코드가 없는 practice placeholder입니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 테스트 가능한 public API가 있나요?
 * 풀이: export된 타입, 함수, Agent 정의가 없으므로 테스트할 API가 없습니다.
 * 정답: 없습니다.
 * 왜 이 문제가 필요한가: 빈 파일에 없는 SDK 개념을 만들어 설명하지 않기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 이름상 agent-as-tool practice지만, 현재는 구현 코드가 없습니다. OpenAI Agents SDK 학습 주석은 실제 코드에
 * 등장하는 SDK 개념과 workflow를 기준으로 해야 하므로, 이 파일에서는 "아직 설명할 Agent/Runner/asTool 흐름이 없다"는
 * 사실을 먼저 분명히 해야 합니다. 실제 agent-as-tool 흐름은 openai-agent-as-tool.ts에서 ImageGeneratorAgent,
 * generate_mock_image function tool, imageGeneratorAgent.asTool(...), ArtistAgent.tools, runner.run(artistAgent, ...) 순서로
 * 읽어야 합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 practice 파일을 채운다면 가장 먼저 설명해야 할 SDK 연결은 무엇인가요?
 * 풀이: agent-as-tool practice라면 specialist Agent를 asTool로 감싸 주 Agent의 tools에 넣는 연결이 핵심입니다.
 * 정답: Agent.asTool() wrapper를 ArtistAgent.tools에 연결하는 부분입니다.
 * 왜 이 문제가 필요한가: 나중에 이 파일을 채울 때 설명 방향을 OpenAI SDK 개념 중심으로 유지하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 현재 파일에는 설명할 OpenAI SDK 실행 코드가 없습니다.
 * - 2단계에서 알아야 할 핵심: 실제 agent-as-tool 구현은 openai-agent-as-tool.ts에 있습니다.
 * - 원문이 말하는 핵심: 이 파일은 현재 practice placeholder입니다.
 * - 문제를 통해 확인해야 할 핵심: 없는 Agent/Runner/asTool 흐름을 지어내지 말아야 합니다.
 */
