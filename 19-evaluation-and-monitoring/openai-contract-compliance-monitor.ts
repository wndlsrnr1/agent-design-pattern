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
 * 이 파일을 읽는 법: 19장 Evaluation and Monitoring의 "formal contract와 compliance monitoring"을
 * OpenAI Agents SDK의 revision/escalation agent와 TypeScript 계약 검증 loop로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Agent`는 계약 위반을 설명하거나 수정 지시를 만들 수 있지만, 계약의 필수 deliverable,
 * 허용 data source, quality threshold 같은 hard check는 TypeScript workflow가 먼저 계산해야 합니다. 이 파일은
 * `Runner.run()`을 compliance 판단 자체가 아니라 revision feedback과 escalation message를 생성하는 단계로 제한합니다.
 *
 * 이해 확인 문제:
 * 문제: contract의 필수 산출물 누락을 agent 자연어 판단에만 맡기면 어떤 문제가 있나요?
 * 풀이: 같은 evidence라도 모델 출력이 흔들릴 수 있어 audit 가능한 pass/fail 기준이 약해집니다.
 * 정답: deterministic compliance check가 사라집니다.
 * 왜 이 문제가 필요한가: 19장의 contractor 관점은 verifiable terms를 명시적으로 확인하는 데 초점이 있기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 19는 단순 prompt-driven agent보다 formalized contract, negotiation, iterative execution, subcontract 같은
 * 구조가 mission-critical 신뢰성을 높인다고 설명합니다. 이 파일은 master contract의 deliverable과 data source를 검사하고,
 * data source가 계약 밖이면 negotiation이 필요하다고 표시하며, quality나 deliverable이 부족하면 제한된 iteration으로 revision을 시도합니다.
 *
 * 이해 확인 문제:
 * 문제: unapproved data source를 단순 실패가 아니라 negotiation_needed로 분리하는 이유는 무엇인가요?
 * 풀이: 계약 조건을 바꾸거나 credential을 제공할지 사용자와 합의해야 하는 상황이기 때문입니다.
 * 정답: 실행 오류가 아니라 계약 조건 협상 문제이기 때문입니다.
 * 왜 이 문제가 필요한가: contractor lifecycle은 수행 전 ambiguity와 접근 불가 조건을 협상하는 단계를 포함합니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiContractComplianceMonitor()`는 `evaluateContractCompliance()`로 missing deliverable, unapproved source,
 * quality threshold 위반을 찾습니다. 통과하면 바로 `compliant`를 반환합니다. 협상 이슈가 있으면 `negotiation_needed`로 끝냅니다.
 * 수정 가능한 위반은 `ContractRevisionAgent`를 반복 실행하고, 제한에 닿으면 `ContractEscalationAgent`의 메시지로 escalation합니다.
 *
 * 이해 확인 문제:
 * 문제: `maxIterations`가 필요한 이유는 무엇인가요?
 * 풀이: 계약을 만족하지 못한 상태에서 revision agent를 끝없이 호출하지 않도록 제한해야 합니다.
 * 정답: bounded self-validation loop를 보장하기 위해서입니다.
 * 왜 이 문제가 필요한가: quality-focused iterative execution은 무한 반복이 아니라 검증 가능한 제한 안에서 돌아야 하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Contract compliance monitoring을 OpenAI Agents SDK 예제로 만들면, 계약 검증은 deterministic TypeScript check로,
 * 수정과 escalation 설명은 agent run으로 나뉩니다. 이 구조는 high-stakes agent를 prompt 하나가 아니라
 * contract, evidence, verdict, iteration history로 운영해야 한다는 19장의 메시지를 코드로 보여 줍니다.
 *
 * 이해 확인 문제:
 * 문제: compliance verdict와 agent feedback을 분리하면 어떤 운영 이점이 있나요?
 * 풀이: audit log에는 검증 가능한 위반 목록을 남기고, 사용자에게는 agent가 읽기 쉬운 next action을 설명할 수 있습니다.
 * 정답: 감사 가능한 evidence와 사용자용 설명을 동시에 제공할 수 있습니다.
 * 왜 이 문제가 필요한가: evaluation and monitoring은 품질 판단과 보고/조치 흐름을 함께 다뤄야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `Agent`가 계약 조건을 대신 보관하지 않는다. workflow가 hard check를 수행한다.
 * - 2단계에서 알아야 할 핵심: contractor lifecycle은 formal contract, negotiation, iterative validation을 포함한다.
 * - 원문이 말하는 핵심: 고위험 agent는 verifiable terms에 묶여야 신뢰할 수 있다.
 * - 문제를 통해 확인해야 할 핵심: compliance, negotiation, revision, escalation 상태를 구분해야 한다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./19-evaluation-and-monitoring/openai-contract-compliance-monitor.ts
 */

const DEFAULT_CONTRACT: TaskContract = {
  id: "market-report",
  objective: "Create a concise market report.",
  requiredDeliverables: ["summary", "risk_assessment"],
  allowedDataSources: ["approved-sales-dataset"],
  maxIterations: 2,
  qualityThreshold: 0.8,
};

/** contractor agent가 지켜야 하는 formal task contract입니다. */
export type TaskContract = {
  id: string;
  objective: string;
  requiredDeliverables: Array<string>;
  allowedDataSources: Array<string>;
  maxIterations: number;
  qualityThreshold: number;
};

/** agent가 제출한 evidence입니다. */
export type DeliverableEvidence = {
  deliverables: Array<string>;
  dataSources: Array<string>;
  qualityScore: number;
};

export type NegotiationIssueKind = "unapproved_data_source";

export type NegotiationIssue = {
  kind: NegotiationIssueKind;
  value: string;
  message: string;
};

export type ComplianceViolationKind =
  | "missing_deliverable"
  | "quality_below_threshold";

export type ComplianceViolation = {
  kind: ComplianceViolationKind;
  value: string;
  message: string;
};

export type ComplianceVerdict = {
  compliant: boolean;
  negotiationIssues: Array<NegotiationIssue>;
  violations: Array<ComplianceViolation>;
};

export type ContractIteration = {
  iteration: number;
  feedback: string;
  verdict: ComplianceVerdict;
};

export type ContractComplianceStatus =
  | "compliant"
  | "negotiation_needed"
  | "revision_needed"
  | "escalated";

export type ContractComplianceMonitorResult = {
  status: ContractComplianceStatus;
  verdict: ComplianceVerdict;
  negotiationIssues: Array<NegotiationIssue>;
  iterations: Array<ContractIteration>;
  finalMessage: string;
  modelName: string;
};

export type RunContractComplianceMonitorOptions = {
  contract?: TaskContract;
  evidence?: DeliverableEvidence;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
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

export function evaluateContractCompliance(
  contract: TaskContract,
  evidence: DeliverableEvidence,
): ComplianceVerdict {
  const negotiationIssues: Array<NegotiationIssue> = evidence.dataSources
    .filter(
      (dataSource): boolean => !contract.allowedDataSources.includes(dataSource),
    )
    .map(
      (dataSource): NegotiationIssue => ({
        kind: "unapproved_data_source",
        value: dataSource,
        message: `${dataSource} is not allowed by contract ${contract.id}.`,
      }),
    );
  const missingDeliverableViolations: Array<ComplianceViolation> =
    contract.requiredDeliverables
      .filter(
        (deliverable): boolean => !evidence.deliverables.includes(deliverable),
      )
      .map(
        (deliverable): ComplianceViolation => ({
          kind: "missing_deliverable",
          value: deliverable,
          message: `${deliverable} is required but missing.`,
        }),
      );
  const qualityViolations: Array<ComplianceViolation> =
    evidence.qualityScore < contract.qualityThreshold
      ? [
          {
            kind: "quality_below_threshold",
            value: String(evidence.qualityScore),
            message: `Quality ${evidence.qualityScore} is below ${contract.qualityThreshold}.`,
          },
        ]
      : [];
  const violations: Array<ComplianceViolation> = [
    ...missingDeliverableViolations,
    ...qualityViolations,
  ];

  return {
    compliant: negotiationIssues.length === 0 && violations.length === 0,
    negotiationIssues,
    violations,
  };
}

export function buildContractPrompt(
  contract: TaskContract,
  evidence: DeliverableEvidence,
  verdict: ComplianceVerdict,
): string {
  return [
    "Review this contract compliance state and produce the next action.",
    JSON.stringify({ contract, evidence, verdict }, null, 2),
  ].join("\n\n");
}

export async function runOpenAiContractComplianceMonitor(
  options: RunContractComplianceMonitorOptions = {},
): Promise<ContractComplianceMonitorResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const contract: TaskContract = options.contract ?? DEFAULT_CONTRACT;
  const evidence: DeliverableEvidence =
    options.evidence ?? {
      deliverables: ["summary"],
      dataSources: ["approved-sales-dataset"],
      qualityScore: 0.65,
    };
  const verdict: ComplianceVerdict = evaluateContractCompliance(
    contract,
    evidence,
  );

  if (verdict.compliant) {
    return {
      status: "compliant",
      verdict,
      negotiationIssues: [],
      iterations: [],
      finalMessage: "Contract evidence satisfies all required checks.",
      modelName: runtimeConfig.backendModel,
    };
  }

  if (verdict.negotiationIssues.length > 0) {
    return {
      status: "negotiation_needed",
      verdict,
      negotiationIssues: verdict.negotiationIssues,
      iterations: [],
      finalMessage: "Contract terms require negotiation before execution.",
      modelName: runtimeConfig.backendModel,
    };
  }

  const iterations: Array<ContractIteration> = [];
  const revisionAgent: Agent = new Agent({
    name: "ContractRevisionAgent",
    instructions:
      "Suggest the next revision needed to satisfy a formal task contract.",
    model: runtimeConfig.backendModel,
  });

  for (let iteration = 1; iteration <= contract.maxIterations; iteration += 1) {
    const revisionResult: AgentRunResult = await runner.run(
      revisionAgent,
      buildContractPrompt(contract, evidence, verdict),
      { maxTurns: 2 },
    );
    const feedback: string = toTextOutput(revisionResult.finalOutput).trim();
    if (!feedback) {
      throw new Error("ContractRevisionAgent returned empty output.");
    }

    iterations.push({
      iteration,
      feedback,
      verdict,
    });
  }

  const escalationAgent: Agent = new Agent({
    name: "ContractEscalationAgent",
    instructions:
      "Explain why contract compliance should be escalated after bounded revisions.",
    model: runtimeConfig.backendModel,
  });
  const escalationResult: AgentRunResult = await runner.run(
    escalationAgent,
    buildContractPrompt(contract, evidence, verdict),
    { maxTurns: 2 },
  );
  const finalMessage: string = toTextOutput(escalationResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("ContractEscalationAgent returned empty output.");
  }

  return {
    status:
      iterations.length < contract.maxIterations ? "revision_needed" : "escalated",
    verdict,
    negotiationIssues: [],
    iterations,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiContractComplianceMonitor()
    .then((result: ContractComplianceMonitorResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
