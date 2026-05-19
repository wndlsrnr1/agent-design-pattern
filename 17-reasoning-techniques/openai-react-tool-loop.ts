import {
  Agent,
  type FunctionTool,
  tool,
} from "@openai/agents";
import { z } from "zod";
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
 * 이 파일을 읽는 법: 17장 Reasoning Techniques의 ReAct를 OpenAI Agents SDK의
 * `tool()`, zod parameters, 반복 실행 state로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `tool()`은 모델이 호출할 수 있는 function tool을 agent에 연결합니다.
 * `Runner.run()`은 agent에게 현재 task와 observation history를 전달하고, tool이 실행되면 TypeScript local state가
 * 관찰 결과를 기록할 수 있습니다. SDK가 무한 루프를 안전하게 끝내 주는 것은 아니므로 반복 상한은 workflow 책임입니다.
 *
 * 이해 확인 문제:
 * 문제: ReAct loop에서 `maxIterations`가 없어도 SDK가 자동으로 안전하게 멈추나요?
 * 풀이: 아닙니다. 반복 횟수 제한은 TypeScript workflow가 명시해야 합니다.
 * 정답: 자동으로 안전하게 멈추지 않습니다.
 * 왜 이 문제가 필요한가: agent-loop와 application-level safety boundary를 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * ReAct는 Thought, Action, Observation을 번갈아 수행합니다. 이 파일에서 Thought는 `ReasonAndActAgent`의
 * runner 입력과 출력에 해당하고, Action은 `EnvironmentActionTool` seam과 `record_observation` function tool로 표현됩니다.
 * Observation은 local 배열에 남아 다음 반복의 모델 입력으로 다시 들어갑니다.
 *
 * 이해 확인 문제:
 * 문제: observation history를 prompt에 다시 넣는 이유는 무엇인가요?
 * 풀이: 다음 reasoning step이 이전 action 결과를 보고 계획을 조정해야 하기 때문입니다.
 * 정답: 관찰을 다음 thought의 근거로 쓰기 위해서입니다.
 * 왜 이 문제가 필요한가: ReAct가 단순 tool call이 아니라 관찰 기반 적응 loop임을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiReactToolLoop()`은 정해진 횟수만큼 agent를 실행하고, 출력에서 간단한 action hint를 읽어
 * `EnvironmentActionTool`을 호출합니다. 호출 결과는 observation으로 저장되고, 다음 반복 입력에 포함됩니다.
 * 모델 출력에 finish 신호가 있으면 완료로 끝나고, 아니면 `maxIterations`에서 멈춥니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 observation을 저장하는 배열은 모델 안에 있나요, TypeScript 안에 있나요?
 * 풀이: TypeScript local state에 있습니다.
 * 정답: TypeScript 안에 있습니다.
 * 왜 이 문제가 필요한가: 모델-visible input과 local durable state를 구분하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 ReAct를 "모델이 알아서 도구를 잘 쓴다"로 두지 않습니다. Agent는 다음 action을 제안하고,
 * tool과 TypeScript workflow는 실제 관찰 기록, 반복 상한, 종료 이유를 통제합니다. 그래서 테스트는 fake runner와
 * fake action tool만으로 observation log와 maxIterations 동작을 검증할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: ReAct 예제에서 stoppedBy 값을 결과에 남기는 이유는 무엇인가요?
 * 풀이: 작업이 완료 신호로 끝났는지 반복 상한으로 멈췄는지 구분해야 회복과 디버깅이 가능합니다.
 * 정답: 종료 원인을 추적하기 위해서입니다.
 * 왜 이 문제가 필요한가: agent loop에서는 최종 답변뿐 아니라 종료 조건의 증거가 중요하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `tool()`은 agent action을 TypeScript 함수와 연결합니다.
 * - 2단계에서 알아야 할 핵심: ReAct는 Thought, Action, Observation을 반복하는 관찰 기반 loop입니다.
 * - 원문이 말하는 핵심: agent는 reasoning과 acting을 번갈아 하며 환경 피드백에 적응합니다.
 * - 문제를 통해 확인해야 할 핵심: observation history와 반복 상한은 workflow state로 관리해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./17-reasoning-techniques/openai-react-tool-loop.ts
 */

const RecordObservationParameters = z.object({
  action: z.string(),
  target: z.string(),
  observation: z.string(),
});

export type RecordObservationInput = z.infer<typeof RecordObservationParameters>;

export type RecordObservationTool = FunctionTool<
  unknown,
  typeof RecordObservationParameters,
  string
>;

export type EnvironmentActionInput = {
  action: string;
  target: string;
};

export type EnvironmentActionTool = {
  act: (input: EnvironmentActionInput) => Promise<string>;
};

export type ReactObservation = {
  iteration: number;
  thoughtOutput: string;
  action: string;
  target: string;
  observation: string;
};

export type ReactToolLoopResult = {
  task: string;
  iterations: number;
  stoppedBy: "finish" | "maxIterations";
  observations: Array<ReactObservation>;
  modelName: string;
};

export type RunReactToolLoopOptions = {
  task?: string;
  maxIterations?: number;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  actionTool?: EnvironmentActionTool;
};

const DEFAULT_TASK: string =
  "Answer a multi-hop question by searching, observing, and synthesizing.";

export const defaultEnvironmentActionTool: EnvironmentActionTool = {
  async act(input: EnvironmentActionInput): Promise<string> {
    return `Simulated observation for ${input.action} on ${input.target}.`;
  },
};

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
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function createRecordObservationTool(
  observations: Array<string>,
): RecordObservationTool {
  return tool({
    name: "record_observation",
    description:
      "Record the action, target, and observation produced by one ReAct step.",
    parameters: RecordObservationParameters,
    execute: async (input: RecordObservationInput): Promise<string> => {
      observations.push(
        `${input.action}:${input.target} -> ${input.observation}`,
      );
      return `recorded observation ${observations.length}`;
    },
  });
}

export function parseActionHint(output: string): EnvironmentActionInput {
  const match: RegExpMatchArray | null = output.match(
    /next action\s*:\s*([a-zA-Z_-]+)\s*:\s*([^\n]+)/i,
  );
  if (!match) {
    return {
      action: "search",
      target: "knowledge-base",
    };
  }

  return {
    action: match[1],
    target: match[2].trim(),
  };
}

export async function runOpenAiReactToolLoop(
  options: RunReactToolLoopOptions = {},
): Promise<ReactToolLoopResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const task: string = options.task?.trim() || DEFAULT_TASK;
  const maxIterations: number = options.maxIterations ?? 3;
  const actionTool: EnvironmentActionTool =
    options.actionTool ?? defaultEnvironmentActionTool;
  const rawObservationLog: Array<string> = [];
  const observations: Array<ReactObservation> = [];

  const reactAgent: Agent = new Agent({
    name: "ReasonAndActAgent",
    model: config.backendModel,
    instructions: [
      "Use a ReAct style loop.",
      "Explain the next useful action briefly.",
      "When ready to finish, include FINISH in the response.",
      "When more evidence is needed, include a line like next action: search:target.",
    ].join("\n"),
    tools: [createRecordObservationTool(rawObservationLog)],
  });

  let stoppedBy: "finish" | "maxIterations" = "maxIterations";
  for (let iteration = 1; iteration <= maxIterations; iteration += 1) {
    const input: string = [
      `Task: ${task}`,
      `Iteration: ${iteration} of ${maxIterations}`,
      "Observation history:",
      observations.length > 0
        ? observations
            .map(
              (entry: ReactObservation): string =>
                `${entry.iteration}. ${entry.action}:${entry.target} -> ${entry.observation}`,
            )
            .join("\n")
        : "No observations yet.",
    ].join("\n");

    const runResult: AgentRunResult = await runner.run(reactAgent, input, {
      maxTurns: 4,
    });
    const thoughtOutput: string = toTextOutput(runResult.finalOutput).trim();
    if (!thoughtOutput) {
      throw new Error("ReasonAndActAgent returned empty output.");
    }

    if (/FINISH/i.test(thoughtOutput)) {
      stoppedBy = "finish";
      break;
    }

    const actionInput: EnvironmentActionInput = parseActionHint(thoughtOutput);
    const observation: string = await actionTool.act(actionInput);
    rawObservationLog.push(
      `${actionInput.action}:${actionInput.target} -> ${observation}`,
    );
    observations.push({
      iteration,
      thoughtOutput,
      action: actionInput.action,
      target: actionInput.target,
      observation,
    });
  }

  return {
    task,
    iterations: observations.length,
    stoppedBy,
    observations,
    modelName: config.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiReactToolLoop()
    .then((result: ReactToolLoopResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
