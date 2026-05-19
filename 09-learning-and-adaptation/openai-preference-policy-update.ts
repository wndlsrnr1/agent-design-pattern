import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 9장 Learning and Adaptation의 preference learning을 OpenAI Agents SDK의
 * policy instruction update workflow로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`의 instructions는 실행 시점의 행동 규칙입니다.
 * `Runner.run()`으로 preference examples를 읽게 할 수는 있지만, 그 결과가 모델 가중치나 다음 실행 규칙으로
 * 자동 저장되지는 않습니다. workflow가 결과를 policy store에 저장해야 다음 실행에서 정책처럼 다시 사용할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: preference examples를 agent input에 넣으면 OpenAI 모델이 자동 fine-tuning되나요?
 * 풀이: input은 한 번의 실행 context입니다. 모델 자체를 학습시키려면 별도 학습 절차가 필요합니다.
 * 정답: 자동 fine-tuning되지 않습니다.
 * 왜 이 문제가 필요한가: 이 파일이 안전한 policy update 예제이지 실제 모델 학습 예제가 아님을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 9는 PPO와 DPO처럼 feedback 또는 preference를 이용해 행동을 개선하는 방법을 설명합니다.
 * 이 TypeScript 예제는 그 아이디어를 학습 코드에 맞춰 축소합니다. `PreferencePolicyAgent`는 chosen/rejected
 * 예시를 읽고 다음 실행에 쓸 instructions를 제안합니다. `PreferencePolicyStore`는 revision을 올려
 * 어떤 preference batch가 정책에 반영됐는지 추적합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 revision이 증가하는 대상은 무엇인가요?
 * 풀이: 모델 파라미터가 아니라 TypeScript store에 저장된 policy profile입니다.
 * 정답: policy profile입니다.
 * 왜 이 문제가 필요한가: preference update의 저장 단위를 명확히 보기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `PreferenceExample`은 prompt, preferred answer, rejected answer, reason을 담습니다.
 * `runOpenAiPreferencePolicyUpdate()`는 현재 policy를 읽고, examples를 기록한 뒤,
 * agent에게 새 instructions를 만들게 합니다. 빈 결과는 오류로 처리하고, 성공하면 revision을 하나 올린
 * `PolicyProfile`을 store에 저장합니다.
 *
 * 이해 확인 문제:
 * 문제: preferred/rejected 쌍을 먼저 store에 기록하는 이유는 무엇인가요?
 * 풀이: 어떤 근거로 policy revision이 바뀌었는지 나중에 확인할 수 있어야 하기 때문입니다.
 * 정답: policy update의 근거 자료를 남기기 위해서입니다.
 * 왜 이 문제가 필요한가: preference learning에서 데이터와 정책 변경을 함께 추적해야 함을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 파일은 preference data가 agent의 다음 행동을 어떻게 바꾸는지 OpenAI SDK workflow로 보여줍니다.
 * 중요한 점은 DPO/PPO라는 이름을 코드에 붙여도 여기서 실제로 일어나는 일은 model training이 아니라는 것입니다.
 * agent run은 새 정책 문장을 만들고, TypeScript store는 그 문장을 revision과 함께 저장합니다.
 * 그래서 학습자는 preference 기반 adaptation의 데이터 흐름을 안전하게 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `policyAfter.instructions`를 다음 실행에 넣지 않으면 preference update는 어떤 한계를 가지나요?
 * 풀이: 저장된 정책이 실제 agent 행동에 연결되지 않아 다음 응답이 바뀌지 않습니다.
 * 정답: preference가 다음 행동에 반영되지 않습니다.
 * 왜 이 문제가 필요한가: policy 저장과 agent 실행 wiring이 함께 있어야 adaptation이 된다는 점을 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: preference examples는 한 번의 input이고 자동 학습이 아닙니다.
 * - 2단계에서 알아야 할 핵심: 이 파일은 PPO/DPO 아이디어를 instruction policy update로 축소합니다.
 * - 원문이 말하는 핵심: 선호 데이터는 agent 행동 개선의 신호가 될 수 있습니다.
 * - 문제를 통해 확인해야 할 핵심: preference data, policy revision, 다음 실행 입력을 분리해서 봐야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./09-learning-and-adaptation/openai-preference-policy-update.ts
 */

const DEFAULT_POLICY_KEY: string = "answer_policy";
const DEFAULT_POLICY_INSTRUCTIONS: string =
  "Prefer accurate, bounded answers and avoid overclaiming what the agent has learned.";

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** CLI나 테스트에서 preference workflow 입출력과 저장 상태를 짧게 관찰하기 위한 logger입니다. */
export type PreferencePolicyLogger = (message: string) => void;

/** DPO식 chosen/rejected 쌍을 instruction policy update 입력으로 표현합니다. */
export type PreferenceExample = {
  prompt: string;
  preferred: string;
  rejected: string;
  reason: string;
};

/** 다음 실행에 적용할 행동 정책입니다. */
export type PolicyProfile = {
  key: string;
  instructions: string;
  revision: number;
};

/** preference examples와 policy profile을 저장하는 최소 계약입니다. */
export type PreferencePolicyStore = {
  get: (key: string) => Promise<PolicyProfile | undefined>;
  put: (profile: PolicyProfile) => Promise<void>;
  recordPreferenceExample: (example: PreferenceExample) => Promise<void>;
};

/** preference update workflow가 학습자에게 보여주는 정책 변화입니다. */
export type PreferencePolicyUpdateResult = {
  policyBefore: PolicyProfile;
  policyAfter: PolicyProfile;
  examples: Array<PreferenceExample>;
  modelName: string;
};

/** policy key, preference examples, store, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunPreferencePolicyUpdateOptions = {
  policyKey?: string;
  examples?: Array<PreferenceExample>;
  store?: PreferencePolicyStore;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: PreferencePolicyLogger;
};

/** 외부 DB 대신 process memory에 policy와 preference examples를 저장하는 학습용 store입니다. */
export class InMemoryPreferencePolicyStore implements PreferencePolicyStore {
  readonly #profilesByKey: Map<string, PolicyProfile>;
  readonly #examples: Array<PreferenceExample>;

  constructor(initialProfiles: Record<string, PolicyProfile> = {}) {
    this.#profilesByKey = new Map<string, PolicyProfile>(
      Object.entries(initialProfiles).map(
        ([key, profile]: [string, PolicyProfile]): [string, PolicyProfile] => [
          key,
          { ...profile },
        ],
      ),
    );
    this.#examples = [];
  }

  async get(key: string): Promise<PolicyProfile | undefined> {
    const profile: PolicyProfile | undefined = this.#profilesByKey.get(key);
    return profile ? { ...profile } : undefined;
  }

  async put(profile: PolicyProfile): Promise<void> {
    this.#profilesByKey.set(profile.key, { ...profile });
  }

  async recordPreferenceExample(example: PreferenceExample): Promise<void> {
    this.#examples.push({ ...example });
  }

  listPreferenceExamples(): Array<PreferenceExample> {
    return this.#examples.map(
      (example: PreferenceExample): PreferenceExample => ({ ...example }),
    );
  }
}

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 policy store나 CLI에 넣을 수 있게 텍스트로 바꿉니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 긴 prompt/output을 한 줄 로그에 들어갈 만큼만 줄입니다. */
export function toLogPreview(value: unknown, maxLength: number = 120): string {
  const text: string = toTextOutput(value).replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 3)}...`;
}

/** logger가 있을 때만 preference policy 흐름 로그를 남깁니다. */
export function writePreferencePolicyLog(
  logger: PreferencePolicyLogger | undefined,
  message: string,
): void {
  logger?.(`[ppu] ${message}`);
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 예제가 실행되지 않게 합니다. */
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

  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

/** CLI 실행 중 생긴 오류를 학습자가 읽기 쉬운 한 줄 메시지로 보여줍니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/** CLI에서 preference update 흐름을 바로 볼 수 있게 하는 기본 chosen/rejected 예시입니다. */
export function createDefaultPreferenceExamples(): Array<PreferenceExample> {
  const examples: Array<PreferenceExample> = [
    {
      prompt: "Explain learning and adaptation in agents.",
      preferred:
        "Agents can adapt by recording feedback and changing future instructions without claiming model fine-tuning.",
      rejected:
        "Agents automatically retrain themselves every time a user gives feedback.",
      reason: "The preferred answer keeps the mechanism explicit and bounded.",
    },
  ];
  return examples;
}

/**
 * preference examples를 근거로 다음 실행에 쓸 policy instructions를 갱신합니다.
 * 호출자는 테스트나 CLI이고, 결과는 PPO/DPO 감각을 안전한 instruction update로 읽는 학습 자료가 됩니다.
 */
export async function runOpenAiPreferencePolicyUpdate(
  options: RunPreferencePolicyUpdateOptions = {},
): Promise<PreferencePolicyUpdateResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const policyKey: string = options.policyKey?.trim() || DEFAULT_POLICY_KEY;
  const examples: Array<PreferenceExample> =
    options.examples ?? createDefaultPreferenceExamples();
  const store: PreferencePolicyStore =
    options.store ??
    new InMemoryPreferencePolicyStore({
      [policyKey]: {
        key: policyKey,
        instructions: DEFAULT_POLICY_INSTRUCTIONS,
        revision: 1,
      },
    });
  const logger: PreferencePolicyLogger | undefined = options.logger;
  const policyBefore: PolicyProfile =
    (await store.get(policyKey)) ?? {
      key: policyKey,
      instructions: DEFAULT_POLICY_INSTRUCTIONS,
      revision: 1,
    };
  writePreferencePolicyLog(
    logger,
    `store:get key=${policyKey} revision=${policyBefore.revision} instructions="${toLogPreview(
      policyBefore.instructions,
    )}"`,
  );

  for (const example of examples) {
    await store.recordPreferenceExample(example);
  }
  writePreferencePolicyLog(logger, `store:record examples=${examples.length}`);

  const preferenceAgent: Agent = new Agent({
    name: "PreferencePolicyAgent",
    model: config.backendModel,
    instructions: [
      "You update an agent instruction policy from preference examples.",
      "Use the chosen/rejected pairs to improve future behavior.",
      "Return only the updated policy instructions.",
      "Do not describe model fine-tuning or weight updates.",
    ].join("\n"),
  });
  const policyInput: string = [
    "Current policy instructions:",
    policyBefore.instructions,
    "",
    "Preference examples:",
    JSON.stringify(examples, null, 2),
  ].join("\n");
  writePreferencePolicyLog(
    logger,
    `request:policy agent=${preferenceAgent.name} input="${toLogPreview(
      policyInput,
    )}"`,
  );
  const runResult: AgentRunResult = await runner.run(preferenceAgent, policyInput, {
    maxTurns: 4,
  });
  writePreferencePolicyLog(
    logger,
    `response:policy output="${toLogPreview(runResult.finalOutput)}"`,
  );
  const updatedInstructions: string = toTextOutput(runResult.finalOutput).trim();
  if (updatedInstructions.length === 0) {
    throw new Error("PreferencePolicyAgent returned empty policy instructions.");
  }

  const policyAfter: PolicyProfile = {
    key: policyKey,
    instructions: updatedInstructions,
    revision: policyBefore.revision + 1,
  };
  await store.put(policyAfter);
  writePreferencePolicyLog(
    logger,
    `store:put key=${policyAfter.key} revision=${policyAfter.revision} instructions="${toLogPreview(
      policyAfter.instructions,
    )}"`,
  );
  writePreferencePolicyLog(
    logger,
    `store:state key=${policyAfter.key} revision=${policyBefore.revision}->${policyAfter.revision}`,
  );

  const result: PreferencePolicyUpdateResult = {
    policyBefore,
    policyAfter,
    examples: examples.map(
      (example: PreferenceExample): PreferenceExample => ({ ...example }),
    ),
    modelName: config.backendModel,
  };
  return result;
}

/** preference policy update 결과를 revision 변화 중심으로 보여줍니다. */
export function formatPreferencePolicyUpdateResult(
  result: PreferencePolicyUpdateResult,
): string {
  const report: string = [
    `Model: ${result.modelName}`,
    `Policy: ${result.policyAfter.key}`,
    `Revision: ${result.policyBefore.revision} -> ${result.policyAfter.revision}`,
    "",
    "### Policy before",
    result.policyBefore.instructions,
    "",
    "### Policy after",
    result.policyAfter.instructions,
    "",
    "### Preference examples",
    JSON.stringify(result.examples, null, 2),
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiPreferencePolicyUpdate({ logger: console.error })
    .then((result: PreferencePolicyUpdateResult): void => {
      console.log(formatPreferencePolicyUpdateResult(result));
    })
    .catch(reportCliError);
}
