import { Agent } from "@openai/agents";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

export type SupportIssue = {
  id: string;
  customerTier: "standard" | "premium" | "enterprise";
  category: "billing" | "account" | "safety" | "technical";
  summary: string;
  customerMessage: string;
  confidenceScore: number;
  detectedRiskTerms: Array<string>;
};

export type HumanReviewReason =
  | "safety_risk"
  | "low_confidence"
  | "premium_customer"
  | "routine_resolution";

export type ReviewPolicyDecision = {
  requiresReview: boolean;
  reasons: Array<HumanReviewReason>;
  reviewerRole: "support_lead" | "safety_specialist" | "none";
};

export type HumanReviewRequest = {
  issueId: string;
  reviewerRole: "support_lead" | "safety_specialist";
  reasons: Array<HumanReviewReason>;
  prompt: string;
};

export type HumanReviewEscalationResult = {
  status: "resolved_without_review" | "review_requested";
  issue: SupportIssue;
  decision: ReviewPolicyDecision;
  reviewRequest?: HumanReviewRequest;
  reviewerRecommendation?: string;
  modelName: string;
};

export type RunHumanReviewEscalationOptions = {
  issue?: SupportIssue;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_ISSUE: SupportIssue = {
  id: "ticket-1042",
  customerTier: "premium",
  category: "safety",
  summary: "Customer reports overheating during charging.",
  customerMessage:
    "The device became too hot to hold while charging overnight, and the case is swollen.",
  confidenceScore: 0.61,
  detectedRiskTerms: ["overheating", "swollen"],
};

const SAFETY_TERMS: Set<string> = new Set<string>([
  "burn",
  "fire",
  "overheat",
  "overheating",
  "smoke",
  "swollen",
]);

export function evaluateHumanReviewPolicy(
  issue: SupportIssue,
): ReviewPolicyDecision {
  const reasons: Array<HumanReviewReason> = [];

  if (
    issue.category === "safety" ||
    issue.detectedRiskTerms.some((term: string): boolean =>
      SAFETY_TERMS.has(term.toLowerCase()),
    )
  ) {
    reasons.push("safety_risk");
  }

  if (issue.confidenceScore < 0.7) {
    reasons.push("low_confidence");
  }

  if (issue.customerTier !== "standard" && reasons.length > 0) {
    reasons.push("premium_customer");
  }

  if (reasons.length === 0) {
    return {
      requiresReview: false,
      reasons: ["routine_resolution"],
      reviewerRole: "none",
    };
  }

  return {
    requiresReview: true,
    reasons,
    reviewerRole: reasons.includes("safety_risk")
      ? "safety_specialist"
      : "support_lead",
  };
}

export function buildHumanReviewPrompt(
  issue: SupportIssue,
  decision: ReviewPolicyDecision,
): string {
  return [
    "Review this support issue before the automated agent sends a customer response.",
    "Issue:",
    JSON.stringify(issue, null, 2),
    "Review policy decision:",
    JSON.stringify(decision, null, 2),
    "Return a concise recommendation for the human reviewer. Do not claim that any action was already taken.",
  ].join("\n");
}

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
  const message: string =
    error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export async function runOpenAiHumanReviewEscalation(
  options: RunHumanReviewEscalationOptions = {},
): Promise<HumanReviewEscalationResult> {
  const issue: SupportIssue = options.issue ?? DEFAULT_ISSUE;
  const decision: ReviewPolicyDecision = evaluateHumanReviewPolicy(issue);
  const { runtimeConfig, runner }: {
    runtimeConfig: CodexOAuthRuntimeConfig;
    runner: AgentRunner;
  } = resolveCodexOAuthRuntime(options);

  if (!decision.requiresReview || decision.reviewerRole === "none") {
    return {
      status: "resolved_without_review",
      issue,
      decision,
      modelName: runtimeConfig.backendModel,
    };
  }

  const prompt: string = buildHumanReviewPrompt(issue, decision);
  const reviewRequest: HumanReviewRequest = {
    issueId: issue.id,
    reviewerRole: decision.reviewerRole,
    reasons: decision.reasons,
    prompt,
  };
  const agent: Agent = new Agent({
    name: "HumanReviewEscalationAgent",
    instructions:
      "Recommend the safest next step for a human reviewer. Keep the answer bounded and auditable.",
    model: runtimeConfig.backendModel,
  });
  const result: AgentRunResult = await runner.run(agent, prompt, {
    maxTurns: 2,
  });
  const reviewerRecommendation: string = toTextOutput(
    result.finalOutput,
  ).trim();

  if (!reviewerRecommendation) {
    throw new Error("Human review escalation agent returned empty output.");
  }

  return {
    status: "review_requested",
    issue,
    decision,
    reviewRequest,
    reviewerRecommendation,
    modelName: runtimeConfig.backendModel,
  };
}

export function formatHumanReviewEscalationResult(
  result: HumanReviewEscalationResult,
): string {
  if (result.status === "resolved_without_review") {
    return `Issue ${result.issue.id} can continue without human review.`;
  }

  return [
    `Issue ${result.issue.id} requires ${result.reviewRequest?.reviewerRole} review.`,
    `Reasons: ${result.decision.reasons.join(", ")}`,
    `Recommendation: ${result.reviewerRecommendation}`,
  ].join("\n");
}

if (isDirectModule(import.meta.url)) {
  runOpenAiHumanReviewEscalation()
    .then((result: HumanReviewEscalationResult): void => {
      console.log(formatHumanReviewEscalationResult(result));
    })
    .catch(reportCliError);
}

export type { AgentRunner, AgentRunResult, CodexOAuthRuntimeConfig };
