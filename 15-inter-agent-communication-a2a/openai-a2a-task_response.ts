import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 15장 A2A의 request/response task 흐름을 OpenAI Agents SDK의
 * `Runner.run()` 결과 포장과 함께 읽는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * `Runner.run()`은 로컬 OpenAI `Agent`를 실행해 `finalOutput`을 돌려줍니다. A2A의 task는 이와
 * 별개로 remote agent에게 보내는 작업 단위이며 `submitted`, `working`, `completed` 같은 상태를
 * 갖습니다. 이 파일은 remote task의 artifact를 받은 뒤, 로컬 SDK agent가 사용자에게 보여줄 최종
 * 문장으로 정리하는 구조를 사용합니다.
 *
 * 이해 확인 문제:
 * 문제: A2A task state가 `completed`가 되면 OpenAI SDK의 `finalOutput`도 자동으로 생기나요?
 * 풀이: 아닙니다. remote task 결과를 어떤 local agent 또는 workflow가 어떻게 포장할지 별도로 정합니다.
 * 정답: 자동으로 생기지 않습니다.
 * 왜 이 문제가 필요한가: A2A protocol 결과와 SDK runner 결과를 분리해 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * A2A request/response는 JSON-RPC 스타일의 `sendTask` 요청처럼 task id, session id, message parts,
 * accepted output modes를 보냅니다. remote agent는 내부 구현을 숨긴 채 task 상태와 artifact만
 * 돌려줍니다. 테스트는 `A2aTaskClient` seam을 fake로 바꿔 task state 흐름을 네트워크 없이 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: client가 remote agent의 tool 목록을 직접 호출해 task를 완성하나요?
 * 풀이: A2A에서는 remote agent가 opaque system입니다. client는 task를 보내고 공개된 task 결과를 받습니다.
 * 정답: 직접 호출하지 않습니다.
 * 왜 이 문제가 필요한가: A2A는 내부 tool 공유가 아니라 agent 간 task delegation 계약이기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `createInMemoryTaskClient()`는 `sendTask()` 호출을 기록하고 completed task를 돌려주는 fake client입니다.
 * `runOpenAiA2aTaskRequestResponse()`는 task request를 만들고, task state history를 읽고, artifact를
 * prompt에 넣어 `A2aTaskResponseAgent`를 실행합니다. final output이 비어 있으면 학습 예제로서 실패로
 * 처리합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 테스트가 실제 HTTP JSON-RPC endpoint를 호출하나요?
 * 풀이: 아니요. in-memory client seam을 사용해 요청 모양과 상태 흐름만 고정합니다.
 * 정답: 호출하지 않습니다.
 * 왜 이 문제가 필요한가: protocol wiring 학습과 외부 통합 테스트를 구분하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 A2A task delegation을 모델 호출 안에 숨기지 않습니다. TypeScript가 task request,
 * state history, artifact를 명시적으로 관리하고, OpenAI `Agent`는 그 결과를 사용자 친화적인 최종 응답으로
 * 바꿉니다. 그래서 학습자는 A2A의 protocol state와 SDK의 local summarization step을 각각 테스트할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: state history를 result에 포함하면 무엇을 확인할 수 있나요?
 * 풀이: submitted에서 working을 거쳐 completed가 되었는지, remote task lifecycle 근거를 확인할 수 있습니다.
 * 정답: delegation 과정의 상태 전이를 확인할 수 있습니다.
 * 왜 이 문제가 필요한가: A2A task는 단발 문자열 응답이 아니라 상태를 가진 작업 단위이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: A2A task 결과와 SDK `finalOutput`은 서로 다른 층입니다.
 * - 2단계에서 알아야 할 핵심: request/response는 task id, message parts, output mode를 명시합니다.
 * - 원문이 말하는 핵심: A2A는 remote agent에 task를 위임하고 artifact를 받는 표준 흐름입니다.
 * - 문제를 통해 확인해야 할 핵심: task state와 local model summary를 분리해야 테스트할 수 있습니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./15-inter-agent-communication-a2a/openai-a2a-task_response.ts
 */

export type A2aPart = {
  type: "text" | "json";
  text?: string;
  data?: Record<string, unknown>;
};

export type A2aMessage = {
  role: "user" | "agent";
  parts: Array<A2aPart>;
  attributes?: Record<string, string>;
};

export type A2aArtifact = {
  id: string;
  parts: Array<A2aPart>;
};

export type A2aTaskState = "submitted" | "working" | "completed" | "failed";

export type A2aTaskRequest = {
  jsonrpc: "2.0";
  id: string;
  method: "sendTask";
  params: {
    id: string;
    sessionId: string;
    message: A2aMessage;
    acceptedOutputModes: Array<string>;
    historyLength: number;
  };
};

export type A2aTaskResponse = {
  taskId: string;
  state: A2aTaskState;
  stateHistory: Array<A2aTaskState>;
  artifacts: Array<A2aArtifact>;
};

export type A2aTaskClient = {
  sendTask: (request: A2aTaskRequest) => Promise<A2aTaskResponse>;
};

export type InMemoryTaskClient = A2aTaskClient & {
  sentRequests: Array<A2aTaskRequest>;
};

export type A2aTaskRequestResponseResult = {
  taskId: string;
  stateHistory: Array<A2aTaskState>;
  artifacts: Array<A2aArtifact>;
  finalMessage: string;
  modelName: string;
};

export type RunA2aTaskRequestResponseOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  taskClient?: A2aTaskClient;
  prompt?: string;
};

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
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

  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function buildTaskRequest(prompt: string): A2aTaskRequest {
  return {
    jsonrpc: "2.0",
    id: "request-001",
    method: "sendTask",
    params: {
      id: "task_001",
      sessionId: "session-001",
      message: {
        role: "user",
        parts: [{ type: "text", text: prompt }],
        attributes: { priority: "normal" },
      },
      acceptedOutputModes: ["text/plain"],
      historyLength: 5,
    },
  };
}

export function createInMemoryTaskClient(): InMemoryTaskClient {
  const sentRequests: Array<A2aTaskRequest> = [];
  return {
    sentRequests,
    async sendTask(request: A2aTaskRequest): Promise<A2aTaskResponse> {
      sentRequests.push(request);
      return {
        taskId: request.params.id,
        state: "completed",
        stateHistory: ["submitted", "working", "completed"],
        artifacts: [
          {
            id: "artifact-001",
            parts: [
              {
                type: "text",
                text: "The user is available tomorrow from 3pm to 4pm.",
              },
            ],
          },
        ],
      };
    },
  };
}

export function buildTaskSummaryPrompt(response: A2aTaskResponse): string {
  return [
    "Turn this A2A task result into a concise user-facing answer.",
    `taskId: ${response.taskId}`,
    `state: ${response.state}`,
    `stateHistory: ${response.stateHistory.join(" -> ")}`,
    `artifacts: ${JSON.stringify(response.artifacts)}`,
  ].join("\n");
}

export async function runOpenAiA2aTaskRequestResponse(
  options: RunA2aTaskRequestResponseOptions = {},
): Promise<A2aTaskRequestResponseResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const taskClient: A2aTaskClient =
    options.taskClient ?? createInMemoryTaskClient();
  const prompt: string =
    options.prompt ?? "Am I free from 3pm to 4pm tomorrow?";

  const response: A2aTaskResponse = await taskClient.sendTask(
    buildTaskRequest(prompt),
  );
  if (response.state !== "completed") {
    throw new Error(`A2A task did not complete: ${response.state}`);
  }

  const agent: Agent = new Agent({
    name: "A2aTaskResponseAgent",
    instructions:
      "Summarize an A2A completed task artifact without claiming remote internals.",
    model: runtimeConfig.backendModel,
  });
  const runResult: AgentRunResult = await runner.run(
    agent,
    buildTaskSummaryPrompt(response),
    { maxTurns: 2 },
  );
  const finalMessage: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("A2aTaskResponseAgent returned empty output.");
  }

  return {
    taskId: response.taskId,
    stateHistory: response.stateHistory,
    artifacts: response.artifacts,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiA2aTaskRequestResponse()
    .then((result: A2aTaskRequestResponseResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
