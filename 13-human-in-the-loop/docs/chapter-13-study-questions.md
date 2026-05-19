# Chapter 13 Study Questions

1. Why should the review policy run before the model call?

   The policy is the trusted decision boundary. The model can prepare a recommendation, but review eligibility should come from explicit product and safety rules.

2. What makes a human review request auditable?

   It keeps the issue id, reviewer role, reason list, and exact model-visible prompt together.

3. Why does the routine path skip the runner?

   Routine issues should remain deterministic and cheap to test. The fake-runner test can prove that no model call happens.
