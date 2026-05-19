/**
 * 이 파일을 읽는 법: 15장 Inter-Agent Communication (A2A) OpenAI 예제들을
 * 네트워크 없이 검증하는 테스트입니다.
 *
 * 테스트는 실제 A2A 서버나 모델 품질을 확인하지 않습니다. fake runner와 in-memory A2A
 * client/server seam으로 Agent Card discovery, task state, streaming event, secure
 * delegation audit 계약을 고정합니다.
 */
import assert from "node:assert/strict";
import { test } from "node:test";

import {
  discoverA2aAgentCard,
  filterAgentSkillsByTag,
  type AgentCard,
  type CodexOAuthRuntimeConfig as DiscoveryRuntimeConfig,
} from "./openai-a2a-agent-card-discovery.ts";
import {
  createInMemoryTaskClient,
  runOpenAiA2aTaskRequestResponse,
  type AgentRunner as TaskRunner,
  type CodexOAuthRuntimeConfig as TaskRuntimeConfig,
} from "./openai-a2a-task_response.ts";
import {
  createStreamingTaskClient,
  runOpenAiA2aStreamingUpdates,
  type AgentRunner as StreamingRunner,
  type CodexOAuthRuntimeConfig as StreamingRuntimeConfig,
} from "./openai-a2a-streaming-updates.ts";
import {
  createSecureDelegationClient,
  runOpenAiA2aSecureDelegation,
  type AgentRunner as SecureRunner,
  type CodexOAuthRuntimeConfig as SecureRuntimeConfig,
} from "./openai-a2a-secure-delegation.ts";

const TEST_CONFIG: DiscoveryRuntimeConfig &
  TaskRuntimeConfig &
  StreamingRuntimeConfig &
  SecureRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/codex-auth.json",
  backendBaseUrl: "https://chatgpt.com/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

test("discoverA2aAgentCard exposes skills and capabilities without secrets", async (): Promise<void> => {
  const card: AgentCard = await discoverA2aAgentCard();

  assert.equal(card.name, "Calendar Agent");
  assert.equal(card.capabilities.streaming, true);
  assert.equal(card.authentication.schemes.includes("apiKey"), true);
  assert.equal(JSON.stringify(card).includes("test-key"), false);
  assert.deepEqual(
    filterAgentSkillsByTag(card, "calendar").map((skill) => skill.id),
    ["check_availability"],
  );
});

test("runOpenAiA2aTaskRequestResponse creates task states and a final artifact", async (): Promise<void> => {
  const taskClient = createInMemoryTaskClient();
  const runner: TaskRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "A2aTaskResponseAgent");
      assert.match(String(input), /completed/);
      return { finalOutput: "회의 가능 시간은 오후 3시입니다." };
    },
  };

  const result = await runOpenAiA2aTaskRequestResponse({
    runtimeConfig: TEST_CONFIG,
    runner,
    taskClient,
    prompt: "Am I free from 3pm to 4pm tomorrow?",
  });

  assert.deepEqual(result.stateHistory, ["submitted", "working", "completed"]);
  assert.equal(result.artifacts[0]?.parts[0]?.type, "text");
  assert.match(result.finalMessage, /오후 3시/);
  assert.equal(taskClient.sentRequests.length, 1);
});

test("runOpenAiA2aStreamingUpdates collects incremental events in order", async (): Promise<void> => {
  const streamingClient = createStreamingTaskClient();
  const runner: StreamingRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "A2aStreamingSummaryAgent");
      assert.match(String(input), /artifact_delta/);
      return { finalOutput: "스트리밍 결과가 순서대로 수집되었습니다." };
    },
  };

  const result = await runOpenAiA2aStreamingUpdates({
    runtimeConfig: TEST_CONFIG,
    runner,
    streamingClient,
  });

  assert.deepEqual(
    result.events.map((event) => event.kind),
    ["status", "artifact_delta", "status"],
  );
  assert.deepEqual(result.stateHistory, ["working", "completed"]);
  assert.match(result.finalMessage, /순서대로/);
});

test("runOpenAiA2aSecureDelegation redacts credentials and records audit events", async (): Promise<void> => {
  const secureClient = createSecureDelegationClient();
  const runner: SecureRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "A2aSecureDelegationAgent");
      assert.match(String(input), /credentialRedacted/);
      return { finalOutput: "민감정보 없이 원격 agent 위임을 기록했습니다." };
    },
  };

  const result = await runOpenAiA2aSecureDelegation({
    runtimeConfig: TEST_CONFIG,
    runner,
    secureClient,
    credential: "secret-token",
  });

  assert.equal(result.authenticationScheme, "apiKey");
  assert.equal(result.credentialRedacted, true);
  assert.equal(JSON.stringify(result).includes("secret-token"), false);
  assert.deepEqual(
    result.auditLog.map((entry) => entry.event),
    ["agent_card_checked", "delegation_started", "delegation_completed"],
  );
});
