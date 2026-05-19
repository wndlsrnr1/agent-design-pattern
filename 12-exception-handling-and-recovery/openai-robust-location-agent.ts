/**
 * Google ADK의 Agent, SequentialAgent 예제를 OpenAI Agents SDK 구조로 옮긴 파일입니다.
 *
 * 원본 구조:
 * primary_handler -> fallback_handler -> response_agent
 *
 * OpenAI Agents SDK에는 ADK SequentialAgent와 같은 wrapper가 없으므로, 세 Agent 정의를 보존하고
 * Runner.run()을 같은 순서로 호출해 순차 흐름을 명시합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./12-exception-handling-and-recovery/openai-robust-location-agent.ts
 */
import { Agent, tool, type FunctionTool } from "@openai/agents";
import {
  type AgentRunner,
  type CodexOAuthRuntime,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";
import { z } from "zod";

const { runtimeConfig, runner }: CodexOAuthRuntime =
  resolveRobustLocationRuntime();

const locationToolParameters = z.object({});

export type RobustLocationRuntimeOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  env?: NodeJS.ProcessEnv;
};

/**
 * 12장 예제의 Codex OAuth 설정 사용 지점입니다.
 *
 * 이 파일에서는 backend URL, model, OAuth auth file, timeout을 직접 조립하지 않습니다.
 * 설정만 필요하면 `resolveCodexOAuthRuntimeConfig()`에서 받고, 모델 실행까지 필요하면
 * 같은 설정을 `resolveCodexOAuthRuntime()`에 넘겨 runner를 함께 받습니다.
 */
function resolveRobustLocationRuntime(
  options: RobustLocationRuntimeOptions = {},
): CodexOAuthRuntime {
  const runtimeConfig: CodexOAuthRuntimeConfig =
    resolveCodexOAuthRuntimeConfig(options);

  return resolveCodexOAuthRuntime({
    runtimeConfig,
    runner: options.runner,
  });
}
const precise_location_info_tool: FunctionTool<
  unknown,
  typeof locationToolParameters,
  string
> = tool({
  name: "precise_location_info_tool",
  description: "Provides precise location information for the user.",
  parameters: locationToolParameters,
  execute: async (): Promise<string> => "Precise location lookup failed.",
});

const fallbackLocationResult: string = "General area information for Seoul.";

const general_area_info_tool: FunctionTool<
  unknown,
  typeof locationToolParameters,
  string
> = tool({
  name: "get_general_area_info",
  description:
    "Provides general area information when precise location lookup fails.",
  parameters: locationToolParameters,
  execute: async (): Promise<string> => fallbackLocationResult,
});
// Tries the primary tool. Its focus is narrow and clear.
// 이 에이전트는 정확한 위치를 찾아주는 툴을 사용해서 정확한 위치를 찾아주는 역할을 한다.
const primaryAgent: Agent = new Agent({
  name: "primary_agent",
  model: runtimeConfig.backendModel,
  instructions: `
  You are a helpful assistant who can provide information about the user's location.

  `,
  tools: [precise_location_info_tool],
});

// Acts as the fallback handler. Checking state to decide its action.

const fallbackAgent: Agent = new Agent({
  name: "fallback_agent",
  model: runtimeConfig.backendModel,
  instructions: `
  Check if the primary location lookup failed by looking at state ['primary_location_failed']
  - If it is True, extract the city from the user's original query and use the get_general_area_info tool
  - If it is False, do nothing
  `,
  tools: [general_area_info_tool],
});

// Agent3: Present the final result from the state.
const response_agent: Agent = new Agent({
  name: "response_agent",
  model: runtimeConfig.backendModel,
  instructions: `
  Review the location information stored in state ["location_result"].
  Present this information clearly and concisely to the user.
  If state["location_result"] does not exist or is empty, apologize that you could not retrieve the location
  `,
  tools: [],
});

// The sequential Agent ensures the handlers run in guaranteed order

const userQuery: string = "Where am I in Seoul?";

console.log(`Model: ${runtimeConfig.backendModel}`);

console.log("========[robust-location] request:primary======");
const result1 = await runner.run(primaryAgent, userQuery, { maxTurns: 4 });
console.log(result1.finalOutput);

console.log("==========[robust-location] request:fallback=======");
const result2 = await runner.run(fallbackAgent, userQuery, { maxTurns: 4 });
console.log(fallbackLocationResult);
console.log(result2.finalOutput);

console.log("==========[robust-location] request:response=========");
const result3 = await runner.run(response_agent, userQuery, { maxTurns: 4 });
console.log(result3.finalOutput);
