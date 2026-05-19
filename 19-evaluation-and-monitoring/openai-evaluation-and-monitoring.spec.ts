/**
 * 이 파일을 읽는 법: 19장 Evaluation and Monitoring OpenAI 예제들을 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델 품질이 아니라 metric 계산, judge JSON 파싱, trajectory scorecard,
 * contract compliance lifecycle의 TypeScript 계약을 확인합니다. fake runner를 사용해
 * OpenAI Agents SDK wiring을 API 호출 없이 검증합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  runOpenAiResponseMetricsMonitor,
  type AgentRunner as MetricsRunner,
  type CodexOAuthRuntimeConfig as MetricsRuntimeConfig,
} from "./openai-response-metrics-monitor.ts";
import {
  parseJudgeOutput,
  runOpenAiLlmAsJudgeEvaluation,
  type AgentRunner as JudgeRunner,
  type CodexOAuthRuntimeConfig as JudgeRuntimeConfig,
  type RubricCriterion,
} from "./openai-llm-as-judge-evaluation.ts";
import {
  evaluateTrajectory,
  runOpenAiTrajectoryEvaluation,
  type AgentAction,
  type AgentRunner as TrajectoryRunner,
  type CodexOAuthRuntimeConfig as TrajectoryRuntimeConfig,
} from "./openai-trajectory-evaluation.ts";
import {
  runOpenAiContractComplianceMonitor,
  type AgentRunner as ContractRunner,
  type CodexOAuthRuntimeConfig as ContractRuntimeConfig,
  type TaskContract,
} from "./openai-contract-compliance-monitor.ts";

const TEST_CONFIG: MetricsRuntimeConfig &
  JudgeRuntimeConfig &
  TrajectoryRuntimeConfig &
  ContractRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiResponseMetricsMonitor records failed exact match with latency and token totals", async (): Promise<void> => {
  const runner: MetricsRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "EvaluationReportAgent");
      assert.match(String(input), /accuracyScore/);
      return {
        finalOutput: "응답 정확도는 낮지만 latency와 token 사용량은 기록되었습니다.",
      };
    },
  };

  const result = await runOpenAiResponseMetricsMonitor({
    runtimeConfig: TEST_CONFIG,
    runner,
    now: (() => {
      const values: Array<number> = [100, 145, 200, 260];
      return (): number => values.shift() ?? 260;
    })(),
    cases: [
      {
        id: "capital",
        prompt: "What is the capital of France?",
        expectedOutput: "Paris is the capital of France.",
        agentOutput: "The capital of France is Paris.",
      },
      {
        id: "joke",
        prompt: "Tell me a joke.",
        expectedOutput: "short joke",
        agentOutput: "short joke",
      },
    ],
  });

  assert.equal(result.report.samples[0].accuracyScore, 0);
  assert.equal(result.report.samples[1].accuracyScore, 1);
  assert.equal(result.report.summary.failedExactMatches, 1);
  assert.equal(result.report.summary.totalLatencyMs, 105);
  assert.ok(result.report.summary.totalInputTokens > 0);
  assert.ok(result.report.summary.totalOutputTokens > 0);
  assert.match(result.finalMessage, /latency/);
});

test("parseJudgeOutput parses valid judgment JSON and rejects empty or malformed output", (): void => {
  const parsed = parseJudgeOutput(
    JSON.stringify({
      overallScore: 4,
      rationale: "Clear and neutral enough.",
      detailedFeedback: [
        {
          criterion: "Clarity",
          score: 4,
          feedback: "Mostly clear.",
        },
      ],
      concerns: ["Needs source boundary."],
      recommendedAction: "Revise lightly.",
    }),
  );

  assert.equal(parsed.ok, true);
  assert.equal(parsed.value?.overallScore, 4);
  assert.equal(parseJudgeOutput("   ").ok, false);
  assert.equal(parseJudgeOutput("{not json").ok, false);
});

test("runOpenAiLlmAsJudgeEvaluation returns structured rubric judgment", async (): Promise<void> => {
  const criteria: Array<RubricCriterion> = [
    {
      name: "Clarity",
      description: "Question should be precise.",
      lowAnchor: "Ambiguous",
      highAnchor: "Precise",
    },
  ];
  const runner: JudgeRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "RubricJudgeAgent");
      assert.match(String(input), /Clarity/);
      return {
        finalOutput: JSON.stringify({
          overallScore: 5,
          rationale: "The question is precise.",
          detailedFeedback: [
            {
              criterion: "Clarity",
              score: 5,
              feedback: "The scope is explicit.",
            },
          ],
          concerns: [],
          recommendedAction: "Approve as is.",
        }),
      };
    },
  };

  const result = await runOpenAiLlmAsJudgeEvaluation({
    runtimeConfig: TEST_CONFIG,
    runner,
    criteria,
    surveyQuestion: "How clear is this policy?",
  });

  assert.equal(result.judgment.overallScore, 5);
  assert.equal(result.judgment.detailedFeedback[0].criterion, "Clarity");
});

test("evaluateTrajectory scores exact, in-order, any-order, precision, recall, and single-tool checks", (): void => {
  const expected: Array<AgentAction> = [
    { step: 1, toolName: "determine_intent" },
    { step: 2, toolName: "search_database" },
    { step: 3, toolName: "write_report" },
  ];
  const actual: Array<AgentAction> = [
    { step: 1, toolName: "determine_intent" },
    { step: 2, toolName: "search_database" },
    { step: 3, toolName: "extra_lookup" },
    { step: 4, toolName: "write_report" },
  ];

  assert.equal(evaluateTrajectory(expected, expected, "exact").passed, true);
  assert.equal(evaluateTrajectory(expected, actual, "exact").passed, false);
  assert.equal(evaluateTrajectory(expected, actual, "in_order").passed, true);
  assert.equal(evaluateTrajectory(expected, actual, "any_order").passed, true);
  assert.equal(evaluateTrajectory(expected, actual, "single_tool", "search_database").passed, true);
  assert.equal(evaluateTrajectory(expected, actual, "precision_recall").precision, 0.75);
  assert.equal(evaluateTrajectory(expected, actual, "precision_recall").recall, 1);
});

test("runOpenAiTrajectoryEvaluation summarizes a trajectory scorecard", async (): Promise<void> => {
  const runner: TrajectoryRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "TrajectoryEvaluationReportAgent");
      assert.match(String(input), /precision/);
      return { finalOutput: "Trajectory has extra steps but preserves required order." };
    },
  };

  const result = await runOpenAiTrajectoryEvaluation({
    runtimeConfig: TEST_CONFIG,
    runner,
    expectedActions: [
      { step: 1, toolName: "determine_intent" },
      { step: 2, toolName: "search_database" },
    ],
    actualActions: [
      { step: 1, toolName: "determine_intent" },
      { step: 2, toolName: "extra_lookup" },
      { step: 3, toolName: "search_database" },
    ],
  });

  assert.equal(result.scorecard.inOrder.passed, true);
  assert.equal(result.scorecard.exact.passed, false);
  assert.match(result.finalMessage, /extra steps/);
});

test("runOpenAiContractComplianceMonitor handles pass, negotiation, revision, and escalation paths", async (): Promise<void> => {
  const contract: TaskContract = {
    id: "report-contract",
    objective: "Create a market report.",
    requiredDeliverables: ["summary", "chart"],
    allowedDataSources: ["approved-dataset"],
    maxIterations: 2,
    qualityThreshold: 0.8,
  };
  const revisionRunner: ContractRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ContractRevisionAgent") {
        return { finalOutput: "Add the missing chart before submitting." };
      }

      return { finalOutput: "Escalate because required evidence is still missing." };
    },
  };

  const passed = await runOpenAiContractComplianceMonitor({
    runtimeConfig: TEST_CONFIG,
    contract,
    evidence: {
      deliverables: ["summary", "chart"],
      dataSources: ["approved-dataset"],
      qualityScore: 0.9,
    },
  });
  const negotiation = await runOpenAiContractComplianceMonitor({
    runtimeConfig: TEST_CONFIG,
    contract,
    evidence: {
      deliverables: ["summary", "chart"],
      dataSources: ["private-dataset"],
      qualityScore: 0.9,
    },
  });
  const revision = await runOpenAiContractComplianceMonitor({
    runtimeConfig: TEST_CONFIG,
    runner: revisionRunner,
    contract,
    evidence: {
      deliverables: ["summary"],
      dataSources: ["approved-dataset"],
      qualityScore: 0.7,
    },
  });

  assert.equal(passed.status, "compliant");
  assert.equal(negotiation.status, "negotiation_needed");
  assert.equal(negotiation.negotiationIssues[0].kind, "unapproved_data_source");
  assert.equal(revision.status, "escalated");
  assert.equal(revision.iterations.length, 2);
  assert.match(revision.finalMessage, /Escalate/);
});
