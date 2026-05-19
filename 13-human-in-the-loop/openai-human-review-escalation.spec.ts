import assert from "node:assert/strict";
import { test } from "node:test";

import {
  evaluateHumanReviewPolicy,
  formatHumanReviewEscalationResult,
  runOpenAiHumanReviewEscalation,
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  type SupportIssue,
} from "./openai-human-review-escalation.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

const SAFETY_ISSUE: SupportIssue = {
  id: "ticket-safety-1",
  customerTier: "enterprise",
  category: "safety",
  summary: "Battery case expanded after charging.",
  customerMessage: "The battery started smoking and the case looks swollen.",
  confidenceScore: 0.64,
  detectedRiskTerms: ["smoking", "swollen"],
};

test("evaluateHumanReviewPolicy escalates safety issues to a specialist", (): void => {
  const decision = evaluateHumanReviewPolicy(SAFETY_ISSUE);

  assert.equal(decision.requiresReview, true);
  assert.equal(decision.reviewerRole, "safety_specialist");
  assert.equal(decision.reasons.includes("safety_risk"), true);
  assert.equal(decision.reasons.includes("premium_customer"), true);
});

test("runOpenAiHumanReviewEscalation builds an auditable review request", async (): Promise<void> => {
  const runnerCalls: Array<string> = [];
  const runner: AgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "HumanReviewEscalationAgent");
      assert.match(String(input), /ticket-safety-1/);
      assert.match(String(input), /safety_specialist/);
      runnerCalls.push(String(input));
      return {
        finalOutput:
          "Pause automation, route to safety specialist, and ask for evidence before replying.",
      };
    },
  };

  const result = await runOpenAiHumanReviewEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    issue: SAFETY_ISSUE,
  });

  assert.equal(result.status, "review_requested");
  assert.equal(result.modelName, "test-model");
  assert.equal(result.reviewRequest?.reviewerRole, "safety_specialist");
  assert.match(result.reviewerRecommendation ?? "", /Pause automation/);
  assert.equal(runnerCalls.length, 1);
});

test("runOpenAiHumanReviewEscalation skips the model for routine issues", async (): Promise<void> => {
  const routineIssue: SupportIssue = {
    id: "ticket-routine-1",
    customerTier: "standard",
    category: "billing",
    summary: "Customer asks for invoice download link.",
    customerMessage: "Please send my last invoice again.",
    confidenceScore: 0.92,
    detectedRiskTerms: [],
  };
  const runner: AgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => {
      throw new Error("runner should not be called for routine issues");
    },
  };

  const result = await runOpenAiHumanReviewEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    issue: routineIssue,
  });

  assert.equal(result.status, "resolved_without_review");
  assert.equal(result.decision.reasons[0], "routine_resolution");
  assert.equal(result.reviewerRecommendation, undefined);
});

test("runOpenAiHumanReviewEscalation rejects empty reviewer output", async (): Promise<void> => {
  const runner: AgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "" }),
  };

  await assert.rejects(
    runOpenAiHumanReviewEscalation({
      runtimeConfig: TEST_CONFIG,
      runner,
      issue: SAFETY_ISSUE,
    }),
    /returned empty output/,
  );
});

test("formatHumanReviewEscalationResult summarizes the human review boundary", async (): Promise<void> => {
  const runner: AgentRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({
      finalOutput: "Escalate with safety checklist.",
    }),
  };
  const result = await runOpenAiHumanReviewEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    issue: SAFETY_ISSUE,
  });

  assert.match(formatHumanReviewEscalationResult(result), /requires/);
  assert.match(formatHumanReviewEscalationResult(result), /safety_specialist/);
  assert.match(formatHumanReviewEscalationResult(result), /Escalate/);
});
