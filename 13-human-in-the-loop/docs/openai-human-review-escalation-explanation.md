# OpenAI Human Review Escalation

This example models a human-in-the-loop workflow for customer support. The deterministic policy first decides whether an issue needs review. Only review-worthy issues create an agent prompt.

## Flow

1. `SupportIssue` captures the external input.
2. `evaluateHumanReviewPolicy()` converts safety terms, confidence, and customer tier into review reasons.
3. Routine issues return `resolved_without_review` without a model call.
4. Risky issues create a `HumanReviewRequest`.
5. `HumanReviewEscalationAgent` writes a bounded recommendation for the human reviewer.

The important boundary is that the model does not decide whether review is required. It only helps prepare the reviewer-facing recommendation after deterministic policy has already created the escalation.
