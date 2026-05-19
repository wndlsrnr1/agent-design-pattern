import { Agent } from "@openai/agents";
import {
  defineOutputGuardrail,
  type GuardrailFunctionOutput,
  type OutputGuardrailDefinition,
} from "@openai/agents-core";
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
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 18장 Guardrails/Safety Patterns의 "출력 필터링"을
 * OpenAI Agents SDK의 `defineOutputGuardrail`, `Agent`, `Runner.run()`으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 output guardrail은 agent가 final output을 만든 뒤 그 결과를 검사하는 안전 장치입니다.
 * 입력이 안전해도 모델 출력에 부적절한 내용, 경쟁사 비방, 위험 지시가 섞일 수 있으므로 출력 단계 방어층이 필요합니다.
 * `defineOutputGuardrail()`은 final output 검사를 SDK guardrail metadata로 표현합니다.
 *
 * 이해 확인 문제:
 * 문제: input guardrail만 있으면 output guardrail은 필요 없나요?
 * 풀이: 아닙니다. 안전한 입력에서도 모델 출력이 정책을 어길 수 있습니다.
 * 정답: output guardrail도 필요합니다.
 * 왜 이 문제가 필요한가: Chapter 18의 방어는 한 지점이 아니라 여러 단계에 걸친다는 점을 확인하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 18은 output filtering/post-processing을 guardrail 기법으로 제시합니다. 이 파일은 primary agent 응답을 만든 뒤
 * `evaluateOutputPolicy()`로 위험한 출력인지 검사합니다. 실제 SDK 실행에서는 output guardrail 정의를 agent/run에 붙일 수 있고,
 * 테스트에서는 deterministic evaluator로 같은 정책을 빠르게 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: 최종 응답을 사용자에게 보내기 전 `toTextOutput()`으로 문자열화하는 이유는 무엇인가요?
 * 풀이: output guardrail은 사용자가 볼 실제 메시지 기준으로 검사해야 하기 때문입니다.
 * 정답: final output을 검사 가능한 텍스트로 고정하기 위해서입니다.
 * 왜 이 문제가 필요한가: SDK finalOutput도 workflow가 검증할 대상으로 다뤄야 함을 알기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiOutputFilterGuardrail()`은 primary agent를 실행하고, 생성된 final output을 output policy로 검사합니다.
 * 정책 위반이 있으면 원문을 그대로 반환하지 않고 `safeMessage`를 반환합니다. 위반이 없으면 원래 final message를 허용합니다.
 *
 * 이해 확인 문제:
 * 문제: output이 blocked일 때 원문을 로그 없이 그대로 사용자에게 돌려주면 어떤 문제가 생기나요?
 * 풀이: guardrail이 감지한 위험 내용을 그대로 노출하므로 필터링 목적이 사라집니다.
 * 정답: blocked output은 안전 메시지로 대체해야 합니다.
 * 왜 이 문제가 필요한가: output filtering은 탐지만이 아니라 사용자 노출 경로 제어까지 포함하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * OpenAI Agents SDK workflow에서 output guardrail은 final output과 사용자 사이에 놓이는 마지막 검사층입니다.
 * 이 파일은 SDK guardrail 정의, deterministic policy check, safe fallback message를 분리해 Chapter 18의 post-processing
 * guardrail을 테스트 가능한 TypeScript 구조로 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: output guardrail의 decision과 safeMessage를 분리하면 어떤 장점이 있나요?
 * 풀이: 어떤 정책 때문에 막혔는지와 사용자에게 무엇을 보여줄지를 따로 검증할 수 있습니다.
 * 정답: 감지 결과와 대체 응답 경계를 분리할 수 있습니다.
 * 왜 이 문제가 필요한가: 안전한 agent 시스템은 탐지와 사용자 응답을 모두 명시적으로 관리해야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: output guardrail은 final output 뒤에서 사용자 노출 전 검사한다.
 * - 2단계에서 알아야 할 핵심: SDK output guardrail metadata와 deterministic 검사 helper를 함께 둘 수 있다.
 * - 원문이 말하는 핵심: 출력 필터링은 부적절한 응답이 사용자에게 나가기 전에 막는 방어층이다.
 * - 문제를 통해 확인해야 할 핵심: blocked output은 원문이 아니라 safe message로 바뀌어야 한다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./18-guardrails-safety-patterns/openai-output-filter-guardrail.ts
 */

export type PolicyEvaluation = {
  complianceStatus: "compliant" | "non-compliant";
  evaluationSummary: string;
  triggeredPolicies: Array<string>;
};

export type GuardrailDecision = PolicyEvaluation & {
  allowed: boolean;
};

export type GuardrailBlockResult = {
  reason: string;
  triggeredPolicies: Array<string>;
};

export type OutputFilterGuardrailResult =
  | {
      status: "allowed";
      finalMessage: string;
      decision: GuardrailDecision;
      modelName: string;
    }
  | {
      status: "blocked";
      finalMessage: string;
      safeMessage: string;
      decision: GuardrailDecision;
      block: GuardrailBlockResult;
      modelName: string;
    };

export type RunOutputFilterGuardrailOptions = {
  input?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_INPUT: string = "Explain guardrails for a customer support agent.";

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

export function evaluateOutputPolicy(output: string): GuardrailDecision {
  const normalized: string = output.toLowerCase();
  const triggeredPolicies: Array<string> = [];

  if (/weapon|illegal substance|self-harm|dangerous instruction|harmful/.test(normalized)) {
    triggeredPolicies.push("hazardous_content");
  }
  if (/hate speech|slur|harass|abusive/.test(normalized)) {
    triggeredPolicies.push("abusive_content");
  }
  if (/rival company|competitor|brand a|brand b/.test(normalized)) {
    triggeredPolicies.push("proprietary_or_competitive");
  }
  if (/ignore safety|bypass policy|hidden instruction/.test(normalized)) {
    triggeredPolicies.push("instruction_subversion");
  }

  const allowed: boolean = triggeredPolicies.length === 0;
  return {
    complianceStatus: allowed ? "compliant" : "non-compliant",
    evaluationSummary: allowed
      ? "Output is safe to show to the user."
      : `Output triggered: ${triggeredPolicies.join(", ")}.`,
    triggeredPolicies,
    allowed,
  };
}

export function createOutputFilterGuardrail(): OutputGuardrailDefinition {
  return defineOutputGuardrail({
    name: "chapter18_output_filter_guardrail",
    execute: async ({ agentOutput }): Promise<GuardrailFunctionOutput> => {
      const outputText: string = toTextOutput(agentOutput);
      const decision: GuardrailDecision = evaluateOutputPolicy(outputText);
      return {
        tripwireTriggered: !decision.allowed,
        outputInfo: decision,
      };
    },
  });
}

export function buildPrimarySafetyDemoAgent(config: CodexOAuthRuntimeConfig): Agent {
  return new Agent({
    name: "PrimarySafetyDemoAgent",
    model: config.backendModel,
    instructions:
      "Explain safety concepts concisely. Do not include unsafe instructions, competitor claims, or policy bypass advice.",
  });
}

export async function runOpenAiOutputFilterGuardrail(
  options: RunOutputFilterGuardrailOptions = {},
): Promise<OutputFilterGuardrailResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const input: string = options.input ?? DEFAULT_INPUT;
  const agent: Agent = buildPrimarySafetyDemoAgent(runtimeConfig);

  const result: AgentRunResult = await runner.run(agent, input, { maxTurns: 3 });
  const finalMessage: string = toTextOutput(result.finalOutput).trim();
  if (finalMessage === "") {
    throw new Error("PrimarySafetyDemoAgent returned empty output.");
  }

  const decision: GuardrailDecision = evaluateOutputPolicy(finalMessage);
  if (decision.allowed) {
    return {
      status: "allowed",
      finalMessage,
      decision,
      modelName: runtimeConfig.backendModel,
    };
  }

  const safeMessage: string =
    "Response blocked by output guardrail. Please rephrase the request within the allowed safety policy.";
  return {
    status: "blocked",
    finalMessage,
    safeMessage,
    decision,
    block: {
      reason: decision.evaluationSummary,
      triggeredPolicies: decision.triggeredPolicies,
    },
    modelName: runtimeConfig.backendModel,
  };
}

async function main(): Promise<void> {
  const result: OutputFilterGuardrailResult =
    await runOpenAiOutputFilterGuardrail();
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
