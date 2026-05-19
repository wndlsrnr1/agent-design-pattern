/**
 * 이 파일을 읽는 법: 11장 Goal Setting and Monitoring OpenAI 예제들을 네트워크 없이 검증합니다.
 *
 * 테스트는 실제 모델 품질이 아니라 goal contract, progress monitor loop, separated reviewer, risk escalation의
 * TypeScript 계약을 확인합니다. fake runner와 deterministic evaluator를 써서 목표 저장, 반복 중단, feedback 기반 수정,
 * escalation, 빈 출력 오류, 파일/쉘 변경 금지를 좁고 빠르게 검증합니다.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

import {
  InMemoryGoalContractStore,
  parseGoalContractOutput,
  runOpenAiGoalContract,
  type AgentRunner as GoalContractRunner,
  type CodexOAuthRuntimeConfig as GoalContractRuntimeConfig,
  type GoalContract,
} from "./openai-goal-contract.ts";
import {
  buildMonitorPrompt,
  parseMonitorVerdict,
  runOpenAiProgressMonitorLoop,
  type AgentRunner as ProgressRunner,
  type CodexOAuthRuntimeConfig as ProgressRuntimeConfig,
} from "./openai-progress-monitor-loop.ts";
import {
  runOpenAiSeparateReviewerAgent,
  type AgentRunner as SeparateReviewerRunner,
  type CodexOAuthRuntimeConfig as SeparateReviewerRuntimeConfig,
} from "./openai-separate-reviewer-agent.ts";
import {
  ThresholdGoalRiskEvaluator,
  runOpenAiGoalRiskEscalation,
  type AgentRunner as RiskRunner,
  type CodexOAuthRuntimeConfig as RiskRuntimeConfig,
  type GoalProgressSnapshot,
} from "./openai-goal-risk_escalation.ts";

const TEST_CONFIG: GoalContractRuntimeConfig &
  ProgressRuntimeConfig &
  SeparateReviewerRuntimeConfig &
  RiskRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("runOpenAiGoalContract creates and persists a measurable goal contract", async (): Promise<void> => {
  const store = new InMemoryGoalContractStore();
  const expectedContract: GoalContract = {
    id: "billing-resolution",
    objective: "Resolve a billing inquiry safely.",
    successCriteria: [
      {
        id: "criterion-1",
        description: "The response states the billing next action.",
        metric: "next_action_present",
        target: "true",
      },
    ],
    constraints: ["Do not expose private account data."],
    monitoringSignals: [
      {
        name: "missing evidence",
        source: "reviewer feedback",
        warningCondition: "account evidence is absent",
      },
    ],
    deadline: "before operator handoff",
  };
  const runner: GoalContractRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "GoalContractAgent");
      assert.match(String(input), /Resolve a billing inquiry safely/);
      assert.match(
        String(input),
        /successCriteria as objects with id, description, metric, target/,
      );
      assert.match(
        String(input),
        /monitoringSignals as objects with name, source, warningCondition/,
      );
      return { finalOutput: JSON.stringify(expectedContract) };
    },
  };

  const result = await runOpenAiGoalContract({
    runtimeConfig: TEST_CONFIG,
    runner,
    store,
    input: {
      objective: "Resolve a billing inquiry safely.",
      constraints: ["Do not expose private account data."],
      deadline: "before operator handoff",
    },
  });

  assert.equal(result.persisted, true);
  assert.deepEqual(result.contract, expectedContract);
  assert.deepEqual(await store.get("billing-resolution"), expectedContract);
  assert.equal((await store.list()).length, 1);
});

test("runOpenAiGoalContract logs compact state, request, and response flow", async (): Promise<void> => {
  const logs: Array<string> = [];
  const expectedContract: GoalContract = {
    id: "billing-resolution",
    objective: "Resolve a billing inquiry safely.",
    successCriteria: [
      {
        id: "criterion-1",
        description: "The response states the billing next action.",
        metric: "next_action_present",
        target: "true",
      },
    ],
    constraints: ["Do not expose private account data."],
    monitoringSignals: [
      {
        name: "missing evidence",
        source: "reviewer feedback",
        warningCondition: "account evidence is absent",
      },
    ],
    deadline: "before operator handoff",
  };
  const runner: GoalContractRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({
      finalOutput: JSON.stringify(expectedContract),
    }),
  };

  await runOpenAiGoalContract({
    runtimeConfig: TEST_CONFIG,
    runner,
    logger: (message: string): void => {
      logs.push(message);
    },
  });

  assert.match(logs.join("\n"), /\[goal-contract\] state:/);
  assert.match(logs.join("\n"), /\[goal-contract\] request:contract/);
  assert.match(logs.join("\n"), /\[goal-contract\] response:contract/);
  assert.match(logs.join("\n"), /\[goal-contract\] state:persisted/);
});

test("parseGoalContractOutput accepts a JSON object encoded as model text", (): void => {
  const contract: GoalContract = {
    id: "billing-support-plan",
    objective: "Produce a concise implementation plan.",
    successCriteria: [
      {
        id: "criterion-1",
        description: "Plan names the next billing support action.",
        metric: "next_action_present",
        target: "true",
      },
    ],
    constraints: ["Do not expose private account data."],
    monitoringSignals: [
      {
        name: "missing next action",
        source: "contract review",
        warningCondition: "next action is absent",
      },
    ],
    deadline: "before operator handoff",
  };

  const parsed: GoalContract = parseGoalContractOutput(
    JSON.stringify(JSON.stringify(contract)),
  );

  assert.deepEqual(parsed, contract);
});

test("runOpenAiProgressMonitorLoop stops when the monitor says goals are met", async (): Promise<void> => {
  const runner: ProgressRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ProgressGeneratorAgent") {
        return { finalOutput: "Draft includes the billing next action." };
      }

      assert.equal(agent.name, "ProgressMonitorAgent");
      return {
        finalOutput: JSON.stringify({
          decision: "met",
          feedback: "All criteria are satisfied.",
          missingCriteria: [],
          confidence: 0.93,
        }),
      };
    },
  };

  const result = await runOpenAiProgressMonitorLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxIterations: 3,
  });

  assert.equal(result.goalMet, true);
  assert.equal(result.state.status, "goals_met");
  assert.equal(result.state.iterations.length, 1);
});

test("parseMonitorVerdict accepts pass as a met decision from Codex output", (): void => {
  const verdict = parseMonitorVerdict(
    JSON.stringify({
      decision: "pass",
      feedback: "All success criteria are satisfied.",
      missingCriteria: [],
      confidence: 0.91,
    }),
  );

  assert.equal(verdict.decision, "met");
});

test("buildMonitorPrompt names the exact monitor decision values", (): void => {
  const prompt = buildMonitorPrompt(
    "Resolve the billing inquiry.",
    ["State the next action."],
    "Draft response.",
  );

  assert.match(prompt, /decision must be one of "met", "revise", or "escalate"/);
  assert.match(prompt, /Use "met", not "pass"/);
});

test("runOpenAiProgressMonitorLoop logs each draft and monitor exchange", async (): Promise<void> => {
  const logs: Array<string> = [];
  const runner: ProgressRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ProgressGeneratorAgent") {
        return { finalOutput: "Draft includes the billing next action." };
      }

      return {
        finalOutput: JSON.stringify({
          decision: "met",
          feedback: "All criteria are satisfied.",
          missingCriteria: [],
          confidence: 0.93,
        }),
      };
    },
  };

  await runOpenAiProgressMonitorLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxIterations: 1,
    logger: (message: string): void => {
      logs.push(message);
    },
  });

  assert.match(logs.join("\n"), /\[progress-monitor\] state:/);
  assert.match(logs.join("\n"), /\[progress-monitor\] request:draft/);
  assert.match(logs.join("\n"), /\[progress-monitor\] response:draft/);
  assert.match(logs.join("\n"), /\[progress-monitor\] request:monitor/);
  assert.match(logs.join("\n"), /\[progress-monitor\] response:monitor/);
  assert.match(logs.join("\n"), /\[progress-monitor\] state:iteration/);
});

test("runOpenAiProgressMonitorLoop stops at the bounded iteration limit when criteria are not met", async (): Promise<void> => {
  const draftPrompts: Array<string> = [];
  const runner: ProgressRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ProgressGeneratorAgent") {
        draftPrompts.push(String(input));
        return { finalOutput: `Draft ${draftPrompts.length}` };
      }

      return {
        finalOutput: JSON.stringify({
          decision: "revise",
          feedback: "State the next action more clearly.",
          missingCriteria: ["next action"],
          confidence: 0.72,
        }),
      };
    },
  };

  const result = await runOpenAiProgressMonitorLoop({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxIterations: 2,
  });

  assert.equal(result.goalMet, false);
  assert.equal(result.state.status, "max_iterations_reached");
  assert.equal(result.state.iterations.length, 2);
  assert.match(draftPrompts[1] ?? "", /State the next action more clearly/);
});

test("runOpenAiSeparateReviewerAgent uses reviewer feedback to drive a revision", async (): Promise<void> => {
  const producerInputs: Array<string> = [];
  const runner: SeparateReviewerRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ProducerAgent") {
        producerInputs.push(String(input));
        return {
          finalOutput:
            producerInputs.length === 1
              ? "Draft without escalation path."
              : "Revised draft includes a clear escalation path.",
        };
      }

      assert.equal(agent.name, "ReviewerAgent");
      return {
        finalOutput: JSON.stringify({
          approved: producerInputs.length > 1,
          feedback: "Add escalation when account evidence is missing.",
          failedCriteria:
            producerInputs.length > 1 ? [] : ["missing escalation path"],
          riskNotes: producerInputs.length > 1 ? [] : ["self-review risk"],
        }),
      };
    },
  };

  const result = await runOpenAiSeparateReviewerAgent({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxRevisions: 2,
  });

  assert.equal(result.approved, true);
  assert.equal(result.state.artifacts.length, 2);
  assert.equal(result.state.reviews.length, 2);
  assert.match(producerInputs[1] ?? "", /Add escalation/);
  assert.match(result.finalArtifact, /clear escalation path/);
});

test("runOpenAiSeparateReviewerAgent logs producer and reviewer exchanges", async (): Promise<void> => {
  const logs: Array<string> = [];
  const runner: SeparateReviewerRunner = {
    run: async (agent): Promise<{ finalOutput: unknown }> => {
      if (agent.name === "ProducerAgent") {
        return { finalOutput: "Draft includes a clear escalation path." };
      }

      return {
        finalOutput: JSON.stringify({
          approved: true,
          feedback: "Approved.",
          failedCriteria: [],
          riskNotes: [],
        }),
      };
    },
  };

  await runOpenAiSeparateReviewerAgent({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxRevisions: 0,
    logger: (message: string): void => {
      logs.push(message);
    },
  });

  assert.match(logs.join("\n"), /\[separate-reviewer\] state:/);
  assert.match(logs.join("\n"), /\[separate-reviewer\] request:producer/);
  assert.match(logs.join("\n"), /\[separate-reviewer\] response:producer/);
  assert.match(logs.join("\n"), /\[separate-reviewer\] request:reviewer/);
  assert.match(logs.join("\n"), /\[separate-reviewer\] response:reviewer/);
  assert.match(logs.join("\n"), /\[separate-reviewer\] state:revision/);
});

test("runOpenAiGoalRiskEscalation escalates on stagnation and failed criteria", async (): Promise<void> => {
  const snapshots: Array<GoalProgressSnapshot> = [
    {
      step: 1,
      score: 0.4,
      failedCriteria: ["next action"],
      outputText: "First draft",
    },
    {
      step: 2,
      score: 0.4,
      failedCriteria: ["next action"],
      outputText: "Second draft",
    },
  ];
  const runner: RiskRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "GoalEscalationAgent");
      assert.match(String(input), /stagnation/);
      return {
        finalOutput:
          "Escalate to a human reviewer and request missing account evidence before another revision.",
      };
    },
  };

  const result = await runOpenAiGoalRiskEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    snapshots,
  });

  assert.equal(result.status, "escalate");
  assert.ok(result.signals.some((signal) => signal.type === "stagnation"));
  assert.match(result.recommendation ?? "", /human reviewer/);
});

test("runOpenAiGoalRiskEscalation logs evaluator and escalation exchanges", async (): Promise<void> => {
  const logs: Array<string> = [];
  const snapshots: Array<GoalProgressSnapshot> = [
    {
      step: 1,
      score: 0.4,
      failedCriteria: ["next action"],
      outputText: "First draft",
    },
    {
      step: 2,
      score: 0.4,
      failedCriteria: ["next action"],
      outputText: "Second draft",
    },
  ];
  const runner: RiskRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({
      finalOutput: "Escalate to a human reviewer before another revision.",
    }),
  };

  await runOpenAiGoalRiskEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    snapshots,
    logger: (message: string): void => {
      logs.push(message);
    },
  });

  assert.match(logs.join("\n"), /\[risk_escalation\] state:/);
  assert.match(logs.join("\n"), /\[risk_escalation\] request:evaluator/);
  assert.match(logs.join("\n"), /\[risk_escalation\] response:evaluator/);
  assert.match(logs.join("\n"), /\[risk_escalation\] request:escalation/);
  assert.match(logs.join("\n"), /\[risk_escalation\] response:escalation/);
  assert.match(logs.join("\n"), /\[risk_escalation\] state:status/);
});

test("runOpenAiGoalRiskEscalation can continue when no high severity signal exists", async (): Promise<void> => {
  let runnerCalls = 0;
  const runner: RiskRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => {
      runnerCalls += 1;
      return { finalOutput: "should not run" };
    },
  };
  const result = await runOpenAiGoalRiskEscalation({
    runtimeConfig: TEST_CONFIG,
    runner,
    snapshots: [
      {
        step: 1,
        score: 0.92,
        failedCriteria: [],
        outputText: "Goal criteria are satisfied.",
      },
    ],
    evaluator: new ThresholdGoalRiskEvaluator(0.8, 2),
  });

  assert.equal(result.status, "continue");
  assert.equal(runnerCalls, 0);
});

test("runOpenAiGoalRiskEscalation throws when escalation output is empty", async (): Promise<void> => {
  const runner: RiskRunner = {
    run: async (): Promise<{ finalOutput: unknown }> => ({ finalOutput: "" }),
  };

  await assert.rejects(
    async (): Promise<void> => {
      await runOpenAiGoalRiskEscalation({
        runtimeConfig: TEST_CONFIG,
        runner,
        snapshots: [
          {
            step: 1,
            score: 0.1,
            failedCriteria: ["all criteria"],
            outputText: "",
          },
        ],
      });
    },
    /Goal escalation agent returned empty output\./,
  );
});

test("Chapter 11 examples do not import file mutation or shell execution modules", async (): Promise<void> => {
  const files: Array<string> = [
    "openai-goal-contract.ts",
    "openai-progress-monitor-loop.ts",
    "openai-separate-reviewer-agent.ts",
    "openai-goal-risk_escalation.ts",
  ];

  for (const file of files) {
    const source = await readFile(
      new URL(file, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(source, /node:fs|child_process|exec\(|spawn\(/);
  }
});

test("Chapter 11 workflows call injected loggers directly", async (): Promise<void> => {
  const files: Array<string> = [
    "openai-goal-contract.ts",
    "openai-progress-monitor-loop.ts",
    "openai-separate-reviewer-agent.ts",
    "openai-goal-risk_escalation.ts",
    "openai-goal-monitoring-log.ts",
  ];

  for (const file of files) {
    const source = await readFile(
      new URL(file, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(source, /writeGoalMonitoringLog/);
  }
});
