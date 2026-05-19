import { Agent, Runner, setDefaultOpenAIKey, setOpenAIAPI } from "@openai/agents";

function createGlmModelProvider(_config: GlmRuntimeConfig): never {
  throw new Error("Practice file placeholder: create a model provider before running this exercise.");
}

const DEFAULT_INPUT: string =
  "Fetch a compact explanation of multi-agent collaboration and summarize it.";

/** GLM 호환 OpenAI endpoint를 지정하지 않았을 때 사용할 기본 주소입니다. */
export const DEFAULT_GLM_BASE_URL: string =
  "https://api.z.ai/api/coding/paas/v4";
/** .env에 MODEL이 없을 때 사용할 GLM 기본 모델명입니다. */
export const DEFAULT_GLM_MODEL: string = "glm-5.1";

export type GlmRuntimeConfig = {
  apiKey: string;
  baseUrl: string;
  modelName: string;
};

export type AgentRunResult = {
  finalOutput: unknown;
}
/**
 * option 객체, agent, input으로 Runner를 추상화 한다. 
 */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: {maxTurns?: number},
  ) => Promise<AgentRunResult>
}
/** .env 또는 테스트용 env 객체를 받아 GLM 실행 설정으로 바꿉니다. */
export function buildGlmRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
): GlmRuntimeConfig {
  const apiKey: string | undefined = env.API_KEY?.trim();
  if (!apiKey) {
    throw new Error("API_KEY is missing.");
  }

  const config: GlmRuntimeConfig = {
    apiKey,
    baseUrl: env.BASE_URL?.trim() || DEFAULT_GLM_BASE_URL,
    modelName: env.MODEL?.trim() || DEFAULT_GLM_MODEL,
  };
  return config;
}

/**
 * Runner 생성자는 cmodelprovider, tracingDisabled 를 받는다 
 * modelprovider는 config를 받는데 config는 apikey baseurl
 */
export function createGlmRunner(config: GlmRuntimeConfig): AgentRunner & Runner {

  setDefaultOpenAIKey(config.apiKey);
  setOpenAIAPI("chat_completions");

  const runner: Runner = new Runner({
    modelProvider: createGlmModelProvider(config),
    tracingDisabled: true,
  });

  return runner as Runner & AgentRunner
  
}

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }
  // TODO: 구현이 필요합니다.
  return "";
}
