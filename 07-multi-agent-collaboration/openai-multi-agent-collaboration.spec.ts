/**
 * 이 파일을 읽는 법: 7장 OpenAI Agents SDK 예제들의 SDK 배선 계약을 네트워크 없이 검증하는 테스트 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK 예제를 테스트할 때 검증 대상은 "모델이 좋은 답을 했는가"와 "코드가 SDK 실행 단위를 올바르게
 * 연결했는가"로 나뉩니다. 이 파일은 후자를 검증합니다. Agent, Runner, handoffs, tools, asTool 같은 SDK 객체 배선은
 * 실제 API를 부르지 않아도 확인할 수 있습니다. 그래서 테스트는 모델 품질이 아니라 TypeScript orchestration 계약을 봅니다.
 * 이 단계의 핵심 요약 3줄:
 * SDK 예제 테스트는 모델 품질 테스트와 orchestration 계약 테스트를 구분해야 합니다.
 * Agent/Runner/tool/handoff 연결은 네트워크 없이도 검사할 수 있습니다.
 * 이 파일은 7장 workflow 배선이 깨지지 않는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: BlogWriterAgent의 글 품질을 평가하지 않고도 검증할 수 있는 것은 무엇인가요?
 * 풀이: ResearcherAgent 출력이 BlogWriterAgent 입력에 포함되는지 같은 workflow 배선은 fake runner 기록으로 확인할 수 있습니다.
 * 정답: agent 간 입력 전달 계약입니다.
 * 왜 이 문제가 필요한가: 이 테스트 파일이 검증하는 대상을 모델 품질과 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * 각 예제는 실제 Runner와 같은 최소 계약을 가진 AgentRunner 인터페이스에 의존합니다.
 * createRunnerFromOutputs는 이 계약을 만족하는 fake runner를 만들어, agent.name별 finalOutput을 반환하고 calls 배열에
 * agentName과 input을 기록합니다. 이것은 OpenAI SDK의 Runner.run 형태를 모방하되, modelProvider나 네트워크 호출은 제거한
 * 테스트 adapter입니다. 따라서 테스트는 Runner.run 호출 순서, input 조립, handoffs 배열, tools 배열, asTool wrapper를 직접 확인합니다.
 * 이 단계의 핵심 요약 3줄:
 * AgentRunner는 실제 Runner와 fake runner가 공유하는 최소 실행 계약입니다.
 * fake runner는 finalOutput을 통제하고 calls에 호출 기록을 남깁니다.
 * 테스트는 SDK 객체의 배선과 workflow input 구성을 검사합니다.
 *
 * 이해 확인 문제:
 * 문제: fake runner가 agent.name을 기록하는 이유는 무엇인가요?
 * 풀이: 어떤 Agent가 어떤 순서로 실행되었는지 확인해야 sequential/parallel workflow 계약을 검증할 수 있습니다.
 * 정답: Agent 실행 순서를 검증하기 위해서입니다.
 * 왜 이 문제가 필요한가: calls 배열이 단순 로그가 아니라 SDK workflow 검증 장치임을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 이 테스트가 Codex runtime 기본값, old shared runtime 제거, sequential input 전달, hierarchy handoffs,
 * loop 종료 조건, parallel fan-out/fan-in 결과 보존, agent.asTool wrapper 연결을 각각 검증한다는 점입니다.
 * 모든 테스트는 TEST_CONFIG와 fake AgentRunner를 주입해 실제 Codex endpoint를 호출하지 않습니다.
 * 한 문장 요약: 이 파일은 OpenAI Agents SDK 예제의 Agent/Runner/tool/handoff/asTool 배선이 의도대로 유지되는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: agent-as-tool 테스트에서 system.artistAgent.tools[0]과 system.imageTool을 비교하는 이유는 무엇인가요?
 * 풀이: ImageGeneratorAgent.asTool() 결과가 실제로 ArtistAgent의 tools 배열에 들어갔는지 확인해야 하기 때문입니다.
 * 정답: asTool wrapper 연결을 검증하기 위해서입니다.
 * 왜 이 문제가 필요한가: agent-as-tool 패턴의 핵심 계약을 테스트가 어떻게 잡는지 이해하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 OpenAI Agents SDK 예제를 "실제 모델 호출"이 아니라 "SDK 구성과 workflow 배선" 관점에서 검증합니다.
 * 먼저 Agent/Runner/tool/handoff/asTool의 연결은 네트워크 없이도 검사할 수 있다는 점을 알아야 합니다.
 * 그다음 실제 Runner와 fake runner가 공유하는 최소 계약을 AgentRunner 타입으로 만들고, fake runner가 finalOutput과 calls를
 * 통제한다는 배경을 이해해야 합니다. 이 배경으로 테스트를 보면 각 test는 7장 예제의 핵심 SDK 개념 하나를 겨냥합니다.
 * sequential은 input 전달, hierarchy는 handoffs 배열, loop는 tool/state/marker 종료, parallel은 Promise fan-out 결과 보존,
 * agent-as-tool은 wrapper tool 연결을 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 테스트가 없다면 주석이나 refactor 중 가장 쉽게 깨질 수 있는 SDK 학습 포인트는 무엇인가요?
 * 풀이: Agent는 남아 있어도 input 전달, handoffs 배열, tools 배열, asTool wrapper 같은 연결이 조용히 바뀔 수 있습니다.
 * 정답: SDK 객체 사이의 workflow 배선 계약입니다.
 * 왜 이 문제가 필요한가: 테스트가 단순 실행 확인이 아니라 학습 예제의 구조를 보호한다는 점을 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 이 테스트는 모델 품질이 아니라 OpenAI Agents SDK 배선 계약을 검증합니다.
 * - 2단계에서 알아야 할 핵심: fake AgentRunner는 Runner.run 계약을 흉내 내며 calls와 finalOutput을 통제합니다.
 * - 원문이 말하는 핵심: 7장 예제의 Agent/Runner/handoff/tool/asTool workflow 연결을 네트워크 없이 확인합니다.
 * - 문제를 통해 확인해야 할 핵심: 각 테스트가 어떤 SDK 개념의 연결을 보호하는지 봐야 합니다.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { CodexOAuthRuntimeConfig } from "../shared/codex-oauth-agent-runner.ts";

import {
  toTextOutput,
  type AgentRunner,
} from "./openai-blog-crew.ts";
import {
  runOpenAiBlogCrew,
  type BlogCrewResult,
} from "./openai-blog-crew.ts";
import {
  buildOpenAiHierarchyAgents,
  runOpenAiHierarchy,
  type HierarchyResult,
} from "./openai-hierarchy.ts";
import {
  COMPLETION_MARKER,
  runOpenAiLoopWorkflow,
  type LoopWorkflowResult,
} from "./openai-loop.ts";
import {
  runOpenAiSequentialWorkflow,
  type SequentialWorkflowResult,
} from "./openai-sequential.ts";
import {
  runOpenAiParallelWorkflow,
  type ParallelWorkflowResult,
} from "./openai-parallel.ts";
import {
  createCodexRunConfig,
  buildImageAgentToolSystem,
  runOpenAiAgentAsTool,
  type AgentAsToolResult,
} from "./openai-agent-as-tool.ts";

/** 테스트 파일의 위치를 기준으로 예제 파일을 읽기 위한 chapter directory입니다. */
const CHAPTER_DIR: string = dirname(fileURLToPath(import.meta.url));
/** shared runtime import가 남아 있는지 검사할 OpenAI 예제 파일 목록입니다. */
const OPENAI_EXAMPLE_FILES: Array<string> = [
  "openai-blog-crew.ts",
  "openai-hierarchy.ts",
  "openai-loop.ts",
  "openai-sequential.ts",
  "openai-parallel.ts",
  "openai-agent-as-tool.ts",
];

/** 실제 CODEX_AUTH_FILE 대신 테스트에서만 쓰는 Codex runtime 설정입니다. */
const TEST_CONFIG: CodexOAuthRuntimeConfig = {
  codexExecutablePath: "codex",
  authFilePath: "/tmp/auth.json",
  backendBaseUrl: "https://example.test/backend-api/codex",
  backendModel: "test-model",
  sessionUser: undefined,
  requestTimeoutMs: 120_000,
};

/** fake runner가 어떤 agent를 어떤 input으로 실행했는지 기록하는 구조입니다. */
type RunCall = {
  agentName: string;
  input: string;
};

/**
 * 실제 Runner 대신 테스트용 runner를 만듭니다.
 * agent.name을 key로 미리 준비한 출력을 돌려주고, 호출 순서와 입력은 calls에 기록합니다.
 */
function createRunnerFromOutputs(outputs: Record<string, unknown>): {
  runner: AgentRunner;
  calls: Array<RunCall>;
} {
  const calls: Array<RunCall> = [];
  const runner: AgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      const inputText: string = typeof input === "string" ? input : String(input);
      calls.push({
        agentName: agent.name,
        input: inputText,
      });

      return {
        finalOutput: outputs[agent.name] ?? "",
      };
    },
  };

  return { runner, calls };
}

test("toTextOutput keeps strings and serializes object outputs", (): void => {
  assert.equal(toTextOutput("plain text"), "plain text");
  assert.equal(toTextOutput({ status: "ok" }), '{\n  "status": "ok"\n}');
  assert.equal(toTextOutput(undefined), "");
});

/**
 * 학습 목적상 각 예제 파일이 독립 실행 단위가 되어야 하므로,
 * 예전 shared runtime 파일 이름이 import 문자열로 남아 있지 않은지 확인합니다.
 */
test("OpenAI examples do not import the old shared Codex runtime", (): void => {
  const oldRuntimeModuleName: string = ["openai", "glm", "runtime"].join("-");
  for (const fileName of OPENAI_EXAMPLE_FILES) {
    const source: string = readFileSync(join(CHAPTER_DIR, fileName), "utf8");
    assert.equal(source.includes(oldRuntimeModuleName), false);
  }
});

test("agent-as-tool example exposes Codex run config for nested agent tools", (): void => {
  const runConfig = createCodexRunConfig(TEST_CONFIG);

  assert.equal(runConfig.tracingDisabled, true);
  assert.equal(runConfig.tracingDisabled, true);
});

/**
 * sequential blog crew 검증입니다.
 * researcher output이 writer input에 들어가야 "조사 -> 작성" 협업이 성립합니다.
 */
test("runOpenAiBlogCrew passes researcher output into the writer step", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    ResearcherAgent: "Top AI trends: agentic workflows and evaluation.",
    BlogWriterAgent: "A readable blog post about agentic AI trends.",
  });

  const result: BlogCrewResult = await runOpenAiBlogCrew({
    runtimeConfig: TEST_CONFIG,
    runner,
    topic: "AI trends",
  });

  assert.deepEqual(
    calls.map((call: RunCall): string => call.agentName),
    ["ResearcherAgent", "BlogWriterAgent"],
  );
  assert.match(calls[1].input, /Top AI trends/);
  assert.equal(result.researchSummary, "Top AI trends: agentic workflows and evaluation.");
  assert.equal(result.blogPost, "A readable blog post about agentic AI trends.");
});

/**
 * hierarchy 검증입니다.
 * coordinator가 specialist 두 명을 handoff 대상으로 갖고 있어야 계층 위임 예제가 됩니다.
 */
test("buildOpenAiHierarchyAgents exposes greeter and task specialist handoffs", (): void => {
  const hierarchy = buildOpenAiHierarchyAgents(TEST_CONFIG);

  assert.equal(hierarchy.coordinator.name, "CoordinatorAgent");
  assert.equal(hierarchy.greeter.handoffDescription, "Greets users in a friendly way.");
  assert.equal(
    hierarchy.taskSpecialist.handoffDescription,
    "Executes a predefined non-LLM style task and reports the result.",
  );
  assert.equal(hierarchy.coordinator.handoffs.length, 2);
});

test("runOpenAiHierarchy returns coordinator output through injected runner", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    CoordinatorAgent: "The coordinator delegated the request.",
  });

  const result: HierarchyResult = await runOpenAiHierarchy({
    runtimeConfig: TEST_CONFIG,
    runner,
    request: "Please greet me.",
  });

  assert.equal(calls[0].agentName, "CoordinatorAgent");
  assert.equal(result.finalResponse, "The coordinator delegated the request.");
});

test("runOpenAiHierarchy logs only model input and response", async (): Promise<void> => {
  const { runner } = createRunnerFromOutputs({
    CoordinatorAgent: "Hierarchy response.",
  });
  const logs: Array<string> = [];

  await runOpenAiHierarchy({
    runtimeConfig: TEST_CONFIG,
    runner,
    request: "Please run the hierarchy.",
    log: (message: string): void => {
      logs.push(message);
    },
  });

  assert.deepEqual(logs, [
    ["[hierarchy] model input", "Please run the hierarchy."].join("\n"),
    ["[hierarchy] model response", "Hierarchy response."].join("\n"),
  ]);
});

/**
 * loop 검증입니다.
 * 이미 완료된 상태, 완료 마커를 만난 상태, 끝까지 미완료인 상태를 나누어 종료 이유를 확인합니다.
 */
test("runOpenAiLoopWorkflow stops immediately when initial status is completed", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    ProcessingStepAgent: "This should not be called.",
  });

  const result: LoopWorkflowResult = await runOpenAiLoopWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    initialStatus: "completed",
  });

  assert.equal(result.status, "completed");
  assert.equal(result.iterations, 0);
  assert.equal(result.stoppedBy, "completed");
  assert.equal(calls.length, 0);
});

test("runOpenAiLoopWorkflow stops when the completion marker appears", async (): Promise<void> => {
  let count: number = 0;
  const runner: AgentRunner = {
    run: async (agent, input): Promise<{ finalOutput: unknown }> => {
      assert.equal(agent.name, "ProcessingStepAgent");
      assert.match(String(input), /Current status: pending/);
      count += 1;
      return {
        finalOutput: count === 2 ? COMPLETION_MARKER : "Still working.",
      };
    },
  };

  const result: LoopWorkflowResult = await runOpenAiLoopWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxIterations: 5,
  });

  assert.equal(result.status, "completed");
  assert.equal(result.iterations, 2);
  assert.equal(result.stoppedBy, "completed");
});

test("runOpenAiLoopWorkflow stops at maxIterations when status never completes", async (): Promise<void> => {
  const { runner } = createRunnerFromOutputs({
    ProcessingStepAgent: "Still pending.",
  });

  const result: LoopWorkflowResult = await runOpenAiLoopWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    maxIterations: 3,
  });

  assert.equal(result.status, "pending");
  assert.equal(result.iterations, 3);
  assert.equal(result.stoppedBy, "maxIterations");
});

test("runOpenAiLoopWorkflow logs only model input and response", async (): Promise<void> => {
  const { runner } = createRunnerFromOutputs({
    ProcessingStepAgent: "Model response.",
  });
  const logs: Array<string> = [];

  await runOpenAiLoopWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    task: "Practice one loop step.",
    maxIterations: 1,
    log: (message: string): void => {
      logs.push(message);
    },
  });

  assert.deepEqual(logs, [
    [
      "[loop] model input",
      "Task: Practice one loop step.",
      "Current status: pending",
      "Iteration: 1 of 1",
    ].join("\n"),
    ["[loop] model response", "Model response."].join("\n"),
  ]);
});

/**
 * sequential state 검증입니다.
 * step1 output이 local state.data에 저장되고 step2 input에 다시 포함되는지 확인합니다.
 */
test("runOpenAiSequentialWorkflow stores step1 output in local state for step2", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    Step1FetchAgent: "Fetched dataset about agent workflows.",
    Step2ProcessAgent: "Summary from fetched dataset.",
  });

  const result: SequentialWorkflowResult = await runOpenAiSequentialWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    input: "Gather collaboration data.",
  });

  assert.equal(result.data, "Fetched dataset about agent workflows.");
  assert.equal(result.summary, "Summary from fetched dataset.");
  assert.match(calls[1].input, /state\['data'\]/);
  assert.match(calls[1].input, /Fetched dataset/);
});

/**
 * parallel fan-out/fan-in 검증입니다.
 * weather와 news 결과가 별도 key로 보존되고, synthesis 입력에 둘 다 들어가는지 확인합니다.
 */
test("runOpenAiParallelWorkflow preserves weather and news outputs separately", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    WeatherFetcherAgent: "Weather: mild and clear.",
    NewsFetcherAgent: "News: new AI collaboration framework released.",
    SynthesisAgent: "Combined update about weather and AI news.",
  });

  const result: ParallelWorkflowResult = await runOpenAiParallelWorkflow({
    runtimeConfig: TEST_CONFIG,
    runner,
    location: "Seoul",
    topic: "AI agents",
  });

  assert.equal(result.weatherData, "Weather: mild and clear.");
  assert.equal(result.newsData, "News: new AI collaboration framework released.");
  assert.equal(result.combinedSummary, "Combined update about weather and AI news.");
  assert.deepEqual(
    calls.map((call: RunCall): string => call.agentName),
    ["WeatherFetcherAgent", "NewsFetcherAgent", "SynthesisAgent"],
  );
  assert.match(calls[2].input, /Weather: mild and clear/);
  assert.match(calls[2].input, /new AI collaboration framework/);
});

/**
 * agent-as-tool 검증입니다.
 * ImageGeneratorAgent가 ArtistAgent의 tool로 감싸져 연결되었는지 구조 자체를 확인합니다.
 */
test("buildImageAgentToolSystem wraps image specialist as an artist tool", (): void => {
  const system = buildImageAgentToolSystem(TEST_CONFIG);

  assert.equal(system.imageGeneratorAgent.name, "ImageGeneratorAgent");
  assert.equal(system.imageTool.name, "generate_image_with_specialist");
  assert.equal(system.artistAgent.tools[0], system.imageTool);
  assert.equal(system.imageGeneratorAgent.tools.length, 1);
});

/** ArtistAgent 실행 결과에 wrapper tool 이름이 남는지 확인해 agent-as-tool 연결을 학습 가능하게 합니다. */
test("runOpenAiAgentAsTool runs the artist agent with the wrapped image tool", async (): Promise<void> => {
  const { runner, calls } = createRunnerFromOutputs({
    ArtistAgent: "Generated image metadata from the specialist tool.",
  });

  const result: AgentAsToolResult = await runOpenAiAgentAsTool({
    runtimeConfig: TEST_CONFIG,
    runner,
    request: "Create a learning diagram.",
  });

  assert.equal(calls[0].agentName, "ArtistAgent");
  assert.equal(result.imageToolName, "generate_image_with_specialist");
  assert.equal(result.finalResponse, "Generated image metadata from the specialist tool.");
});
