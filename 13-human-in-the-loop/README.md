# Chapter 13. Human-in-the-Loop

This chapter treats human review as an explicit workflow boundary rather than a vague fallback. The example separates deterministic policy checks from the model call that prepares a reviewer recommendation.

| File | Purpose |
| --- | --- |
| `openai-human-review-escalation.ts` | Evaluates whether a support issue needs human review and asks an agent for a bounded reviewer recommendation. |
| `openai-human-review-escalation.spec.ts` | Verifies the policy boundary with a fake runner, so no live model call is required for tests. |
| `docs/openai-human-review-escalation-explanation.md` | Explains the state flow and review policy. |

## Pattern focus

- Detect review-worthy safety, confidence, and customer-tier conditions before the model call.
- Keep routine issues on the automated path without calling the model.
- Route risky issues to an explicit human role and preserve the reason list for auditability.
- Test the behavior through injected runners instead of live API calls.
