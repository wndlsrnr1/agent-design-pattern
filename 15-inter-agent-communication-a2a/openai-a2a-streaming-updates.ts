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
 * 이 파일을 읽는 법: 15장 A2A의 streaming updates를 OpenAI Agents SDK의 local summary agent와
 * 함께 읽는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI `Runner.run()`은 여기서 streaming transport가 아닙니다. A2A의 `sendTaskSubscribe` 같은
 * 흐름은 remote agent가 status와 artifact delta를 순차 event로 밀어 주는 protocol 층입니다. 이 파일은
 * async iterable로 A2A event를 모은 뒤, OpenAI SDK agent가 그 event log를 요약하게 합니다.
 *
 * 이해 확인 문제:
 * 문제: A2A streaming event를 받으려면 반드시 OpenAI SDK streaming API를 써야 하나요?
 * 풀이: 아닙니다. A2A stream은 agent 간 protocol event이고, 이 예제의 SDK call은 수집 뒤 요약 단계입니다.
 * 정답: 반드시 그렇지 않습니다.
 * 왜 이 문제가 필요한가: transport streaming과 model summary call을 혼동하지 않기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * A2A streaming은 long-running task에서 polling을 줄이고 status update와 partial artifact를 빠르게
 * 전달합니다. 테스트는 `StreamingTaskClient`가 돌려주는 async iterable을 사용합니다. event kind를
 * `status`, `artifact_delta`로 나누어 state history와 incremental content를 따로 검증합니다.
 *
 * 이해 확인 문제:
 * 문제: streaming update가 오면 final artifact를 기다릴 필요가 전혀 없어지나요?
 * 풀이: 아닙니다. 중간 결과를 보여줄 수 있지만, completed 상태와 최종 artifact를 따로 확인해야 합니다.
 * 정답: final 상태 확인은 여전히 필요합니다.
 * 왜 이 문제가 필요한가: streaming은 완료 검증을 대체하지 않고 관찰성을 높이는 장치이기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `createStreamingTaskClient()`는 세 개 event를 순서대로 yield합니다. `runOpenAiA2aStreamingUpdates()`는
 * 모든 event를 수집하고, status event만 골라 state history를 만든 뒤, event log를
 * `A2aStreamingSummaryAgent`에게 전달합니다.
 *
 * 이해 확인 문제:
 * 문제: 테스트가 event 순서를 확인하는 이유는 무엇인가요?
 * 풀이: streaming은 "무엇이 왔는가"뿐 아니라 "어떤 순서로 왔는가"가 사용자 경험과 task 판단에 중요합니다.
 * 정답: status와 delta의 시간 순서를 보존해야 하기 때문입니다.
 * 왜 이 문제가 필요한가: stream 처리에서 순서 보존은 핵심 계약입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 A2A streaming을 모델 내부 기능처럼 다루지 않습니다. TypeScript workflow가
 * remote stream event를 수집하고, 완료 상태와 delta를 구조화한 다음, local OpenAI agent가 사용자용
 * summary를 만듭니다. 그래서 protocol event processing과 model response generation을 독립적으로
 * 테스트할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: event log를 prompt에 넣기 전에 구조화해 두면 어떤 장점이 있나요?
 * 풀이: 모델이 임의로 state를 추측하지 않고, workflow가 검증한 event sequence를 근거로 요약합니다.
 * 정답: 검증된 stream 근거로 요약할 수 있습니다.
 * 왜 이 문제가 필요한가: agent 간 streaming에서는 관찰된 event와 생성된 설명을 분리해야 합니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: A2A streaming과 OpenAI SDK runner 실행은 서로 다른 층입니다.
 * - 2단계에서 알아야 할 핵심: status event와 artifact delta event를 구분해야 합니다.
 * - 원문이 말하는 핵심: SSE 방식 streaming은 long-running task의 중간 상태를 전달합니다.
 * - 문제를 통해 확인해야 할 핵심: event 순서와 completed 상태는 명시적으로 검증해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./15-inter-agent-communication-a2a/openai-a2a-streaming-updates.ts
 */

export type StreamingTaskState = "working" | "completed" | "failed";

export type A2aStreamingEvent =
  | {
      kind: "status";
      taskId: string;
      state: StreamingTaskState;
      message: string;
    }
  | {
      kind: "artifact_delta";
      taskId: string;
      artifactId: string;
      textDelta: string;
    };

export type StreamingTaskClient = {
  subscribeTask: (prompt: string) => AsyncIterable<A2aStreamingEvent>;
};

export type A2aStreamingUpdatesResult = {
  events: Array<A2aStreamingEvent>;
  stateHistory: Array<StreamingTaskState>;
  finalMessage: string;
  modelName: string;
};

export type RunA2aStreamingUpdatesOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  streamingClient?: StreamingTaskClient;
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

export function createStreamingTaskClient(): StreamingTaskClient {
  return {
    async *subscribeTask(): AsyncIterable<A2aStreamingEvent> {
      yield {
        kind: "status",
        taskId: "task_002",
        state: "working",
        message: "Remote agent started checking availability.",
      };
      yield {
        kind: "artifact_delta",
        taskId: "task_002",
        artifactId: "artifact-availability",
        textDelta: "3pm to 4pm is available.",
      };
      yield {
        kind: "status",
        taskId: "task_002",
        state: "completed",
        message: "Remote agent completed the task.",
      };
    },
  };
}

export async function collectStreamingEvents(
  events: AsyncIterable<A2aStreamingEvent>,
): Promise<Array<A2aStreamingEvent>> {
  const collected: Array<A2aStreamingEvent> = [];
  for await (const event of events) {
    collected.push(event);
  }

  return collected;
}

export function getStateHistory(
  events: Array<A2aStreamingEvent>,
): Array<StreamingTaskState> {
  return events.flatMap((event: A2aStreamingEvent): Array<StreamingTaskState> =>
    event.kind === "status" ? [event.state] : [],
  );
}

export function buildStreamingSummaryPrompt(
  events: Array<A2aStreamingEvent>,
): string {
  return [
    "Summarize these A2A streaming updates in order.",
    JSON.stringify(events, null, 2),
  ].join("\n");
}

export async function runOpenAiA2aStreamingUpdates(
  options: RunA2aStreamingUpdatesOptions = {},
): Promise<A2aStreamingUpdatesResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const streamingClient: StreamingTaskClient =
    options.streamingClient ?? createStreamingTaskClient();
  const prompt: string =
    options.prompt ?? "Stream availability updates for tomorrow afternoon.";

  const events: Array<A2aStreamingEvent> = await collectStreamingEvents(
    streamingClient.subscribeTask(prompt),
  );
  const stateHistory: Array<StreamingTaskState> = getStateHistory(events);
  if (stateHistory.at(-1) !== "completed") {
    throw new Error("A2A streaming task did not reach completed state.");
  }

  const agent: Agent = new Agent({
    name: "A2aStreamingSummaryAgent",
    instructions:
      "Summarize ordered A2A streaming status and artifact delta events.",
    model: runtimeConfig.backendModel,
  });
  const runResult: AgentRunResult = await runner.run(
    agent,
    buildStreamingSummaryPrompt(events),
    { maxTurns: 2 },
  );
  const finalMessage: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("A2aStreamingSummaryAgent returned empty output.");
  }

  return {
    events,
    stateHistory,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiA2aStreamingUpdates()
    .then((result: A2aStreamingUpdatesResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
