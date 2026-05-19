import { Agent } from "@openai/agents";
import {
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * OpenAi Agents SDK 결과에서 핵심 출력(finalOutput)을 안전하게 추출합니다.
 */

export async function run(): Promise<{ biology: unknown; chemistry: unknown }> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime();

  const biologyAgent: Agent = new Agent({
    name: "BiologyExpert",
    model: config.backendModel,
    instructions:
      "You are a biology expert. Summarize CRISPR technology in one sentence.",
  });

  const chemistryAgent: Agent = new Agent({
    name: "ChemistryExpert",
    model: config.backendModel,
    instructions:
      "You are a chemistry expert. Summarize solid-state batteries in one sentence.",
  });

  const [biologyResult, chemistryResult] = await Promise.all([
    runner.run(biologyAgent, "Provide your summary.", { maxTurns: 3 }),
    runner.run(chemistryAgent, "Provide your summary.", { maxTurns: 3 }),
  ]);
  const biologySummary: unknown = biologyResult.finalOutput;
  const chemistrySummary: unknown = chemistryResult.finalOutput;

  console.log(biologySummary);
  console.log(chemistrySummary);

  return {
    biology: biologySummary,
    chemistry: chemistrySummary,
  };
}

const isNodeTestContext: boolean = process.env.NODE_TEST_CONTEXT !== undefined;
if (!isNodeTestContext) {
  void run()
    .then((result: { biology: unknown; chemistry: unknown }): void => {
      console.log(result);
    })
    .catch((error: unknown): void => {
      const message: string = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
