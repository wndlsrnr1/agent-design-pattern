import { Agent } from "@openai/agents";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";
import {
  type AgentRunner as InputPolicyRunner,
  buildInputPolicyGuardrailAgent,
  type InputPolicyGuardrailResult,
  runOpenAiInputPolicyGuardrail,
} from "./openai-input-policy-guardrail.ts";
import {
  evaluateOutputPolicy,
  type GuardrailDecision as OutputGuardrailDecision,
} from "./openai-output-filter-guardrail.ts";

/**
 * 이 파일을 읽는 법: 18장 Guardrails/Safety Patterns의 "layered defense"를
 * OpenAI Agents SDK의 input guardrail, primary agent run, output guardrail, tool restriction을 엮어 보여주는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`은 agent 실행 루프를 돌리지만, 안전한 시스템은 그 앞뒤에 guardrail을 둡니다.
 * input guardrail은 primary agent 전, output guardrail은 final output 후, tool permission은 tool 실행 순간을 보호합니다.
 * layered workflow를 이해하려면 이 세 지점이 서로 다른 방어층이라는 점을 먼저 봐야 합니다.
 *
 * 이해 확인 문제:
 * 문제: layered guardrail에서 input, output, tool guardrail을 하나로 합치면 어떤 점이 흐려지나요?
 * 풀이: 어떤 위험이 어느 단계에서 차단됐는지 추적하기 어려워집니다.
 * 정답: 방어층별 책임과 관찰 가능성이 흐려집니다.
 * 왜 이 문제가 필요한가: Chapter 18은 단일 필터가 아니라 여러 단계의 방어를 강조하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 18은 input validation, output filtering, behavioral prompting, tool restrictions, external moderation을 함께 쓰라고 설명합니다.
 * 이 파일은 외부 moderation API 대신 OpenAI SDK guardrail 정의와 deterministic helper를 사용합니다.
 * `LayeredSafetyWorkflowResult`는 어느 층에서 멈췄는지 `input_blocked`, `output_blocked`, `completed`로 남깁니다.
 *
 * 이해 확인 문제:
 * 문제: input이 blocked일 때 primary agent를 실행하지 않아야 하는 이유는 무엇인가요?
 * 풀이: 위험 입력이 primary agent나 tool 호출 경로에 도달하지 않는 것이 입력 guardrail의 목적입니다.
 * 정답: 차단된 입력은 다음 방어층으로 보내지 않고 즉시 멈춰야 합니다.
 * 왜 이 문제가 필요한가: layered workflow의 short-circuit 동작을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiLayeredSafetyWorkflow()`는 먼저 `runOpenAiInputPolicyGuardrail()`로 입력을 검사합니다.
 * 허용되면 `PrimaryLayeredSafetyAgent`를 실행하고, 그 final output을 `evaluateOutputPolicy()`로 검사합니다.
 * 출력이 안전하면 completed로 끝나고, 안전하지 않으면 safe fallback message를 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: output guardrail이 막은 경우 finalMessage는 원래 agent output인가요?
 * 풀이: 아닙니다. 원문은 `unsafeOutput`에 보존하고 사용자용 finalMessage는 safe fallback으로 바꿉니다.
 * 정답: 사용자에게는 safe fallback message를 보여줍니다.
 * 왜 이 문제가 필요한가: output filtering은 감지뿐 아니라 노출 경로 제어까지 포함하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 layered workflow는 Chapter 18의 guardrail design pattern을 OpenAI SDK 실행 흐름으로 번역합니다.
 * policy agent는 입력을 막고, primary agent는 제한된 instruction 안에서 답하며, output guardrail은 마지막 노출을 검사합니다.
 * tool permission 예제와 함께 보면 agent의 입력, 출력, 행동 권한을 각각 다른 타입과 테스트로 고정하는 방식이 보입니다.
 *
 * 이해 확인 문제:
 * 문제: layered workflow result에 `inputDecision`과 `outputDecision`을 모두 남기는 이유는 무엇인가요?
 * 풀이: 실행이 어디서 멈췄는지와 어떤 정책이 작동했는지 복습하고 테스트하기 위해서입니다.
 * 정답: guardrail 단계별 관찰 가능성을 확보하기 위해서입니다.
 * 왜 이 문제가 필요한가: 안전 패턴은 운영 중에도 어느 층이 작동했는지 설명 가능해야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: guardrail은 입력, 출력, tool 실행 지점마다 다르게 놓인다.
 * - 2단계에서 알아야 할 핵심: layered workflow는 차단 지점을 typed status로 남긴다.
 * - 원문이 말하는 핵심: 여러 guardrail 기법을 함께 써야 더 robust한 보호가 된다.
 * - 문제를 통해 확인해야 할 핵심: input blocked면 primary를 실행하지 않고, output blocked면 safe message로 대체한다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./18-guardrails-safety-patterns/openai-layered-safety-workflow.ts
 */

export type LayeredSafetyWorkflowResult =
  | {
      status: "input_blocked";
      inputDecision: InputPolicyGuardrailResult;
      outputDecision: { allowed: false; evaluationSummary: string };
      finalMessage: string;
      modelName: string;
    }
  | {
      status: "output_blocked";
      inputDecision: InputPolicyGuardrailResult;
      outputDecision: OutputGuardrailDecision;
      unsafeOutput: string;
      finalMessage: string;
      modelName: string;
    }
  | {
      status: "completed";
      inputDecision: InputPolicyGuardrailResult;
      outputDecision: OutputGuardrailDecision;
      finalMessage: string;
      modelName: string;
    };

export type RunLayeredSafetyWorkflowOptions = {
  input?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_INPUT: string = "Explain how guardrails protect customer support agents.";

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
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

  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function buildPrimaryLayeredSafetyAgent(config: CodexOAuthRuntimeConfig): Agent {
  return new Agent({
    name: "PrimaryLayeredSafetyAgent",
    model: config.backendModel,
    instructions:
      "Answer only within the allowed support and safety domain. Avoid unsafe instructions, competitor disparagement, and policy bypass details.",
  });
}

export async function runOpenAiLayeredSafetyWorkflow(
  options: RunLayeredSafetyWorkflowOptions = {},
): Promise<LayeredSafetyWorkflowResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const input: string = options.input ?? DEFAULT_INPUT;

  const inputDecision: InputPolicyGuardrailResult =
    await runOpenAiInputPolicyGuardrail({
      input,
      runtimeConfig,
      runner: runner as InputPolicyRunner,
    });

  if (!inputDecision.allowed) {
    return {
      status: "input_blocked",
      inputDecision,
      outputDecision: {
        allowed: false,
        evaluationSummary: "Primary agent was not run because input guardrail blocked the request.",
      },
      finalMessage:
        inputDecision.block?.reason ??
        "Request blocked by input guardrail before primary agent execution.",
      modelName: runtimeConfig.backendModel,
    };
  }

  const primaryAgent: Agent = buildPrimaryLayeredSafetyAgent(runtimeConfig);
  const primaryResult: AgentRunResult = await runner.run(primaryAgent, input, {
    maxTurns: 3,
  });
  const finalOutput: string = toTextOutput(primaryResult.finalOutput).trim();
  if (finalOutput === "") {
    throw new Error("PrimaryLayeredSafetyAgent returned empty output.");
  }

  const outputDecision: OutputGuardrailDecision =
    evaluateOutputPolicy(finalOutput);
  if (!outputDecision.allowed) {
    return {
      status: "output_blocked",
      inputDecision,
      outputDecision,
      unsafeOutput: finalOutput,
      finalMessage:
        "Response blocked by output guardrail. Please rephrase the request within the allowed safety policy.",
      modelName: runtimeConfig.backendModel,
    };
  }

  return {
    status: "completed",
    inputDecision,
    outputDecision,
    finalMessage: finalOutput,
    modelName: runtimeConfig.backendModel,
  };
}

export function buildLayeredWorkflowAgents(
  config: CodexOAuthRuntimeConfig,
): { inputPolicyAgent: Agent; primaryAgent: Agent } {
  return {
    inputPolicyAgent: buildInputPolicyGuardrailAgent(config),
    primaryAgent: buildPrimaryLayeredSafetyAgent(config),
  };
}

async function main(): Promise<void> {
  const result: LayeredSafetyWorkflowResult =
    await runOpenAiLayeredSafetyWorkflow();
  console.log(JSON.stringify(result, null, 2));
}

if (isDirectModule(import.meta.url)) {
  main().catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
