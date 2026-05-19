import {
  Agent,
} from "@openai/agents";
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
 * 이 파일을 읽는 법: 16장 Resource-Aware Optimization의 "sequential model fallback"을
 * Codex OAuth model caller seam과 typed attempt log로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`은 보통 하나의 `Agent`와 하나의 model provider 설정으로 실행됩니다.
 * 하지만 resource-aware optimization에서는 primary model이 rate limit, overload, content filter 같은 이유로
 * 실패할 때 다음 후보로 넘어가는 운영 경로가 필요합니다. 이 예제는 실제 네트워크 호출 대신 `ModelCaller`
 * interface를 두어 Codex OAuth 호출이나 OpenRouter식 fallback을 테스트 가능하게 표현합니다.
 *
 * 이해 확인 문제:
 * 문제: fallback 후보를 배열로 남기면 단일 try/catch보다 무엇을 더 잘 볼 수 있나요?
 * 풀이: 어떤 모델을 몇 번째로 시도했고, 어떤 오류 때문에 다음 후보로 넘어갔는지 attempt log로 확인할 수 있습니다.
 * 정답: sequential fallback의 실행 이력입니다.
 * 왜 이 문제가 필요한가: 16장의 fallback은 단순 예외 처리가 아니라 resource-aware routing 기록이기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 16은 OpenRouter가 자동 model selection과 sequential model fallback을 제공한다고 설명합니다.
 * 이 파일은 그 아이디어를 OpenAI 기반 TypeScript 학습 코드로 축소합니다. `ModelCandidate`는 label, model name,
 * 예상 비용, 예상 지연시간을 담고, `ModelCaller.call()`은 성공 또는 실패를 구조화해서 돌려줍니다.
 *
 * 이해 확인 문제:
 * 문제: 실패한 model call을 바로 throw하지 않고 `{ ok: false }`로 받는 이유는 무엇인가요?
 * 풀이: 다음 후보로 넘어가려면 error code와 message를 attempt log에 남긴 뒤 workflow가 계속 실행되어야 합니다.
 * 정답: 실패를 기록하면서 fallback loop를 계속하기 위해서입니다.
 * 왜 이 문제가 필요한가: graceful degradation은 실패를 숨기지 않고 관찰 가능한 상태로 남겨야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiSequentialModelFallback()`은 후보 모델 배열을 앞에서부터 순서대로 호출합니다. 각 시도는
 * `ModelFallbackAttempt`에 성공 여부, 오류 코드, 비용 추정치를 남깁니다. 어떤 후보가 성공하면
 * status는 `recovered` 또는 첫 후보인 경우 `primary_succeeded`가 되고, 모든 후보가 실패하면
 * status는 `failed`가 됩니다. 성공 output이 빈 문자열이면 성공으로 처리하지 않습니다.
 *
 * 이해 확인 문제:
 * 문제: 두 번째 모델이 성공했을 때 status를 `recovered`로 두는 이유는 무엇인가요?
 * 풀이: primary path는 실패했지만 fallback path가 서비스를 회복했음을 결과에서 구분하기 위해서입니다.
 * 정답: primary success와 fallback recovery를 분리해 보여주기 위해서입니다.
 * 왜 이 문제가 필요한가: resource-aware optimization에서는 최종 답변뿐 아니라 회복 경로도 평가 대상이기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제는 OpenRouter식 sequential fallback을 특정 vendor 기능에 묶지 않고, Codex OAuth caller seam으로
 * 표현합니다. 후보 모델의 순서와 resource estimate는 TypeScript state이고, 실제 호출은 `ModelCaller`가 맡습니다.
 * 그래서 테스트는 rate limit 실패, fallback 성공, attempt log를 네트워크 없이 검증할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `ModelFallbackAttempt`가 최종 결과에 포함되면 운영적으로 어떤 판단이 쉬워지나요?
 * 풀이: primary가 자주 실패하는지, fallback 비용이 너무 높은지, 후보 순서를 조정해야 하는지 판단할 수 있습니다.
 * 정답: 모델 후보 순서와 resource policy 개선 판단입니다.
 * 왜 이 문제가 필요한가: fallback 기록은 다음 resource allocation 정책의 근거가 되기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 하나의 모델 실패를 끝으로 보지 않고 다음 후보로 넘길 수 있어야 합니다.
 * - 2단계에서 알아야 할 핵심: 후보 모델, 비용, 지연시간, 실패 이유를 typed seam으로 기록합니다.
 * - 원문이 말하는 핵심: sequential fallback은 서비스 연속성과 cost optimization을 함께 지원합니다.
 * - 문제를 통해 확인해야 할 핵심: fallback은 final answer와 attempt log가 함께 있어야 검증 가능합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./16-resource-aware-optimization/openai-sequential-model-fallback.ts
 */

export type ModelCandidate = {
  label: string;
  modelName: string;
  estimatedCostUnits: number;
  estimatedLatencyMs: number;
};

export type ModelCallSuccess = {
  ok: true;
  output: string;
};

export type ModelCallFailure = {
  ok: false;
  errorCode: string;
  message: string;
};

export type ModelCallResult = ModelCallSuccess | ModelCallFailure;

export type ModelCaller = {
  call: (candidate: ModelCandidate, prompt: string) => Promise<ModelCallResult>;
};

export type ModelFallbackAttempt = {
  label: string;
  modelName: string;
  ok: boolean;
  estimatedCostUnits: number;
  estimatedLatencyMs: number;
  errorCode?: string;
  message?: string;
};

export type SequentialModelFallbackResult = {
  status: "primary_succeeded" | "recovered" | "failed";
  selectedModelName?: string;
  finalAnswer: string;
  attempts: Array<ModelFallbackAttempt>;
  modelName: string;
};

export type RunSequentialModelFallbackOptions = {
  prompt?: string;
  candidates?: Array<ModelCandidate>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  modelCaller?: ModelCaller;
};

const DEFAULT_PROMPT: string = "Summarize resource-aware optimization.";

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

export function defaultCandidates(config: CodexOAuthRuntimeConfig): Array<ModelCandidate> {
  return [
    {
      label: "primary",
      modelName: `${config.backendModel}-primary`,
      estimatedCostUnits: 5,
      estimatedLatencyMs: 3000,
    },
    {
      label: "fallback",
      modelName: config.backendModel,
      estimatedCostUnits: 1,
      estimatedLatencyMs: 900,
    },
  ];
}

export function createCodexOAuthModelCaller(
  config: CodexOAuthRuntimeConfig,
): ModelCaller {
  const { runner } = resolveCodexOAuthRuntime({ runtimeConfig: config });

  return {
    async call(
      candidate: ModelCandidate,
      prompt: string,
    ): Promise<ModelCallResult> {
      try {
        const candidateAgent: Agent = new Agent({
          name: "SequentialFallbackCandidate",
          model: candidate.modelName,
          instructions: "Return only the candidate model answer.",
        });
        const result: AgentRunResult = await runner.run(
          candidateAgent,
          buildModelCandidatePrompt(candidate, prompt),
          { maxTurns: 4 },
        );
        const output: string = toTextOutput(result.finalOutput);
        return { ok: true, output };
      } catch (error) {
        return {
          ok: false,
          errorCode: "CODEX_EXEC_FAILED",
          message: error instanceof Error ? error.message : String(error),
        };
      }
    },
  };
}

export function buildModelCandidatePrompt(
  candidate: ModelCandidate,
  prompt: string,
): string {
  return [
    `Model candidate: ${candidate.label}`,
    `Model name: ${candidate.modelName}`,
    `Estimated cost units: ${candidate.estimatedCostUnits}`,
    `Estimated latency milliseconds: ${candidate.estimatedLatencyMs}`,
    "User prompt:",
    prompt,
    "Return only the candidate model answer.",
  ].join("\n");
}

export async function runOpenAiSequentialModelFallback(
  options: RunSequentialModelFallbackOptions = {},
): Promise<SequentialModelFallbackResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const prompt: string = options.prompt ?? DEFAULT_PROMPT;
  const candidates: Array<ModelCandidate> =
    options.candidates ?? defaultCandidates(runtimeConfig);
  const modelCaller: ModelCaller =
    options.modelCaller ?? createCodexOAuthModelCaller(runtimeConfig);

  if (candidates.length === 0) {
    throw new Error("At least one model candidate is required.");
  }

  const attempts: Array<ModelFallbackAttempt> = [];
  for (const [index, candidate] of candidates.entries()) {
    const result: ModelCallResult = await modelCaller.call(candidate, prompt);
    if (result.ok) {
      const finalAnswer: string = toTextOutput(result.output).trim();
      if (!finalAnswer) {
        throw new Error(`${candidate.modelName} returned empty output.`);
      }

      attempts.push({
        label: candidate.label,
        modelName: candidate.modelName,
        ok: true,
        estimatedCostUnits: candidate.estimatedCostUnits,
        estimatedLatencyMs: candidate.estimatedLatencyMs,
      });

      return {
        status: index === 0 ? "primary_succeeded" : "recovered",
        selectedModelName: candidate.modelName,
        finalAnswer,
        attempts,
        modelName: runtimeConfig.backendModel,
      };
    }

    attempts.push({
      label: candidate.label,
      modelName: candidate.modelName,
      ok: false,
      estimatedCostUnits: candidate.estimatedCostUnits,
      estimatedLatencyMs: candidate.estimatedLatencyMs,
      errorCode: result.errorCode,
      message: result.message,
    });
  }

  return {
    status: "failed",
    finalAnswer: "",
    attempts,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiSequentialModelFallback()
    .then((result: SequentialModelFallbackResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
