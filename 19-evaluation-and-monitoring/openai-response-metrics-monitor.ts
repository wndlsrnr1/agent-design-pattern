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
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 19장 Evaluation and Monitoring의 "정확도, latency, token usage" 관찰을
 * OpenAI Agents SDK의 `Runner.run()` 보고서 생성 단계와 TypeScript metric 수집 state로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Agent`는 평가 보고서를 작성하는 역할을 맡을 수 있지만, latency나 token 사용량 같은
 * 운영 지표는 모델이 자동으로 신뢰성 있게 계산해 주는 값이 아닙니다. 이 예제는 local TypeScript workflow가
 * 응답 case를 실행한 뒤 metric sample을 만들고, `Runner.run()`은 그 구조화된 sample을 읽기 쉬운 최종 설명으로
 * 바꾸는 데만 사용합니다.
 *
 * 이해 확인 문제:
 * 문제: latency와 token count를 agent의 자연어 답변에서만 추정하면 왜 위험한가요?
 * 풀이: 운영 지표는 보고서의 근거가 되어야 하므로, workflow가 구조화된 숫자로 보관해야 테스트와 추적이 가능합니다.
 * 정답: metric evidence가 사라져 monitoring report를 검증하기 어렵습니다.
 * 왜 이 문제가 필요한가: 19장의 monitoring은 모델 의견이 아니라 지속적으로 관찰 가능한 지표 수집을 다룹니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 19는 exact-match accuracy가 semantic equivalence를 놓칠 수 있고, latency와 token usage는 비용과
 * 사용자 경험을 판단하는 신호라고 설명합니다. 이 파일은 그 한계를 일부러 드러냅니다. 같은 뜻의 문장이라도
 * strict normalized string이 다르면 `accuracyScore`는 0이 되고, 그 결과와 latency/token estimate가 함께 report에 남습니다.
 *
 * 이해 확인 문제:
 * 문제: "The capital of France is Paris."와 "Paris is the capital of France."가 같은 뜻이어도 이 파일의 exact match는 몇 점인가요?
 * 풀이: normalized string 비교라서 단어 순서가 다르면 문자열이 같지 않습니다.
 * 정답: 0점입니다.
 * 왜 이 문제가 필요한가: 단순 automated metric의 장점과 한계를 동시에 이해해야 LLM-as-a-Judge 같은 다음 예제가 필요해집니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiResponseMetricsMonitor()`는 evaluation case마다 시작/종료 시간을 기록하고, prompt와 output의 단어 수를
 * token estimate로 누적합니다. `buildMonitoringReport()`는 sample들을 summary로 압축하고,
 * `EvaluationReportAgent`는 이 JSON report를 받아 운영자가 읽을 수 있는 설명을 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: 이 파일에서 `MonitoringReport`가 필요한 이유는 무엇인가요?
 * 풀이: 개별 sample과 전체 summary를 분리해 테스트, CLI 출력, agent 보고서 입력에 같은 근거를 쓰기 위해서입니다.
 * 정답: metric evidence를 한 계약으로 고정하기 위해서입니다.
 * 왜 이 문제가 필요한가: monitoring workflow는 최종 문장보다 중간 지표 state가 더 중요한 경우가 많기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Evaluation and Monitoring을 OpenAI Agents SDK로 옮기면, metric 수집은 TypeScript가 담당하고 설명 생성은 agent가
 * 담당하는 구조가 됩니다. 이렇게 나누면 fake runner로 API 없이 보고서 생성 경계를 테스트할 수 있고, 실제 실행에서는
 * 같은 report를 운영 로그나 dashboard로 보낼 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `Runner.run()` 전에 report JSON을 만드는 구조는 어떤 테스트 이점을 주나요?
 * 풀이: 모델 호출 없이도 accuracy, latency, token summary가 올바른지 먼저 검증할 수 있습니다.
 * 정답: monitoring의 수치 계약과 agent 설명 생성을 분리해서 검증할 수 있습니다.
 * 왜 이 문제가 필요한가: 19장의 평가는 비결정적 모델 품질보다 관찰 가능한 증거 흐름을 먼저 세워야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent`는 보고서를 설명하고, metric state는 workflow가 만든다.
 * - 2단계에서 알아야 할 핵심: exact match는 단순하고 빠르지만 semantic equivalence를 놓칠 수 있다.
 * - 원문이 말하는 핵심: latency와 token usage는 agent 운영 평가의 핵심 지표다.
 * - 문제를 통해 확인해야 할 핵심: report JSON이 있어야 monitoring을 테스트하고 재사용할 수 있다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./19-evaluation-and-monitoring/openai-response-metrics-monitor.ts
 */

const DEFAULT_CASES: Array<ResponseEvaluationCase> = [
  {
    id: "capital",
    prompt: "What is the capital of France?",
    expectedOutput: "Paris is the capital of France.",
    agentOutput: "The capital of France is Paris.",
  },
  {
    id: "support",
    prompt: "Summarize the refund status.",
    expectedOutput: "The refund is approved.",
    agentOutput: "The refund is approved.",
  },
];

/** evaluation dataset의 한 행입니다. */
export type ResponseEvaluationCase = {
  id: string;
  prompt: string;
  expectedOutput: string;
  agentOutput: string;
};

/** 운영 monitoring report를 구성하는 관찰 단위입니다. */
export type MetricSample = {
  caseId: string;
  accuracyScore: number;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
};

/** token과 latency를 전체 case 기준으로 합산한 값입니다. */
export type MonitoringSummary = {
  totalCases: number;
  failedExactMatches: number;
  averageAccuracy: number;
  totalLatencyMs: number;
  totalInputTokens: number;
  totalOutputTokens: number;
};

/** 개별 sample과 summary를 함께 담는 monitoring evidence입니다. */
export type MonitoringReport = {
  samples: Array<MetricSample>;
  summary: MonitoringSummary;
};

export type ResponseMetricsMonitorResult = {
  report: MonitoringReport;
  finalMessage: string;
  modelName: string;
};

export type RunResponseMetricsMonitorOptions = {
  cases?: Array<ResponseEvaluationCase>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  now?: () => number;
};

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

export function evaluateResponseAccuracy(
  agentOutput: string,
  expectedOutput: string,
): number {
  const normalizedAgentOutput: string = agentOutput.trim().toLowerCase();
  const normalizedExpectedOutput: string = expectedOutput.trim().toLowerCase();
  return normalizedAgentOutput === normalizedExpectedOutput ? 1 : 0;
}

export function estimateTokens(text: string): number {
  const trimmedText: string = text.trim();
  if (!trimmedText) {
    return 0;
  }

  return trimmedText.split(/\s+/u).length;
}

export function buildMonitoringReport(
  samples: Array<MetricSample>,
): MonitoringReport {
  const totalAccuracy: number = samples.reduce(
    (sum, sample): number => sum + sample.accuracyScore,
    0,
  );
  const totalLatencyMs: number = samples.reduce(
    (sum, sample): number => sum + sample.latencyMs,
    0,
  );
  const totalInputTokens: number = samples.reduce(
    (sum, sample): number => sum + sample.inputTokens,
    0,
  );
  const totalOutputTokens: number = samples.reduce(
    (sum, sample): number => sum + sample.outputTokens,
    0,
  );

  return {
    samples,
    summary: {
      totalCases: samples.length,
      failedExactMatches: samples.filter(
        (sample): boolean => sample.accuracyScore === 0,
      ).length,
      averageAccuracy: samples.length === 0 ? 0 : totalAccuracy / samples.length,
      totalLatencyMs,
      totalInputTokens,
      totalOutputTokens,
    },
  };
}

export function buildEvaluationReportPrompt(report: MonitoringReport): string {
  return [
    "Summarize this agent evaluation monitoring report.",
    "Explain failed exact matches, latency, and token usage concisely.",
    JSON.stringify(report, null, 2),
  ].join("\n\n");
}

export async function runOpenAiResponseMetricsMonitor(
  options: RunResponseMetricsMonitorOptions = {},
): Promise<ResponseMetricsMonitorResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const now: () => number = options.now ?? Date.now;
  const cases: Array<ResponseEvaluationCase> = options.cases ?? DEFAULT_CASES;

  const samples: Array<MetricSample> = cases.map(
    (evaluationCase): MetricSample => {
      const startedAt: number = now();
      const accuracyScore: number = evaluateResponseAccuracy(
        evaluationCase.agentOutput,
        evaluationCase.expectedOutput,
      );
      const endedAt: number = now();

      return {
        caseId: evaluationCase.id,
        accuracyScore,
        latencyMs: endedAt - startedAt,
        inputTokens: estimateTokens(evaluationCase.prompt),
        outputTokens: estimateTokens(evaluationCase.agentOutput),
      };
    },
  );

  const report: MonitoringReport = buildMonitoringReport(samples);
  const agent: Agent = new Agent({
    name: "EvaluationReportAgent",
    instructions:
      "Explain structured evaluation metrics for an agent operations review.",
    model: runtimeConfig.backendModel,
  });
  const result: AgentRunResult = await runner.run(
    agent,
    buildEvaluationReportPrompt(report),
    { maxTurns: 2 },
  );
  const finalMessage: string = toTextOutput(result.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("EvaluationReportAgent returned empty output.");
  }

  return {
    report,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiResponseMetricsMonitor()
    .then((result: ResponseMetricsMonitorResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
