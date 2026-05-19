/**
 * 이 파일을 읽는 법: 8장 OpenAI memory management 예제들을 네트워크 없이 검증하는 테스트입니다.
 *
 * 테스트는 실제 모델 응답보다 "메모리가 어디에 저장되고, 다음 단계 입력에 어떻게 다시 들어가는가"를 확인합니다.
 * 그래서 fake runner와 in-memory store를 사용해 Session, State, Long-Term Memory, Procedural Memory의
 * 데이터 흐름을 각각 작게 검증합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import type { CodexOAuthRuntimeConfig } from "../shared/codex-oauth-agent-runner.ts";

import { MemorySession, type AgentInputItem } from "@openai/agents";

import {
  buildRecentHistorySessionInputCallback,
  runOpenAiSessionMemory,
  type AgentRunner as SessionAgentRunner,
} from "./openai-session-memory.ts";
import {
  applyLoginStateDelta,
  runOpenAiStateScratchpad,
  type AgentRunner as StateAgentRunner,
} from "./openai-state-scratchpad.ts";
import {
  formatLongTermMemoryLogEvent,
  InMemoryLongTermMemoryStore,
  runOpenAiLongTermMemory,
  type AgentRunner as LongTermAgentRunner,
  type LongTermMemoryLogEvent,
  type MemoryRecord,
} from "./openai-long-term-memory.ts";
import {
  formatProceduralMemoryLogEvent,
  formatProceduralMemoryResult,
  InMemoryInstructionMemoryStore,
  runOpenAiProceduralMemory,
  type AgentRunner as ProceduralAgentRunner,
  type ProceduralMemoryLogEvent,
} from "./openai-procedural-memory.ts";

const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/auth.json",
  backendBaseUrl: "https://example.test/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

function userMessage(content: string): AgentInputItem {
  return {
    role: "user",
    content,
  };
}

function assistantMessage(content: string): AgentInputItem {
  return {
    role: "assistant",
    status: "completed",
    content: [
      {
        type: "output_text",
        text: content,
      },
    ],
  };
}

test("buildRecentHistorySessionInputCallback keeps recent history and the new turn", async (): Promise<void> => {
  const callback = buildRecentHistorySessionInputCallback(2);
  const history: Array<AgentInputItem> = [
    userMessage("turn 1"),
    assistantMessage("reply 1"),
    userMessage("turn 2"),
  ];
  const newItems: Array<AgentInputItem> = [userMessage("turn 3")];

  const combined: Array<AgentInputItem> = await callback(history, newItems);

  assert.deepEqual(combined, [
    assistantMessage("reply 1"),
    userMessage("turn 2"),
    userMessage("turn 3"),
  ]);
});

test("runOpenAiSessionMemory reuses one MemorySession across multiple turns", async (): Promise<void> => {
  const session = new MemorySession({ sessionId: "chapter-8-session" });
  const seenInputs: Array<string> = [];
  const runner: SessionAgentRunner = {
    run: async (_agent, input, options): Promise<{ finalOutput: unknown }> => {
      assert.equal(options?.session, session);
      assert.ok(options?.sessionInputCallback);

      const inputText: string = typeof input === "string" ? input : JSON.stringify(input);
      seenInputs.push(inputText);
      await options.session?.addItems([
        userMessage(inputText),
        assistantMessage(`response ${seenInputs.length}`),
      ]);

      return {
        finalOutput: `response ${seenInputs.length}`,
      };
    },
  };

  const result = await runOpenAiSessionMemory({
    runtimeConfig: TEST_CONFIG,
    session,
    runner,
    prompts: ["Remember that I prefer concise examples.", "What do I prefer?"],
    historyLimit: 2,
  });

  assert.equal(result.sessionId, "chapter-8-session");
  assert.deepEqual(seenInputs, [
    "Remember that I prefer concise examples.",
    "What do I prefer?",
  ]);
  assert.equal(result.turns.length, 2);
  assert.equal(result.persistedItemCount, 4);
});

test("runOpenAiStateScratchpad saves final greeting and login state delta explicitly", async (): Promise<void> => {
  const fixedTimestamp = 1_700_000_000;
  const runner: StateAgentRunner = {
    run: async (_agent, _input, options): Promise<{ finalOutput: unknown }> => {
      const context = options?.context;
      assert.ok(context);
      applyLoginStateDelta(context.state, context.now());
      return {
        finalOutput: "Hello memory learner.",
      };
    },
  };

  const result = await runOpenAiStateScratchpad({
    runtimeConfig: TEST_CONFIG,
    runner,
    now: (): number => fixedTimestamp,
  });

  assert.equal(result.greeting, "Hello memory learner.");
  assert.equal(result.state.last_greeting, "Hello memory learner.");
  assert.deepEqual(result.loginDelta, {
    "user:login_count": 1,
    task_status: "active",
    "user:last_login_ts": fixedTimestamp,
    "temp:validation_needed": true,
  });
});

test("InMemoryLongTermMemoryStore keeps namespaces separate and ranks matching memory", async (): Promise<void> => {
  const store = new InMemoryLongTermMemoryStore();
  await store.put({
    namespace: ["user-a", "assistant"],
    key: "style",
    text: "User likes concise Python examples and direct language.",
  });
  await store.put({
    namespace: ["user-b", "assistant"],
    key: "style",
    text: "User likes long travel stories.",
  });
  await store.put({
    namespace: ["user-a", "assistant"],
    key: "project",
    text: "User is studying memory management for agents.",
  });

  const results = await store.search(
    ["user-a", "assistant"],
    "concise language preferences",
    5,
  );

  assert.equal(results[0].record.key, "style");
  assert.equal(
    results.some((result): boolean => result.record.text.includes("travel")),
    false,
  );
});

test("runOpenAiLongTermMemory injects recalled memory into the answer step", async (): Promise<void> => {
  const seedMemories: Array<MemoryRecord> = [
    {
      namespace: ["user-1", "memory-agent"],
      key: "style",
      text: "User likes short, direct answers with TypeScript examples.",
    },
  ];
  const runner: LongTermAgentRunner = {
    run: async (_agent, input): Promise<{ finalOutput: unknown }> => {
      assert.match(String(input), /short, direct answers/);
      return {
        finalOutput: "Use a short TypeScript example.",
      };
    },
  };

  const result = await runOpenAiLongTermMemory({
    runtimeConfig: TEST_CONFIG,
    runner,
    seedMemories,
    namespace: ["user-1", "memory-agent"],
    question: "How should you answer me?",
  });

  assert.equal(result.recalledMemories[0].key, "style");
  assert.equal(result.answer, "Use a short TypeScript example.");
});

test("runOpenAiLongTermMemory logs concise request response and store state", async (): Promise<void> => {
  const seedMemories: Array<MemoryRecord> = [
    {
      namespace: ["user-1", "memory-agent"],
      key: "style",
      text: "User likes short answers.",
    },
  ];
  const logEvents: Array<LongTermMemoryLogEvent> = [];
  const runner: LongTermAgentRunner = {
    run: async (_agent, input): Promise<{ finalOutput: unknown }> => {
      assert.match(String(input), /User likes short answers/);
      return {
        finalOutput: "Keep it short.",
      };
    },
  };

  await runOpenAiLongTermMemory({
    runtimeConfig: TEST_CONFIG,
    runner,
    seedMemories,
    namespace: ["user-1", "memory-agent"],
    question: "How should you answer me?",
    onLog: (event: LongTermMemoryLogEvent): void => {
      logEvents.push(event);
    },
  });

  assert.deepEqual(
    logEvents.map((event): string => event.step),
    ["store_seed", "store_search", "agent_run"],
  );
  assert.deepEqual(logEvents[0]?.request.keys, ["style"]);
  assert.deepEqual(logEvents[0]?.storeState.keys, ["style"]);
  assert.equal(logEvents[1]?.request.query, "How should you answer me?");
  assert.deepEqual(logEvents[1]?.response.keys, ["style"]);
  assert.equal(logEvents[2]?.response.text, "Keep it short.");

  const searchLog = formatLongTermMemoryLogEvent(logEvents[1]);
  assert.match(searchLog, /\[store_search\]/);
  assert.match(searchLog, /request: query="How should you answer me\?", topK=3/);
  assert.match(searchLog, /response: style\(1\)/);
  assert.match(searchLog, /store: user-1\/memory-agent keys=style/);
});

test("runOpenAiProceduralMemory updates instructions and uses them on the next run", async (): Promise<void> => {
  const store = new InMemoryInstructionMemoryStore({
    agent_a: "Answer warmly with one practical example.",
  });
  const calls: Array<{ agentName: string; input: string }> = [];
  const logEvents: Array<ProceduralMemoryLogEvent> = [];
  const runner: ProceduralAgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      calls.push({
        agentName: agent.name,
        input: String(input),
      });

      if (agent.name === "InstructionReflectionAgent") {
        return {
          finalOutput: "Answer with a two-step checklist and mention memory explicitly.",
        };
      }

      return {
        finalOutput: calls.length === 1 ? "Initial answer." : "Updated answer.",
      };
    },
  };

  const result = await runOpenAiProceduralMemory({
    runtimeConfig: TEST_CONFIG,
    runner,
    store,
    task: "Explain agent memory.",
    feedback: "The answer should be more structured.",
    onLog: (event: ProceduralMemoryLogEvent): void => {
      logEvents.push(event);
    },
  });

  assert.equal(result.initialInstructions, "Answer warmly with one practical example.");
  assert.equal(
    result.updatedInstructions,
    "Answer with a two-step checklist and mention memory explicitly.",
  );
  assert.equal(await store.get("agent_a"), result.updatedInstructions);
  assert.match(calls[0].input, /Answer warmly/);
  assert.match(calls[2].input, /two-step checklist/);
  assert.equal(result.finalResponse, "Updated answer.");
  assert.equal(result.trace.runs.length, 3);
  assert.equal(result.trace.runs[0]?.agentName, "InstructionUsingAgent");
  assert.equal(result.trace.runs[1]?.agentName, "InstructionReflectionAgent");
  assert.equal(result.trace.runs[2]?.agentName, "InstructionUsingAgent");
  assert.equal(result.trace.runs[0]?.step, "initial_answer");
  assert.equal(result.trace.runs[1]?.step, "reflection_update");
  assert.equal(result.trace.runs[2]?.step, "final_answer");
  assert.match(result.trace.runs[2]?.input ?? "", /two-step checklist/);
  assert.equal(result.trace.runs[0]?.textOutput, "Initial answer.");
  assert.equal(
    result.trace.runs[1]?.textOutput,
    "Answer with a two-step checklist and mention memory explicitly.",
  );
  assert.equal(result.trace.runs[2]?.textOutput, "Updated answer.");
  assert.equal(
    result.trace.memoryUpdate.previousInstructions,
    "Answer warmly with one practical example.",
  );
  assert.equal(
    result.trace.memoryUpdate.updatedInstructions,
    result.updatedInstructions,
  );
  assert.equal(
    result.trace.memoryUpdate.storedInstructions,
    result.updatedInstructions,
  );

  const report = formatProceduralMemoryResult(result);
  assert.match(report, /### LLM trace/);
  assert.match(report, /### Procedural memory update/);
  const reportWithoutTrace = formatProceduralMemoryResult(result, {
    includeTrace: false,
  });
  assert.doesNotMatch(reportWithoutTrace, /### LLM trace/);
  assert.doesNotMatch(reportWithoutTrace, /### Procedural memory update/);
  assert.match(reportWithoutTrace, /### Updated instructions/);
  assert.deepEqual(
    logEvents.map((event): string => `${event.phase}:${event.step}`),
    [
      "llm_input:initial_answer",
      "llm_output:initial_answer",
      "llm_input:reflection_update",
      "llm_output:reflection_update",
      "memory_update:store_put",
      "llm_input:final_answer",
      "llm_output:final_answer",
    ],
  );
  assert.match(logEvents[0]?.message ?? "", /LLM input/);
  assert.match(logEvents[1]?.message ?? "", /LLM output/);
  assert.match(logEvents[4]?.message ?? "", /Procedural memory update/);
  assert.match(String(logEvents[0]?.data.input), /Answer warmly/);
  assert.match(String(logEvents[3]?.data.textOutput), /two-step checklist/);
  assert.equal(
    logEvents[4]?.data.storedInstructions,
    result.updatedInstructions,
  );

  const initialRequestLog = formatProceduralMemoryLogEvent(logEvents[0]);
  assert.match(initialRequestLog, /\[initial_answer request\]/);
  assert.match(initialRequestLog, /instructions: Answer warmly/);
  assert.match(initialRequestLog, /task: Explain agent memory\./);
  assert.doesNotMatch(initialRequestLog, /Use these procedural instructions/);

  const reflectionAnswerLog = formatProceduralMemoryLogEvent(logEvents[3]);
  assert.match(reflectionAnswerLog, /\[reflection_update response\]/);
  assert.match(reflectionAnswerLog, /answer: Answer with a two-step checklist/);
  assert.doesNotMatch(reflectionAnswerLog, /rawOutput/);

  const memoryUpdateLog = formatProceduralMemoryLogEvent(logEvents[4]);
  assert.match(memoryUpdateLog, /\[store_put state update\]/);
  assert.match(memoryUpdateLog, /key: agent_a/);
  assert.match(memoryUpdateLog, /from: Answer warmly/);
  assert.match(memoryUpdateLog, /to: Answer with a two-step checklist/);
});
