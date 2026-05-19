import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 9장 Learning and Adaptation의 online feedback loop를 OpenAI Agents SDK의
 * 명시적 Runner chaining과 instruction store update로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Runner.run()`은 한 번의 agent 실행 결과를 `finalOutput`으로 돌려줍니다.
 * 이 값은 모델 내부 기억에 자동 저장되지 않습니다. 따라서 agent가 경험으로부터 배우는 흐름을 만들려면
 * workflow가 응답, feedback, score를 직접 저장하고, 다음 `Runner.run()` 입력이나 instructions에 다시 넣어야 합니다.
 *
 * 이해 확인 문제:
 * 문제: `Runner.run()`이 만든 답변은 다음 실행의 instructions로 자동 반영되나요?
 * 풀이: `finalOutput`은 반환값입니다. 다음 실행에 쓰려면 store에 저장하거나 input으로 다시 연결해야 합니다.
 * 정답: 자동 반영되지 않습니다.
 * 왜 이 문제가 필요한가: online learning을 모델 내부 변화가 아니라 workflow state update로 읽기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * 이 파일은 Chapter 9의 "경험을 보고 행동을 바꾼다"는 개념을 실제 fine-tuning 없이 표현합니다.
 * `OnlineFeedbackAgent`가 현재 instructions로 답하고, `FeedbackEvaluator`가 점수를 매긴 뒤,
 * 점수가 기준보다 낮으면 `OnlineInstructionAdaptationAgent`가 다음 실행에 쓸 instructions를 제안합니다.
 * Codex 호환 Codex backend runner와 Runner는 실제 실행 경로이고, 테스트에서는 같은 run 계약을 가진 fake runner를 넣습니다.
 *
 * 이해 확인 문제:
 * 문제: 낮은 feedback score가 나왔을 때 이 예제에서 바뀌는 것은 모델 가중치인가요, instruction store 값인가요?
 * 풀이: 이 코드는 학습용 안전 예제라 모델을 학습시키지 않고 저장된 instructions만 바꿉니다.
 * 정답: instruction store 값입니다.
 * 왜 이 문제가 필요한가: learning pattern과 model training을 구분하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `AdaptiveInstructionStore`는 현재 행동 규칙과 interaction 기록을 보관합니다.
 * `runOpenAiOnlineFeedbackLoop()`는 현재 instructions로 답변을 만들고, feedback evaluator로 점수를 얻고,
 * 필요할 때 adaptation agent를 한 번 더 실행해 instructions를 갱신합니다. 마지막에는 interaction record를 남겨
 * "경험 -> 평가 -> 다음 행동 규칙"의 흐름을 추적할 수 있게 합니다.
 *
 * 이해 확인 문제:
 * 문제: interaction record에 `instructionsBefore`와 `instructionsAfter`가 함께 들어가는 이유는 무엇인가요?
 * 풀이: 어떤 경험이 어떤 행동 규칙 변화로 이어졌는지 비교해야 adaptation을 학습 자료로 볼 수 있습니다.
 * 정답: feedback 전후의 행동 규칙 변화를 추적하기 위해서입니다.
 * 왜 이 문제가 필요한가: learning은 결과 저장뿐 아니라 변화 기록까지 포함한다는 점을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Chapter 9의 online learning은 agent가 새 경험을 만나면 다음 행동을 조정한다는 생각입니다.
 * OpenAI Agents SDK 코드에서는 그 조정이 `Runner.run()` 하나로 자동 발생하지 않습니다.
 * 그래서 이 파일은 답변 생성 run, feedback 평가, adaptation run, store update를 분리합니다.
 * 이 구조를 보면 모델 호출과 학습 상태 변경이 서로 다른 책임임을 알 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: 이 workflow에서 feedback evaluator를 runner와 분리한 이유는 무엇인가요?
 * 풀이: 답변 생성과 품질 평가를 분리하면 테스트에서 네트워크 없이 점수를 고정하고 adaptation 조건을 검증할 수 있습니다.
 * 정답: 평가 기준을 명시하고 API-free 테스트 seam을 만들기 위해서입니다.
 * 왜 이 문제가 필요한가: 학습 loop의 평가 단계가 모델 응답과 같은 책임이 아니라는 점을 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Runner.run()` 결과는 직접 저장해야 다음 실행에 영향을 줍니다.
 * - 2단계에서 알아야 할 핵심: 이 예제의 adaptation은 모델 학습이 아니라 instruction store update입니다.
 * - 원문이 말하는 핵심: agent는 feedback을 경험으로 삼아 다음 행동을 조정합니다.
 * - 문제를 통해 확인해야 할 핵심: 응답 생성, 평가, 규칙 갱신, 기록 저장은 서로 다른 단계입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./09-learning-and-adaptation/openai-online-feedback-loop.ts
 */

const DEFAULT_TASK: string = "Explain how an adaptive agent improves after user feedback.";
const DEFAULT_FEEDBACK: string =
  "The answer should be more actionable and show the next step clearly.";
const DEFAULT_INSTRUCTION_KEY: string = "learning_agent";
const DEFAULT_INSTRUCTIONS: string =
  "Answer clearly, keep the scope small, and include one concrete next action.";
const DEFAULT_SUCCESS_THRESHOLD: number = 100;

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** feedback evaluator가 답변 품질을 판단할 때 받는 입력 계약입니다. */
export type FeedbackEvaluationInput = {
  task: string;
  answer: string;
  feedback: string;
};

/** online adaptation 기준이 되는 점수와 판단 이유입니다. */
export type FeedbackScore = {
  score: number;
  reason: string;
};

/** 답변 생성과 분리된 평가 seam입니다. 테스트는 이 계약을 fake로 구현합니다. */
export type FeedbackEvaluator = {
  evaluate: (input: FeedbackEvaluationInput) => Promise<FeedbackScore>;
};

/** CLI나 테스트에서 workflow 입출력과 저장 상태를 짧게 관찰하기 위한 logger입니다. */
export type OnlineFeedbackLogger = (message: string) => void;

/** feedback loop가 남기는 경험 기록입니다. */
export type InteractionRecord = {
  task: string;
  answer: string;
  feedback: string;
  score: number;
  scoreReason: string;
  adapted: boolean;
  instructionsBefore: string;
  instructionsAfter: string;
  timestamp: number;
};

/** 현재 instructions와 interaction history를 저장하는 최소 계약입니다. */
export type AdaptiveInstructionStore = {
  get: (key: string) => Promise<string | undefined>;
  put: (key: string, instructions: string) => Promise<void>;
  recordInteraction: (record: InteractionRecord) => Promise<void>;
};

/** online feedback workflow가 학습자에게 보여주는 최종 결과입니다. */
export type OnlineFeedbackLoopResult = {
  task: string;
  feedback: string;
  answer: string;
  score: FeedbackScore;
  adapted: boolean;
  instructionsBefore: string;
  instructionsAfter: string;
  record: InteractionRecord;
  modelName: string;
};

/** task, feedback, 저장소, evaluator, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunOnlineFeedbackLoopOptions = {
  task?: string;
  feedback?: string;
  instructionKey?: string;
  successThreshold?: number;
  store?: AdaptiveInstructionStore;
  evaluator?: FeedbackEvaluator;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: OnlineFeedbackLogger;
  now?: () => number;
};

/** 외부 DB 대신 process memory에 instructions와 interaction을 저장하는 학습용 store입니다. */
export class InMemoryAdaptiveInstructionStore implements AdaptiveInstructionStore {
  readonly #instructionsByKey: Map<string, string>;
  readonly #interactions: Array<InteractionRecord>;

  constructor(initialInstructions: Record<string, string> = {}) {
    this.#instructionsByKey = new Map<string, string>(
      Object.entries(initialInstructions),
    );
    this.#interactions = [];
  }

  async get(key: string): Promise<string | undefined> {
    return this.#instructionsByKey.get(key);
  }

  async put(key: string, instructions: string): Promise<void> {
    this.#instructionsByKey.set(key, instructions);
  }

  async recordInteraction(record: InteractionRecord): Promise<void> {
    this.#interactions.push({ ...record });
  }

  listInteractions(): Array<InteractionRecord> {
    return this.#interactions.map(
      (record: InteractionRecord): InteractionRecord => ({ ...record }),
    );
  }
}

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 store나 CLI에 넣을 수 있게 텍스트로 바꿉니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 긴 prompt/output을 한 줄 로그에 들어갈 만큼만 줄입니다. */
export function toLogPreview(value: unknown, maxLength: number = 120): string {
  const text: string = toTextOutput(value).replace(/\s+/g, " ").trim();
  if (text.length <= maxLength) {
    return text;
  }

  return `${text.slice(0, maxLength - 3)}...`;
}

/** logger가 있을 때만 online feedback 흐름 로그를 남깁니다. */
export function writeOnlineFeedbackLog(
  logger: OnlineFeedbackLogger | undefined,
  message: string,
): void {
  logger?.(`[ofl] ${message}`);
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 예제가 실행되지 않게 합니다. */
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

/** CLI 실행 중 생긴 오류를 학습자가 읽기 쉬운 한 줄 메시지로 보여줍니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/** 네트워크 없는 기본 평가기입니다. CLI 예제에서 feedback loop 조건을 단순하고 예측 가능하게 보여줍니다. */
export class KeywordFeedbackEvaluator implements FeedbackEvaluator {
  async evaluate(input: FeedbackEvaluationInput): Promise<FeedbackScore> {
    const normalizedAnswer: string = input.answer.toLowerCase();
    const hasActionWord: boolean =
      normalizedAnswer.includes("step") ||
      normalizedAnswer.includes("action") ||
      normalizedAnswer.includes("next");
    const score: number = hasActionWord ? 0.85 : 0.55;
    const reason: string = hasActionWord
      ? "The answer includes an actionable next step."
      : "The answer needs a clearer next step.";
    return { score, reason };
  }
}

/**
 * feedback 점수가 낮으면 다음 실행 규칙을 갱신합니다.
 * 호출자는 테스트나 CLI이고, 결과는 README와 설명 문서에서 online adaptation 흐름을 보여주는 학습 자료로 사용됩니다.
 */
export async function runOpenAiOnlineFeedbackLoop(
  options: RunOnlineFeedbackLoopOptions = {},
): Promise<OnlineFeedbackLoopResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const task: string = options.task?.trim() || DEFAULT_TASK;
  const feedback: string = options.feedback?.trim() || DEFAULT_FEEDBACK;
  const instructionKey: string =
    options.instructionKey?.trim() || DEFAULT_INSTRUCTION_KEY;
  const threshold: number = options.successThreshold ?? DEFAULT_SUCCESS_THRESHOLD;
  const store: AdaptiveInstructionStore =
    options.store ??
    new InMemoryAdaptiveInstructionStore({
      [instructionKey]: DEFAULT_INSTRUCTIONS,
    });
  const evaluator: FeedbackEvaluator =
    options.evaluator ?? new KeywordFeedbackEvaluator();
  const logger: OnlineFeedbackLogger | undefined = options.logger;
  const now: () => number = options.now ?? (() => Date.now());
  const instructionsBefore: string =
    (await store.get(instructionKey)) ?? DEFAULT_INSTRUCTIONS;
  writeOnlineFeedbackLog(
    logger,
    `store:get key=${instructionKey} instructions="${toLogPreview(instructionsBefore)}"`,
  );

  const answerAgent: Agent = new Agent({
    name: "OnlineFeedbackAgent",
    model: config.backendModel,
    instructions: [
      "You are an adaptive study assistant.",
      "Follow the procedural instructions supplied in the user message.",
      "Return only the answer to the task.",
    ].join("\n"),
  });
  const answerInput: string = [
    "Current instructions:",
    instructionsBefore,
    "",
    `Task: ${task}`,
  ].join("\n");
  writeOnlineFeedbackLog(
    logger,
    `request:answer agent=${answerAgent.name} input="${toLogPreview(answerInput)}"`,
  );
  const answerRun: AgentRunResult = await runner.run(answerAgent, answerInput, {
    maxTurns: 4,
  });
  writeOnlineFeedbackLog(
    logger,
    `response:answer output="${toLogPreview(answerRun.finalOutput)}"`,
  );
  const answer: string = toTextOutput(answerRun.finalOutput).trim();
  if (answer.length === 0) {
    throw new Error("OnlineFeedbackAgent completed without an answer.");
  }

  writeOnlineFeedbackLog(
    logger,
    `request:evaluator feedback="${toLogPreview(feedback, 80)}" answer="${toLogPreview(
      answer,
      80,
    )}"`,
  );
  const score: FeedbackScore = await evaluator.evaluate({
    task,
    answer,
    feedback,
  });
  writeOnlineFeedbackLog(
    logger,
    `response:evaluator score=${score.score} reason="${toLogPreview(
      score.reason,
      80,
    )}"`,
  );
  let instructionsAfter: string = instructionsBefore;
  let adapted: boolean = false;

  if (score.score < threshold) {
    const adaptationAgent: Agent = new Agent({
      name: "OnlineInstructionAdaptationAgent",
      model: config.backendModel,
      instructions: [
        "You improve future instructions from one interaction.",
        "Return only the updated instructions.",
        "Do not claim that model weights were changed.",
      ].join("\n"),
    });
    const adaptationInput: string = [
      "Current instructions:",
      instructionsBefore,
      "",
      `Task: ${task}`,
      "",
      "Answer:",
      answer,
      "",
      `Feedback: ${feedback}`,
      `score: ${score.score}`,
      `Reason: ${score.reason}`,
    ].join("\n");
    writeOnlineFeedbackLog(
      logger,
      `request:adaptation agent=${adaptationAgent.name} input="${toLogPreview(
        adaptationInput,
      )}"`,
    );
    const adaptationRun: AgentRunResult = await runner.run(
      adaptationAgent,
      adaptationInput,
      { maxTurns: 4 },
    );
    writeOnlineFeedbackLog(
      logger,
      `response:adaptation output="${toLogPreview(adaptationRun.finalOutput)}"`,
    );
    instructionsAfter = toTextOutput(adaptationRun.finalOutput).trim();
    if (instructionsAfter.length === 0) {
      throw new Error("OnlineInstructionAdaptationAgent returned empty instructions.");
    }
    await store.put(instructionKey, instructionsAfter);
    writeOnlineFeedbackLog(
      logger,
      `store:put key=${instructionKey} instructions="${toLogPreview(
        instructionsAfter,
      )}"`,
    );
    adapted = true;
  } else {
    writeOnlineFeedbackLog(
      logger,
      `store:keep key=${instructionKey} score=${score.score}`,
    );
  }

  const record: InteractionRecord = {
    task,
    answer,
    feedback,
    score: score.score,
    scoreReason: score.reason,
    adapted,
    instructionsBefore,
    instructionsAfter,
    timestamp: now(),
  };
  await store.recordInteraction(record);
  writeOnlineFeedbackLog(
    logger,
    `store:record adapted=${String(adapted)} timestamp=${record.timestamp}`,
  );

  const result: OnlineFeedbackLoopResult = {
    task,
    feedback,
    answer,
    score,
    adapted,
    instructionsBefore,
    instructionsAfter,
    record,
    modelName: config.backendModel,
  };
  return result;
}

/** online feedback loop 실행 결과를 경험 기록과 instruction 변화 중심으로 보여줍니다. */
export function formatOnlineFeedbackLoopResult(
  result: OnlineFeedbackLoopResult,
): string {
  const report: string = [
    `Task: ${result.task}`,
    `Feedback: ${result.feedback}`,
    `Model: ${result.modelName}`,
    `Adapted: ${String(result.adapted)}`,
    "",
    "### Answer",
    result.answer,
    "",
    "### Score",
    JSON.stringify(result.score, null, 2),
    "",
    "### Instructions before",
    result.instructionsBefore,
    "",
    "### Instructions after",
    result.instructionsAfter,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiOnlineFeedbackLoop({ logger: console.error })
    .then((result: OnlineFeedbackLoopResult): void => {
      console.log(formatOnlineFeedbackLoopResult(result));
    })
    .catch(reportCliError);
}
