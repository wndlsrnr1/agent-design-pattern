import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 15장 Inter-Agent Communication (A2A)의 Agent Card discovery를
 * OpenAI Agents SDK의 `Agent`, `Runner`, Codex OAuth 실행 경계와 함께 읽는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 원격 agent의 내부 구현이 아니라, 현재 애플리케이션 안에서
 * 실행할 역할과 지시문을 담는 객체입니다. `Runner.run()`은 그 agent를 모델 provider와 연결해 한 번
 * 실행합니다. A2A의 Agent Card는 이와 다르게 HTTP 바깥에 있는 remote agent가 자신을 설명하는
 * 공개 계약입니다. 즉 SDK의 `Agent`와 A2A의 Agent Card는 모두 "agent를 설명"하지만, 하나는
 * 로컬 실행 설정이고 다른 하나는 원격 상호운용 계약입니다.
 *
 * 이해 확인 문제:
 * 문제: Agent Card를 받으면 remote agent의 내부 prompt와 tool 구현을 알 수 있나요?
 * 풀이: A2A에서 remote agent는 opaque system입니다. card는 이름, URL, capability, skill만 공개합니다.
 * 정답: 알 수 없습니다. 공개된 상호작용 계약만 알 수 있습니다.
 * 왜 이 문제가 필요한가: A2A discovery와 OpenAI SDK local agent 실행 설정을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 이 예제는 실제 HTTP discovery 대신 `AgentCardSource` seam을 둡니다. 테스트는 fake source를 쓰고,
 * CLI 실행은 기본 card를 읽습니다. `authentication.schemes`에는 인증 방식만 적고 실제 credential은
 * 넣지 않습니다. skill tag filtering은 "서버가 가진 능력"과 "현재 client agent가 사용할 능력"을
 * 분리해 보여 줍니다.
 *
 * 이해 확인 문제:
 * 문제: Agent Card에 API key 원문을 넣는 것이 discovery에 편리하므로 좋은 설계인가요?
 * 풀이: card는 발견을 위한 공개 또는 반공개 metadata입니다. credential 원문은 header 같은 별도 경로로
 * 전달해야 합니다.
 * 정답: 좋지 않습니다. card에는 인증 방식만 선언합니다.
 * 왜 이 문제가 필요한가: A2A는 상호운용을 돕지만 credential 노출을 정당화하지 않기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `discoverA2aAgentCard()`는 remote Calendar Agent의 card를 가져오고, `filterAgentSkillsByTag()`는
 * 그중 calendar tag가 붙은 skill만 고릅니다. `runOpenAiA2aAgentCardDiscovery()`는 이 card를
 * 로컬 OpenAI `Agent`에게 설명하게 만들 수 있도록 prompt로 포장합니다. 테스트에서는 runner를
 * 넣지 않아도 discovery 계약만 검증할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 원격 agent를 직접 실행하는 함수는 무엇인가요?
 * 풀이: 직접 실행하지 않습니다. card를 발견하고, 필요하면 로컬 summary agent가 card를 설명합니다.
 * 정답: 원격 agent 실행 함수는 없습니다.
 * 왜 이 문제가 필요한가: discovery는 delegation 이전 단계라는 점을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * A2A discovery는 OpenAI SDK agent loop 앞에 놓이는 protocol negotiation입니다. 먼저 remote agent가
 * 어떤 URL, skill, input/output mode, streaming capability를 갖는지 확인합니다. 그런 뒤 로컬
 * OpenAI agent나 TypeScript workflow가 이 정보를 바탕으로 어떤 원격 agent에 어떤 task를 보낼지
 * 결정합니다. 그래서 이 파일은 card shape, source seam, skill filtering, optional runner summary를
 * 분리해 학습자가 "발견한 capability"와 "실행한 모델 호출"을 따로 볼 수 있게 합니다.
 *
 * 이해 확인 문제:
 * 문제: Agent Card discovery 결과와 `Runner.run()` final output을 분리하면 어떤 테스트 이점이 있나요?
 * 풀이: HTTP나 모델 호출 없이도 card schema, capability, skill filtering을 먼저 검증할 수 있습니다.
 * 정답: discovery 계약을 네트워크 없이 고정할 수 있습니다.
 * 왜 이 문제가 필요한가: 프로토콜 학습 예제는 외부 서비스 없이도 핵심 구조를 확인해야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: SDK `Agent`는 로컬 실행 설정이고 Agent Card는 원격 agent 공개 계약입니다.
 * - 2단계에서 알아야 할 핵심: card에는 credential 원문이 아니라 인증 방식과 capability만 둡니다.
 * - 원문이 말하는 핵심: A2A discovery는 agent 간 협업 전에 가능한 상호작용을 표준 형태로 알려 줍니다.
 * - 문제를 통해 확인해야 할 핵심: remote agent의 내부 구현과 공개 card metadata는 다릅니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./15-inter-agent-communication-a2a/openai-a2a-agent-card-discovery.ts
 */

export type AgentCapabilities = {
  streaming: boolean;
  pushNotifications: boolean;
  stateTransitionHistory: boolean;
};

export type AgentSkill = {
  id: string;
  name: string;
  description: string;
  inputModes: Array<string>;
  outputModes: Array<string>;
  examples: Array<string>;
  tags: Array<string>;
};

export type AgentCard = {
  name: string;
  description: string;
  url: string;
  version: string;
  capabilities: AgentCapabilities;
  authentication: {
    schemes: Array<string>;
  };
  defaultInputModes: Array<string>;
  defaultOutputModes: Array<string>;
  skills: Array<AgentSkill>;
};

export type AgentCardSource = {
  fetchCard: () => Promise<AgentCard>;
};

export type A2aAgentCardDiscoveryResult = {
  card: AgentCard;
  filteredSkillIds: Array<string>;
  modelName: string;
  finalSummary?: string;
};

export type RunA2aAgentCardDiscoveryOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  source?: AgentCardSource;
  runner?: AgentRunner;
  requiredTag?: string;
};

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

export function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_TEST_CONTEXT !== undefined) {
    return false;
  }

  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }

  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function buildCalendarAgentCard(): AgentCard {
  return {
    name: "Calendar Agent",
    description: "An A2A remote agent that can check calendar availability.",
    url: "https://calendar-agent.example.test/a2a",
    version: "1.0.0",
    capabilities: {
      streaming: true,
      pushNotifications: false,
      stateTransitionHistory: true,
    },
    authentication: {
      schemes: ["apiKey"],
    },
    defaultInputModes: ["text"],
    defaultOutputModes: ["text"],
    skills: [
      {
        id: "check_availability",
        name: "Check Availability",
        description: "Checks whether a user is available for a requested time.",
        inputModes: ["text"],
        outputModes: ["text"],
        examples: ["Am I free from 3pm to 4pm tomorrow?"],
        tags: ["calendar", "availability"],
      },
      {
        id: "summarize_day",
        name: "Summarize Day",
        description: "Summarizes the user's calendar for a day.",
        inputModes: ["text"],
        outputModes: ["text"],
        examples: ["Summarize my schedule tomorrow."],
        tags: ["schedule", "summary"],
      },
    ],
  };
}

export function createStaticAgentCardSource(
  card: AgentCard = buildCalendarAgentCard(),
): AgentCardSource {
  return {
    async fetchCard(): Promise<AgentCard> {
      return card;
    },
  };
}

export async function discoverA2aAgentCard(
  source: AgentCardSource = createStaticAgentCardSource(),
): Promise<AgentCard> {
  const card: AgentCard = await source.fetchCard();
  if (JSON.stringify(card).includes("secret")) {
    throw new Error("Agent Card must not include raw credentials.");
  }

  return card;
}

export function filterAgentSkillsByTag(
  card: AgentCard,
  tag: string,
): Array<AgentSkill> {
  return card.skills.filter((skill: AgentSkill): boolean =>
    skill.tags.includes(tag),
  );
}

export function buildAgentCardSummaryPrompt(
  card: AgentCard,
  filteredSkills: Array<AgentSkill>,
): string {
  return [
    "Explain this A2A Agent Card for a client agent.",
    `name: ${card.name}`,
    `url: ${card.url}`,
    `capabilities: ${JSON.stringify(card.capabilities)}`,
    `authentication schemes: ${card.authentication.schemes.join(", ")}`,
    `selected skills: ${filteredSkills.map((skill) => skill.id).join(", ")}`,
    "Do not invent remote implementation details.",
  ].join("\n");
}

export async function runOpenAiA2aAgentCardDiscovery(
  options: RunA2aAgentCardDiscoveryOptions = {},
): Promise<A2aAgentCardDiscoveryResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const card: AgentCard = await discoverA2aAgentCard(
    options.source ?? createStaticAgentCardSource(),
  );
  const requiredTag: string = options.requiredTag ?? "calendar";
  const filteredSkills: Array<AgentSkill> = filterAgentSkillsByTag(
    card,
    requiredTag,
  );
  const runner: AgentRunner | undefined = options.runner;
  let finalSummary: string | undefined;

  if (runner !== undefined) {
    const agent: Agent = new Agent({
      name: "A2aAgentCardSummaryAgent",
      instructions:
        "Summarize an A2A Agent Card as a remote capability contract without exposing secrets.",
      model: runtimeConfig.backendModel,
    });
    const runResult: AgentRunResult = await runner.run(
      agent,
      buildAgentCardSummaryPrompt(card, filteredSkills),
      { maxTurns: 2 },
    );
    finalSummary = toTextOutput(runResult.finalOutput).trim();
    if (!finalSummary) {
      throw new Error("A2aAgentCardSummaryAgent returned empty output.");
    }
  }

  return {
    card,
    filteredSkillIds: filteredSkills.map((skill: AgentSkill): string => skill.id),
    modelName: runtimeConfig.backendModel,
    finalSummary,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiA2aAgentCardDiscovery({ runner: resolveCodexOAuthRuntime().runner })
    .then((result: A2aAgentCardDiscoveryResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
