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
 * Run:
 * node --env-file=.env --experimental-strip-types ./09-learning-and-adaptation/openai-self-improving-coding-agent.ts
 */

const DEFAULT_TASK: string =
  "Improve a coding agent so it makes smaller, evidence-backed edits.";

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** CLI와 테스트에서 self-improvement 흐름을 짧게 관찰하기 위한 로그 함수입니다. */
export type SelfImprovementLogger = (message: string) => void;

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** SICA archive에 저장되는 한 agent 버전과 성능 지표입니다. */
export type AgentVersion = {
  id: string;
  instructions: string;
  benchmarkScore: number;
  successRate: number;
  latencyMs: number;
  costUnits: number;
  notes: string;
};

/** evaluator가 candidate version을 benchmark한 결과입니다. */
export type BenchmarkResult = {
  versionId: string;
  benchmarkScore: number;
  successRate: number;
  latencyMs: number;
  costUnits: number;
};

/** proposal을 benchmark 지표로 바꾸는 seam입니다. */
export type BenchmarkEvaluator = {
  evaluate: (candidate: AgentVersion) => Promise<BenchmarkResult>;
};

/** self-improvement loop를 계속할지 중단할지 결정하는 overseer 계약입니다. */
export type OverseerDecision =
  | {
      action: "continue";
      reason: string;
    }
  | {
      action: "cancel";
      reason: string;
    };

/** 반복, 정체, 위험 신호를 archive 반영 전에 검토합니다. */
export type Overseer = {
  review: (input: {
    selectedVersion: AgentVersion;
    proposal: string;
    archive: Array<AgentVersion>;
  }) => Promise<OverseerDecision>;
};

/** version archive의 최소 저장 계약입니다. */
export type SelfImprovementArchive = {
  listVersions: () => Array<AgentVersion>;
  addVersion: (version: AgentVersion) => Promise<void>;
};

/** self-improvement workflow가 학습자에게 보여주는 선택, 제안, 평가, archive 변화입니다. */
export type SelfImprovingCodingAgentResult = {
  task: string;
  selectedVersion: AgentVersion;
  candidate: AgentVersion;
  benchmark: BenchmarkResult;
  overseerDecision: OverseerDecision;
  archiveSize: number;
  modelName: string;
};

/** task, archive, overseer, evaluator, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunSelfImprovingCodingAgentOptions = {
  task?: string;
  archive?: SelfImprovementArchive;
  evaluator?: BenchmarkEvaluator;
  overseer?: Overseer;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: SelfImprovementLogger;
  now?: () => number;
};

/** 외부 DB 대신 process memory에 agent versions를 저장하는 학습용 archive입니다. */
export class InMemorySelfImprovementArchive implements SelfImprovementArchive {
  readonly #versions: Array<AgentVersion>;

  constructor(initialVersions: Array<AgentVersion> = createDefaultAgentVersions()) {
    this.#versions = initialVersions.map(
      (version: AgentVersion): AgentVersion => ({ ...version }),
    );
  }

  listVersions(): Array<AgentVersion> {
    return this.#versions.map(
      (version: AgentVersion): AgentVersion => ({ ...version }),
    );
  }

  async addVersion(version: AgentVersion): Promise<void> {
    this.#versions.push({ ...version });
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

/** logger가 있을 때만 짧은 상태 로그를 남깁니다. */
export function writeSelfImprovementLog(
  logger: SelfImprovementLogger | undefined,
  message: string,
): void {
  logger?.(`[sica] ${message}`);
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

/** Chapter 9 SICA 사례를 작게 재현하기 위한 기본 archive입니다. */
export function createDefaultAgentVersions(): Array<AgentVersion> {
  const versions: Array<AgentVersion> = [
    {
      id: "baseline-overwrite",
      instructions: "Use whole-file overwrite edits and inspect results afterward.",
      benchmarkScore: 0.48,
      successRate: 0.45,
      latencyMs: 5000,
      costUnits: 18,
      notes: "Simple but wasteful baseline.",
    },
    {
      id: "targeted-diff",
      instructions: "Use targeted diffs, inspect nearby symbols, and verify tests.",
      benchmarkScore: 0.72,
      successRate: 0.7,
      latencyMs: 1800,
      costUnits: 8,
      notes: "Better balance of quality and cost.",
    },
  ];
  return versions;
}

/** score, success, latency, cost를 함께 보는 Chapter 9용 fitness 값입니다. */
export function calculateVersionFitness(version: AgentVersion): number {
  const fitness: number =
    version.benchmarkScore +
    version.successRate -
    version.latencyMs / 10_000 -
    version.costUnits / 100;
  return fitness;
}

/** SICA archive에서 다음 self-improvement의 출발점이 될 버전을 고릅니다. */
export function selectBestAgentVersion(
  versions: Array<AgentVersion>,
): AgentVersion {
  if (versions.length === 0) {
    throw new Error("Self-improvement archive is empty.");
  }

  let selected: AgentVersion = versions[0];
  for (const version of versions.slice(1)) {
    if (calculateVersionFitness(version) > calculateVersionFitness(selected)) {
      selected = version;
    }
  }
  return { ...selected };
}

/** CLI 실행에서 benchmark 단계를 보여주기 위한 deterministic evaluator입니다. */
export class HeuristicBenchmarkEvaluator implements BenchmarkEvaluator {
  async evaluate(candidate: AgentVersion): Promise<BenchmarkResult> {
    const usesDiff: boolean = candidate.instructions.toLowerCase().includes("diff");
    const benchmark: BenchmarkResult = {
      versionId: candidate.id,
      benchmarkScore: usesDiff ? 0.78 : 0.58,
      successRate: usesDiff ? 0.74 : 0.55,
      latencyMs: usesDiff ? 1600 : 3000,
      costUnits: usesDiff ? 7 : 12,
    };
    return benchmark;
  }
}

/** CLI 실행에서 반복 proposal을 중단하는 간단한 overseer입니다. */
export class StagnationOverseer implements Overseer {
  async review(input: {
    selectedVersion: AgentVersion;
    proposal: string;
    archive: Array<AgentVersion>;
  }): Promise<OverseerDecision> {
    const normalizedProposal: string = input.proposal.trim().toLowerCase();
    const repeated: boolean = input.archive.some(
      (version: AgentVersion): boolean =>
        version.instructions.trim().toLowerCase() === normalizedProposal,
    );
    if (repeated) {
      return {
        action: "cancel",
        reason: "Stagnation detected because the proposal repeats an archived version.",
      };
    }
    return {
      action: "continue",
      reason: "Proposal differs from archived versions.",
    };
  }
}

/**
 * SICA식 self-improvement cycle을 파일 변경 없이 메모리 archive에만 반영합니다.
 * 호출자는 테스트나 CLI이고, 결과는 archive 기반 learning loop를 설명하는 학습 자료가 됩니다.
 */
export async function runOpenAiSelfImprovingCodingAgent(
  options: RunSelfImprovingCodingAgentOptions = {},
): Promise<SelfImprovingCodingAgentResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const archive: SelfImprovementArchive =
    options.archive ?? new InMemorySelfImprovementArchive();
  const evaluator: BenchmarkEvaluator =
    options.evaluator ?? new HeuristicBenchmarkEvaluator();
  const overseer: Overseer = options.overseer ?? new StagnationOverseer();
  const logger: SelfImprovementLogger | undefined = options.logger;
  const now: () => number = options.now ?? (() => Date.now());
  const task: string = options.task?.trim() || DEFAULT_TASK;
  const versions: Array<AgentVersion> = archive.listVersions();
  writeSelfImprovementLog(logger, `store:list versions=${versions.length}`);
  const selectedVersion: AgentVersion = selectBestAgentVersion(versions);
  writeSelfImprovementLog(logger, `store:selected id=${selectedVersion.id}`);

  const plannerAgent: Agent = new Agent({
    name: "SelfImprovementPlannerAgent",
    model: config.backendModel,
    instructions: [
      "You propose safer future instructions for a coding agent.",
      "Return only the proposed instructions.",
      "Do not modify files, execute commands, or claim benchmark success.",
    ].join("\n"),
  });
  const plannerInput: string = [
    `Task: ${task}`,
    "",
    "Selected archived version:",
    JSON.stringify(selectedVersion, null, 2),
    "",
    "Archive summary:",
    JSON.stringify(versions, null, 2),
  ].join("\n");
  writeSelfImprovementLog(
    logger,
    `request:planner agent=${plannerAgent.name} input="${toLogPreview(plannerInput)}"`,
  );
  const proposalRun: AgentRunResult = await runner.run(plannerAgent, plannerInput, {
    maxTurns: 4,
  });
  writeSelfImprovementLog(
    logger,
    `response:planner output="${toLogPreview(proposalRun.finalOutput)}"`,
  );
  const proposal: string = toTextOutput(proposalRun.finalOutput).trim();
  if (proposal.length === 0) {
    throw new Error("SelfImprovementPlannerAgent returned an empty proposal.");
  }

  writeSelfImprovementLog(
    logger,
    `request:overseer selected=${selectedVersion.id} proposal="${toLogPreview(proposal)}"`,
  );
  const overseerDecision: OverseerDecision = await overseer.review({
    selectedVersion,
    proposal,
    archive: versions,
  });
  writeSelfImprovementLog(
    logger,
    `response:overseer action=${overseerDecision.action} reason="${toLogPreview(
      overseerDecision.reason,
      80,
    )}"`,
  );
  if (overseerDecision.action === "cancel") {
    throw new Error(`Overseer cancelled self-improvement: ${overseerDecision.reason}`);
  }

  const candidate: AgentVersion = {
    id: `${selectedVersion.id}-candidate-${now()}`,
    instructions: proposal,
    benchmarkScore: 0,
    successRate: 0,
    latencyMs: 0,
    costUnits: 0,
    notes: `Proposed from ${selectedVersion.id}.`,
  };
  writeSelfImprovementLog(logger, `request:evaluator candidate=${candidate.id}`);
  const benchmark: BenchmarkResult = await evaluator.evaluate(candidate);
  writeSelfImprovementLog(
    logger,
    `response:evaluator score=${benchmark.benchmarkScore} success=${benchmark.successRate} latencyMs=${benchmark.latencyMs} cost=${benchmark.costUnits}`,
  );
  const evaluatedCandidate: AgentVersion = {
    ...candidate,
    benchmarkScore: benchmark.benchmarkScore,
    successRate: benchmark.successRate,
    latencyMs: benchmark.latencyMs,
    costUnits: benchmark.costUnits,
  };
  writeSelfImprovementLog(logger, `store:add id=${evaluatedCandidate.id}`);
  await archive.addVersion(evaluatedCandidate);
  writeSelfImprovementLog(
    logger,
    `store:state versions=${archive.listVersions().length} latest=${evaluatedCandidate.id}`,
  );

  const result: SelfImprovingCodingAgentResult = {
    task,
    selectedVersion,
    candidate: evaluatedCandidate,
    benchmark,
    overseerDecision,
    archiveSize: archive.listVersions().length,
    modelName: config.backendModel,
  };
  return result;
}

/** self-improvement 실행 결과를 archive 변화와 benchmark 중심으로 보여줍니다. */
export function formatSelfImprovingCodingAgentResult(
  result: SelfImprovingCodingAgentResult,
): string {
  const report: string = [
    `Task: ${result.task}`,
    `Model: ${result.modelName}`,
    `Selected version: ${result.selectedVersion.id}`,
    `Candidate version: ${result.candidate.id}`,
    `Archive size: ${result.archiveSize}`,
    "",
    "### Overseer decision",
    JSON.stringify(result.overseerDecision, null, 2),
    "",
    "### Candidate instructions",
    result.candidate.instructions,
    "",
    "### Benchmark",
    JSON.stringify(result.benchmark, null, 2),
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiSelfImprovingCodingAgent({ logger: console.error })
    .then((result: SelfImprovingCodingAgentResult): void => {
      console.log(formatSelfImprovingCodingAgentResult(result));
    })
    .catch(reportCliError);
}
