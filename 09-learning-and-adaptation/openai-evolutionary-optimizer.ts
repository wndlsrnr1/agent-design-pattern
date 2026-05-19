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
 * 이 파일을 읽는 법: 9장 Learning and Adaptation의 AlphaEvolve/OpenEvolve 감각을
 * OpenAI Agents SDK의 proposal run과 deterministic evaluator로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 agent는 새 후보 코드를 제안할 수 있지만, 어떤 후보가 더 좋은지는 SDK가 자동 판단하지 않습니다.
 * `Runner.run()`은 candidate source를 만들고, evaluator는 점수와 테스트 통과 수를 돌려주며, archive는 평가된 후보를 저장합니다.
 * 이 세 부분을 나눠야 evolutionary loop를 네트워크 없는 테스트로도 검증할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `EvolutionProposalAgent`가 후보를 만들면 그 후보가 자동으로 best program이 되나요?
 * 풀이: 후보는 evaluator 점수를 받은 뒤 archive의 기존 후보들과 비교되어야 합니다.
 * 정답: 자동으로 best가 되지 않습니다.
 * 왜 이 문제가 필요한가: proposal과 selection을 구분해야 evolutionary optimization 흐름을 이해할 수 있기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 9의 AlphaEvolve/OpenEvolve 사례는 LLM이 후보를 만들고 자동 평가가 선택 압력으로 작동하는 구조입니다.
 * 이 파일은 전체 파일 진화나 분산 평가를 구현하지 않고, 하나의 `EvaluatedProgram` archive에서 best parent를 고른 뒤
 * OpenAI agent가 다음 candidate source를 제안하게 합니다. evaluator와 archive를 주입할 수 있어 API-free 테스트가 가능합니다.
 *
 * 이해 확인 문제:
 * 문제: 이 예제에서 진화하는 대상은 실제 운영 코드인가요, archive 안의 candidate source 문자열인가요?
 * 풀이: 안전한 학습 예제이므로 실제 파일을 바꾸지 않고 candidate source 문자열만 저장합니다.
 * 정답: archive 안의 candidate source 문자열입니다.
 * 왜 이 문제가 필요한가: evolutionary coding agent의 위험한 실행과 학습용 simulation을 구분하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `InMemoryEvolutionArchive`는 평가된 후보들을 보관합니다.
 * `runOpenAiEvolutionaryOptimizer()`는 현재 best program을 parent로 선택하고, `EvolutionProposalAgent`에게 새 source를 받습니다.
 * candidate source가 비어 있으면 오류를 내고, 정상 후보면 evaluator가 metrics를 만든 뒤 archive에 저장합니다.
 * 반복이 끝나면 가장 높은 score의 `bestProgram`을 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: empty candidate proposal에서 evaluator를 실행하지 않는 이유는 무엇인가요?
 * 풀이: 평가할 실제 후보가 없으므로 archive에 의미 없는 기록을 남기지 않아야 합니다.
 * 정답: 빈 후보는 evolution step으로 인정할 수 없기 때문입니다.
 * 왜 이 문제가 필요한가: selection 압력은 유효한 후보에만 적용되어야 함을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 파일은 Chapter 9의 evolutionary adaptation을 작은 OpenAI SDK workflow로 보여줍니다.
 * agent run은 후보 생성만 담당하고, evaluator는 객관 점수 역할을 하며, archive는 세대별 상태를 보존합니다.
 * 따라서 "LLM이 코드를 만든다"보다 중요한 학습 포인트는 "후보를 만들고 평가하고 선택하는 되먹임 구조"입니다.
 *
 * 이해 확인 문제:
 * 문제: runner, evaluator, archive를 분리하면 테스트에서 무엇을 확인할 수 있나요?
 * 풀이: 모델 호출 없이도 parent 선택, 후보 저장, best program selection이 올바른지 검증할 수 있습니다.
 * 정답: evolutionary loop의 결정적 상태 전이를 확인할 수 있습니다.
 * 왜 이 문제가 필요한가: OpenAI SDK wiring과 평가/저장 책임을 분리해서 읽기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: SDK run은 후보를 만들고, 평가는 별도 evaluator 책임입니다.
 * - 2단계에서 알아야 할 핵심: 이 예제는 실제 파일이 아니라 archive candidate source를 진화시킵니다.
 * - 원문이 말하는 핵심: AlphaEvolve/OpenEvolve식 agent는 생성과 자동 평가를 반복해 더 나은 후보를 찾습니다.
 * - 문제를 통해 확인해야 할 핵심: proposal, evaluation, archive, selection은 분리된 단계입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./09-learning-and-adaptation/openai-evolutionary-optimizer.ts
 */

const DEFAULT_ITERATIONS: number = 1;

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

/** CLI나 테스트에서 evolutionary workflow 입출력과 저장 상태를 짧게 관찰하기 위한 logger입니다. */
export type EvolutionaryOptimizerLogger = (message: string) => void;

/** evaluator가 candidate source를 평가한 결과입니다. */
export type CandidateMetrics = {
  score: number;
  testsPassed: number;
  latencyMs: number;
};

/** archive에 저장되는 평가 완료 후보입니다. */
export type EvaluatedProgram = {
  id: string;
  source: string;
  generation: number;
  metrics: CandidateMetrics;
  parentId?: string;
};

/** candidate source를 metrics로 바꾸는 seam입니다. */
export type CandidateEvaluator = {
  evaluate: (candidate: {
    id: string;
    source: string;
    generation: number;
    parentId?: string;
  }) => Promise<CandidateMetrics>;
};

/** evolutionary archive의 최소 저장 계약입니다. */
export type EvolutionArchive = {
  listEvaluatedPrograms: () => Array<EvaluatedProgram>;
  addEvaluatedProgram: (program: EvaluatedProgram) => Promise<void>;
};

/** evolutionary optimizer가 학습자에게 보여주는 세대별 후보와 최종 best program입니다. */
export type EvolutionaryOptimizerResult = {
  iterations: number;
  evaluatedPrograms: Array<EvaluatedProgram>;
  bestProgram: EvaluatedProgram;
  modelName: string;
};

/** 반복 수, archive, evaluator, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunEvolutionaryOptimizerOptions = {
  iterations?: number;
  archive?: EvolutionArchive;
  evaluator?: CandidateEvaluator;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: EvolutionaryOptimizerLogger;
  now?: () => number;
};

/** 외부 DB 대신 process memory에 evaluated programs를 저장하는 학습용 archive입니다. */
export class InMemoryEvolutionArchive implements EvolutionArchive {
  readonly #programs: Array<EvaluatedProgram>;

  constructor(initialPrograms: Array<EvaluatedProgram> = createDefaultPrograms()) {
    this.#programs = initialPrograms.map(
      (program: EvaluatedProgram): EvaluatedProgram => ({
        ...program,
        metrics: { ...program.metrics },
      }),
    );
  }

  listEvaluatedPrograms(): Array<EvaluatedProgram> {
    return this.#programs.map(
      (program: EvaluatedProgram): EvaluatedProgram => ({
        ...program,
        metrics: { ...program.metrics },
      }),
    );
  }

  async addEvaluatedProgram(program: EvaluatedProgram): Promise<void> {
    this.#programs.push({
      ...program,
      metrics: { ...program.metrics },
    });
  }
}

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 archive나 CLI에 넣을 수 있게 텍스트로 바꿉니다. */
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

/** logger가 있을 때만 evolutionary optimizer 흐름 로그를 남깁니다. */
export function writeEvolutionaryOptimizerLog(
  logger: EvolutionaryOptimizerLogger | undefined,
  message: string,
): void {
  logger?.(`[evo] ${message}`);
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

/** Chapter 9 AlphaEvolve/OpenEvolve 사례를 작게 재현하기 위한 기본 후보 archive입니다. */
export function createDefaultPrograms(): Array<EvaluatedProgram> {
  const programs: Array<EvaluatedProgram> = [
    {
      id: "seed-readable",
      source: "function solve(input) { return input.slice().sort(); }",
      generation: 0,
      metrics: {
        score: 0.52,
        testsPassed: 6,
        latencyMs: 60,
      },
    },
    {
      id: "seed-faster",
      source: "function solve(input) { return quickSort(input); }",
      generation: 0,
      metrics: {
        score: 0.68,
        testsPassed: 7,
        latencyMs: 28,
      },
    },
  ];
  return programs;
}

/** archive에서 다음 proposal의 parent가 될 최고 점수 후보를 고릅니다. */
export function selectBestProgram(
  programs: Array<EvaluatedProgram>,
): EvaluatedProgram {
  if (programs.length === 0) {
    throw new Error("Evolution archive is empty.");
  }

  let selected: EvaluatedProgram = programs[0];
  for (const program of programs.slice(1)) {
    if (program.metrics.score > selected.metrics.score) {
      selected = program;
    }
  }
  return {
    ...selected,
    metrics: { ...selected.metrics },
  };
}

/** CLI 실행에서 candidate 평가를 보여주기 위한 deterministic evaluator입니다. */
export class HeuristicCandidateEvaluator implements CandidateEvaluator {
  async evaluate(candidate: {
    id: string;
    source: string;
    generation: number;
    parentId?: string;
  }): Promise<CandidateMetrics> {
    const source: string = candidate.source.toLowerCase();
    const hasCutoff: boolean = source.includes("cutoff") || source.includes("cache");
    const metrics: CandidateMetrics = {
      score: hasCutoff ? 0.82 : 0.62,
      testsPassed: hasCutoff ? 9 : 7,
      latencyMs: hasCutoff ? 20 : 35,
    };
    return metrics;
  }
}

/**
 * LLM proposal과 deterministic evaluator를 반복해 가장 높은 score의 candidate source를 찾습니다.
 * 호출자는 테스트나 CLI이고, 결과는 evolutionary optimization을 안전한 archive update로 읽는 학습 자료가 됩니다.
 */
export async function runOpenAiEvolutionaryOptimizer(
  options: RunEvolutionaryOptimizerOptions = {},
): Promise<EvolutionaryOptimizerResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const archive: EvolutionArchive =
    options.archive ?? new InMemoryEvolutionArchive();
  const evaluator: CandidateEvaluator =
    options.evaluator ?? new HeuristicCandidateEvaluator();
  const iterations: number = options.iterations ?? DEFAULT_ITERATIONS;
  const logger: EvolutionaryOptimizerLogger | undefined = options.logger;
  const now: () => number = options.now ?? (() => Date.now());

  const proposalAgent: Agent = new Agent({
    name: "EvolutionProposalAgent",
    model: config.backendModel,
    instructions: [
      "You propose one improved candidate source string.",
      "Return only the candidate source.",
      "Do not execute code or modify files.",
    ].join("\n"),
  });

  for (let iteration: number = 1; iteration <= iterations; iteration += 1) {
    const currentPrograms: Array<EvaluatedProgram> =
      archive.listEvaluatedPrograms();
    writeEvolutionaryOptimizerLog(
      logger,
      `store:list iteration=${iteration} programs=${currentPrograms.length}`,
    );
    const parent: EvaluatedProgram = selectBestProgram(currentPrograms);
    writeEvolutionaryOptimizerLog(
      logger,
      `store:selected parent=${parent.id} score=${parent.metrics.score}`,
    );
    const proposalInput: string = [
      `Iteration: ${iteration}`,
      "Best parent:",
      JSON.stringify(parent, null, 2),
      "",
      "Archive:",
      JSON.stringify(currentPrograms, null, 2),
    ].join("\n");
    writeEvolutionaryOptimizerLog(
      logger,
      `request:proposal agent=${proposalAgent.name} input="${toLogPreview(
        proposalInput,
      )}"`,
    );
    const proposalRun: AgentRunResult = await runner.run(
      proposalAgent,
      proposalInput,
      { maxTurns: 4 },
    );
    writeEvolutionaryOptimizerLog(
      logger,
      `response:proposal output="${toLogPreview(proposalRun.finalOutput)}"`,
    );
    const source: string = toTextOutput(proposalRun.finalOutput).trim();
    if (source.length === 0) {
      throw new Error("EvolutionProposalAgent returned an empty candidate.");
    }

    const candidate = {
      id: `candidate-${iteration}-${now()}`,
      source,
      generation: parent.generation + 1,
      parentId: parent.id,
    };
    writeEvolutionaryOptimizerLog(
      logger,
      `request:evaluator candidate=${candidate.id} parent=${parent.id}`,
    );
    const metrics: CandidateMetrics = await evaluator.evaluate(candidate);
    writeEvolutionaryOptimizerLog(
      logger,
      `response:evaluator score=${metrics.score} tests=${metrics.testsPassed} latencyMs=${metrics.latencyMs}`,
    );
    const evaluatedCandidate: EvaluatedProgram = {
      ...candidate,
      metrics,
    };
    writeEvolutionaryOptimizerLog(
      logger,
      `store:add id=${evaluatedCandidate.id} generation=${evaluatedCandidate.generation}`,
    );
    await archive.addEvaluatedProgram(evaluatedCandidate);
    writeEvolutionaryOptimizerLog(
      logger,
      `store:state programs=${archive.listEvaluatedPrograms().length} latest=${evaluatedCandidate.id}`,
    );
  }

  const evaluatedPrograms: Array<EvaluatedProgram> =
    archive.listEvaluatedPrograms();
  const bestProgram: EvaluatedProgram = selectBestProgram(evaluatedPrograms);
  writeEvolutionaryOptimizerLog(
    logger,
    `store:best id=${bestProgram.id} score=${bestProgram.metrics.score}`,
  );
  const result: EvolutionaryOptimizerResult = {
    iterations,
    evaluatedPrograms,
    bestProgram,
    modelName: config.backendModel,
  };
  return result;
}

/** evolutionary optimizer 실행 결과를 best program과 archive 중심으로 보여줍니다. */
export function formatEvolutionaryOptimizerResult(
  result: EvolutionaryOptimizerResult,
): string {
  const report: string = [
    `Iterations: ${result.iterations}`,
    `Model: ${result.modelName}`,
    `Best program: ${result.bestProgram.id}`,
    "",
    "### Best metrics",
    JSON.stringify(result.bestProgram.metrics, null, 2),
    "",
    "### Best source",
    result.bestProgram.source,
    "",
    "### Archive size",
    String(result.evaluatedPrograms.length),
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiEvolutionaryOptimizer({ logger: console.error })
    .then((result: EvolutionaryOptimizerResult): void => {
      console.log(formatEvolutionaryOptimizerResult(result));
    })
    .catch(reportCliError);
}
