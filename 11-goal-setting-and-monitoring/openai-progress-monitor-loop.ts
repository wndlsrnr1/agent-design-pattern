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
import {
  type GoalMonitoringLogger,
  toGoalMonitoringLogPreview,
} from "./openai-goal-monitoring-log.ts";

/**
 * 이 파일을 읽는 법: 11장 Goal Setting and Monitoring의 "진행 감시 loop"를
 * OpenAI Agents SDK의 generator agent, monitor agent, bounded feedback loop로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`은 agent에게 현재 입력만 보여줍니다. TypeScript local state,
 * 이전 feedback, 성공 기준은 자동으로 모델에게 전달되지 않습니다. workflow가 필요한 정보를 prompt에 다시 넣어야
 * generator와 monitor가 같은 목표를 보고 움직입니다.
 *
 * 이해 확인 문제:
 * 문제: 이전 monitor feedback을 local 변수에만 보관하면 다음 draft agent가 그 내용을 알 수 있나요?
 * 풀이: 알 수 없습니다. 다음 `Runner.run()` 입력에 feedback을 명시해야 합니다.
 * 정답: 알 수 없으며 prompt에 다시 포함해야 합니다.
 * 왜 이 문제가 필요한가: SDK 실행 입력과 TypeScript local state의 경계를 이해하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 11은 agent가 목표를 향해 진행하는 동안 success criteria와 output을 계속 비교해야 한다고 설명합니다.
 * 이 파일은 `ProgressGeneratorAgent`가 draft를 만들고 `ProgressMonitorAgent`가 strict JSON verdict를 돌려줍니다.
 * loop는 `maxIterations` 안에서만 반복해 무한 수정으로 흐르지 않게 합니다.
 *
 * 이해 확인 문제:
 * 문제: monitoring loop에 `maxIterations`가 필요한 이유는 무엇인가요?
 * 풀이: criteria가 계속 충족되지 않을 때 무한 반복하지 않고 안전하게 멈출 기준이 필요합니다.
 * 정답: bounded loop로 실패 상태를 관찰 가능하게 만들기 위해서입니다.
 * 왜 이 문제가 필요한가: goal monitoring은 반복뿐 아니라 중단 조건까지 포함하는 패턴이기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiProgressMonitorLoop()`는 objective와 criteria로 draft prompt를 만들고 generator agent를 실행합니다.
 * 이후 monitor prompt에 draft를 넣어 verdict를 받습니다. verdict가 `met`이면 성공, `escalate`면 escalation 상태,
 * `revise`면 feedback을 다음 draft prompt에 넣고 다시 시도합니다.
 *
 * 이해 확인 문제:
 * 문제: monitor verdict의 `missingCriteria`가 빈 배열이어도 `decision`이 `revise`면 어떻게 되나요?
 * 풀이: loop는 `decision`을 제어 신호로 삼으므로 feedback을 반영해 다음 반복을 준비합니다.
 * 정답: 다음 draft를 만들기 위해 revision 흐름으로 갑니다.
 * 왜 이 문제가 필요한가: 구조화 출력에서 어떤 field가 loop 제어의 Single Source of Truth인지 구분하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 파일은 목표 달성 여부를 agent의 최종 문장 하나에 숨기지 않습니다. generator는 산출물을 만들고,
 * monitor는 criteria 기준으로 판단하며, TypeScript workflow는 반복 횟수와 상태 전이를 보존합니다. 그래서
 * goal monitoring을 draft, verdict, feedback, bounded stop이 연결된 실행 배선으로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: generator와 monitor를 나누면 어떤 상태를 더 분명히 볼 수 있나요?
 * 풀이: 각 draft가 어떤 verdict와 feedback을 받았는지 `ProgressIteration`에 남길 수 있습니다.
 * 정답: draft별 verdict, feedback, iteration 기록입니다.
 * 왜 이 문제가 필요한가: monitoring pattern은 최종 답뿐 아니라 진행 궤적을 관찰해야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 모델은 local state를 자동으로 보지 못하므로 prompt wiring이 필요하다.
 * - 2단계에서 알아야 할 핵심: progress monitoring은 success criteria와 bounded loop가 함께 있어야 한다.
 * - 원문이 말하는 핵심: 목표 달성 전까지 feedback으로 수정하되 안전하게 멈춰야 한다.
 * - 문제를 통해 확인해야 할 핵심: `MonitorVerdict.decision`이 loop 상태 전이의 기준이다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./11-goal-setting-and-monitoring/openai-progress-monitor-loop.ts
 */

/**
 * monitor agent가 loop 제어를 위해 돌려주는 판단 종류입니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`와 `runOpenAiProgressMonitorLoop()`의 상태 전이가 사용합니다.
 *
 * 책임/계약: 성공, 수정, escalation 세 가지 제어 신호만 허용합니다.
 *
 * 데이터 흐름: monitor JSON field -> parser 검증 -> loop status 결정.
 *
 * 부작용: 없음. literal union 계약입니다.
 *
 * 상태 안전성: 불변 문자열 값으로 다룹니다.
 *
 * 설명: `missingCriteria`가 비어 있어도 loop 제어의 SSOT는 `decision`입니다.
 */
export type MonitorDecision = "met" | "revise" | "escalate";

/**
 * monitor agent의 구조화된 판단입니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`가 만들고 progress loop가 iteration state에 저장합니다.
 *
 * 책임/계약: draft 평가 결과, 다음 수정 feedback, 누락 기준, 신뢰도를 함께 반환합니다.
 *
 * 데이터 흐름: monitor agent JSON -> parser -> `ProgressIteration.verdict`.
 *
 * 부작용: 없음. loop 판단 DTO입니다.
 *
 * 상태 안전성: workflow state 배열에 값으로 저장되며 parser가 새 객체를 만듭니다.
 *
 * 설명: `confidence`는 숫자 여부만 검증합니다. 범위 제한은 현재 예제 계약에 포함하지 않습니다.
 */
export type MonitorVerdict = {
  decision: MonitorDecision;
  feedback: string;
  missingCriteria: Array<string>;
  confidence: number;
};

/**
 * 각 반복에서 어떤 draft가 어떤 verdict를 받았는지 남기는 기록입니다.
 *
 * 호출자/맥락: progress loop가 매 iteration마다 생성하고 최종 state로 반환합니다.
 *
 * 책임/계약: draft와 verdict를 같은 iteration 번호 아래 묶어 monitoring trajectory를 보존합니다.
 *
 * 데이터 흐름: generator output + monitor verdict -> state.iterations.
 *
 * 부작용: 없음. workflow state 내부 기록 DTO입니다.
 *
 * 상태 안전성: caller가 반환 state를 소유합니다.
 *
 * 설명: iteration 번호는 1부터 시작합니다. 배열 index와 같은 값이라고 가정하면 안 됩니다.
 */
export type ProgressIteration = {
  iteration: number;
  draft: string;
  verdict: MonitorVerdict;
};

/**
 * progress monitoring loop의 local state입니다.
 *
 * 호출자/맥락: `runOpenAiProgressMonitorLoop()`가 반환하고 spec이 status와 iteration을 검증합니다.
 *
 * 책임/계약: objective, criteria, iteration history, 마지막 draft, 종료 상태를 함께 보존합니다.
 *
 * 데이터 흐름: options/defaults -> generator/monitor 반복 -> final state.
 *
 * 부작용: 없음. 실행 후 관찰 가능한 state DTO입니다.
 *
 * 상태 안전성: 상태 객체는 호출 단위로 만들어지고 반환 뒤 caller가 소유합니다.
 *
 * 설명: `finalDraft`는 마지막으로 비어 있지 않게 검증된 draft입니다. 반복이 한 번도 돌지 않으면 빈 문자열입니다.
 */
export type ProgressMonitorState = {
  objective: string;
  criteria: Array<string>;
  iterations: Array<ProgressIteration>;
  finalDraft: string;
  status: "goals_met" | "max_iterations_reached" | "escalated";
};

/**
 * monitoring loop가 학습자에게 보여주는 최종 결과입니다.
 *
 * 호출자/맥락: CLI 직접 실행과 chapter 11 spec이 사용합니다.
 *
 * 책임/계약: loop state, goal 충족 여부, 사용 model 이름을 함께 반환합니다.
 *
 * 데이터 흐름: progress loop state -> `goalMet` 파생값 -> result DTO.
 *
 * 부작용: 없음. 이미 실행된 workflow의 결과 shape입니다.
 *
 * 상태 안전성: 반환 객체는 caller가 소유합니다.
 *
 * 설명: `goalMet`은 `state.status === "goals_met"`에서 파생됩니다. escalation은 성공으로 간주하지 않습니다.
 */
export type ProgressMonitorLoopResult = {
  state: ProgressMonitorState;
  goalMet: boolean;
  modelName: string;
};

/**
 * progress monitoring loop의 입력과 dependency를 바꾸는 옵션입니다.
 *
 * 호출자/맥락: CLI는 기본값을 쓰고, spec은 runtimeConfig, runner, logger, iteration limit을 주입합니다.
 *
 * 책임/계약: objective/criteria와 실행 dependency를 호출 단위로 바꿀 수 있게 합니다.
 *
 * 데이터 흐름: options -> prompt builder와 runner orchestration.
 *
 * 부작용: 옵션 자체는 없음. 주입된 runner와 logger가 실행 중 부작용을 가질 수 있습니다.
 *
 * 상태 안전성: runner와 logger의 상태 소유권은 caller에게 있습니다.
 *
 * 설명: `maxIterations` 기본값은 3입니다. 0 이하 값은 현재 loop가 실행되지 않는 상태로 끝납니다.
 */
export type RunProgressMonitorLoopOptions = {
  objective?: string;
  criteria?: Array<string>;
  maxIterations?: number;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: GoalMonitoringLogger;
};

/**
 * agent output을 parser와 draft 검증이 읽는 문자열로 정규화합니다.
 *
 * 호출자/맥락: draft 처리, monitor verdict parser, 로그 preview 전에 호출됩니다.
 *
 * 사용 시점/목적: SDK나 fake runner가 문자열 대신 객체를 반환해도 같은 텍스트 경계로 다루기 위해 사용합니다.
 *
 * 책임/계약: 문자열은 그대로 반환하고, 그 외 값은 JSON.stringify 결과로 바꿉니다.
 *
 * 데이터 흐름: unknown `finalOutput` -> 문자열.
 *
 * 부작용: 없음. 입력 값을 변경하지 않습니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 변환 함수입니다.
 *
 * 예외/오류: 순환 참조처럼 JSON 직렬화할 수 없는 값이면 오류가 전파됩니다.
 *
 * 반환값: 변환된 문자열입니다. JSON.stringify 결과가 없으면 빈 문자열입니다.
 *
 * 설명: 반환 문자열의 의미 검증은 caller가 합니다. 빈 draft와 빈 verdict는 각 workflow에서 오류로 처리합니다.
 *
 * @param output agent가 돌려준 검증 전 출력입니다.
 * @returns 문자열 또는 JSON 직렬화 문자열입니다.
 */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/**
 * module import와 CLI 직접 실행을 구분합니다.
 *
 * 호출자/맥락: 파일 하단 direct-run guard에서 사용합니다.
 *
 * 사용 시점/목적: 테스트 import 중 workflow가 자동으로 model을 호출하지 않게 막습니다.
 *
 * 책임/계약: 테스트 환경이면 false이고, CLI path가 현재 module URL과 같을 때만 true입니다.
 *
 * 데이터 흐름: `import.meta.url`, argv, env -> boolean.
 *
 * 부작용: 없음. process 값을 읽기만 합니다.
 *
 * 상태 안전성: 공유 상태를 변경하지 않습니다.
 *
 * 예외/오류: path URL 변환 중 런타임 오류가 전파될 수 있습니다.
 *
 * 반환값: 직접 실행이면 true, import나 테스트 실행이면 false입니다.
 *
 * 설명: 같은 guard를 여러 chapter 예제가 반복해 CLI와 spec boundary를 분리합니다.
 *
 * @param importMetaUrl 현재 module의 `import.meta.url`입니다.
 * @param argv CLI 인자 배열입니다. 기본값은 `process.argv`입니다.
 * @param env 실행 환경 변수 객체입니다. 기본값은 `process.env`입니다.
 * @returns CLI 직접 실행 여부입니다.
 */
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

/**
 * CLI 오류를 한 줄 메시지와 실패 exit code로 바꿉니다.
 *
 * 호출자/맥락: direct-run Promise chain의 catch callback에서 호출합니다.
 *
 * 사용 시점/목적: 예제 실행 실패를 학습자가 짧게 확인하도록 CLI boundary에서 사용합니다.
 *
 * 책임/계약: Error message 또는 문자열 변환값을 stderr로 출력하고 `process.exitCode`를 1로 설정합니다.
 *
 * 데이터 흐름: unknown error -> console error message와 process exit code.
 *
 * 부작용: stderr 출력과 process exitCode 변경이 있습니다.
 *
 * 상태 안전성: process 전역 상태를 바꾸므로 direct-run guard 뒤에서만 호출합니다.
 *
 * 예외/오류: console 출력 실패 같은 런타임 오류는 전파될 수 있습니다.
 *
 * 반환값: 없음.
 *
 * 설명: workflow 오류를 복구하지 않습니다. 실패를 CLI에 표시하는 책임만 가집니다.
 *
 * @param error Promise rejection에서 받은 오류 값입니다.
 */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/**
 * generator agent가 draft를 만들 때 읽을 prompt를 구성합니다.
 *
 * 호출자/맥락: `runOpenAiProgressMonitorLoop()`와 bounded iteration 테스트가 호출합니다.
 *
 * 사용 시점/목적: objective, success criteria, 이전 feedback을 같은 model-visible input으로 묶을 때 사용합니다.
 *
 * 책임/계약: feedback이 있을 때만 revision 지시를 포함하고, 빈 줄은 제거합니다.
 *
 * 데이터 흐름: objective/criteria/priorFeedback -> generator prompt.
 *
 * 부작용: 없음. 문자열만 생성합니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 함수입니다.
 *
 * 예외/오류: 의도된 throw는 없습니다.
 *
 * 반환값: generator agent에 전달할 prompt 문자열입니다.
 *
 * 설명: priorFeedback은 local state에만 두면 모델이 볼 수 없습니다. 이 prompt가 feedback을 다음 실행으로 연결합니다.
 *
 * @param objective 달성하려는 목표 문장입니다.
 * @param criteria draft가 만족해야 하는 성공 기준 목록입니다.
 * @param priorFeedback 이전 monitor verdict의 feedback입니다. 없으면 revision 지시를 넣지 않습니다.
 * @returns `ProgressGeneratorAgent`에 전달할 prompt 문자열입니다.
 */
export function buildDraftPrompt(
  objective: string,
  criteria: Array<string>,
  priorFeedback?: string,
): string {
  return [
    `Objective: ${objective}`,
    "Success criteria:",
    ...criteria.map((criterion: string): string => `- ${criterion}`),
    priorFeedback ? `Revise using monitor feedback: ${priorFeedback}` : "",
    "Return the draft only.",
  ]
    .filter((line: string): boolean => line.length > 0)
    .join("\n");
}

/**
 * monitor agent가 draft를 평가할 prompt를 구성합니다.
 *
 * 호출자/맥락: `runOpenAiProgressMonitorLoop()`가 draft 생성 직후 호출합니다.
 *
 * 사용 시점/목적: draft를 objective와 criteria 기준으로 판단하고 strict JSON verdict를 받기 위해 사용합니다.
 *
 * 책임/계약: objective, criteria, draft, 기대 JSON field 안내를 같은 input에 포함합니다.
 *
 * 데이터 흐름: objective/criteria/draft -> monitor prompt.
 *
 * 부작용: 없음. 문자열만 생성합니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 함수입니다.
 *
 * 예외/오류: 의도된 throw는 없습니다.
 *
 * 반환값: monitor agent에 전달할 prompt 문자열입니다.
 *
 * 설명: prompt는 JSON field를 요청하지만 검증은 `parseMonitorVerdict()`가 수행합니다.
 *
 * @param objective 평가 기준이 되는 목표 문장입니다.
 * @param criteria draft가 만족해야 하는 성공 기준 목록입니다.
 * @param draft generator agent가 만든 검증 전 draft입니다.
 * @returns `ProgressMonitorAgent`에 전달할 prompt 문자열입니다.
 */
export function buildMonitorPrompt(
  objective: string,
  criteria: Array<string>,
  draft: string,
): string {
  return [
    "Judge whether the draft meets the goal. Return strict JSON.",
    `Objective: ${objective}`,
    "Success criteria:",
    ...criteria.map((criterion: string): string => `- ${criterion}`),
    "Draft:",
    draft,
    'JSON fields: decision, feedback, missingCriteria, confidence.',
    'decision must be one of "met", "revise", or "escalate". Use "met", not "pass", when the draft satisfies every criterion.',
  ].join("\n");
}

/**
 * monitor verdict JSON이 object인지 확인하는 내부 guard입니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`가 JSON.parse 결과를 읽기 전에 호출합니다.
 *
 * 책임/계약: null과 배열을 제외한 object만 record로 통과시킵니다.
 *
 * 데이터 흐름: parsed JSON -> Record.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 입력 값을 mutate하지 않는 순수 guard입니다.
 *
 * 예외/오류: object가 아니면 monitor verdict 계약 오류를 throw합니다.
 *
 * 반환값: key 접근 가능한 record입니다.
 *
 * 설명: 외부 JSON은 TypeScript type만으로 안전해지지 않습니다. 이 guard가 runtime boundary를 좁힙니다.
 *
 * @param value 검증할 JSON 후보 값입니다.
 * @returns null과 배열이 아닌 record입니다.
 * @throws Error verdict가 JSON object가 아닐 때 발생합니다.
 */
function readRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new Error("Monitor verdict must be a JSON object.");
}

/**
 * monitor verdict의 필수 문자열 field를 읽습니다.
 *
 * 호출자/맥락: decision, feedback, missingCriteria 원소 검증에서 호출합니다.
 *
 * 책임/계약: 문자열이 아니거나 trim 후 빈 값이면 field 누락으로 간주합니다.
 *
 * 데이터 흐름: unknown field value -> trimmed string.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 공유 상태 없는 순수 검증 함수입니다.
 *
 * 예외/오류: non-empty 문자열 계약을 만족하지 않으면 Error를 throw합니다.
 *
 * 반환값: trim된 문자열입니다.
 *
 * 설명: 빈 feedback은 현재 계약에서 허용하지 않습니다. revise 흐름의 다음 prompt에 넣을 evidence가 필요하기 때문입니다.
 *
 * @param value 읽을 field 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns trim된 non-empty 문자열입니다.
 * @throws Error field가 필수 문자열 계약을 만족하지 않을 때 발생합니다.
 */
function readString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Monitor verdict is missing ${fieldName}.`);
  }
  return value.trim();
}

/**
 * monitor verdict의 문자열 배열 field를 검증합니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`가 `missingCriteria`를 읽을 때 호출합니다.
 *
 * 책임/계약: 배열 shape를 요구하고 각 원소를 trim된 non-empty 문자열로 바꿉니다.
 *
 * 데이터 흐름: unknown array 후보 -> string 배열.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 새 배열을 반환하고 입력을 mutate하지 않습니다.
 *
 * 예외/오류: 배열이 아니거나 원소가 문자열 계약을 만족하지 않으면 Error를 throw합니다.
 *
 * 반환값: trim된 문자열 배열입니다. 빈 배열은 허용됩니다.
 *
 * 설명: goal met 상태에서는 missing criteria가 빈 배열일 수 있습니다. 빈 배열은 성공 판단과 충돌하지 않습니다.
 *
 * @param value 읽을 배열 후보 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns trim된 문자열 배열입니다.
 * @throws Error field가 문자열 배열 계약을 만족하지 않을 때 발생합니다.
 */
function readStringArray(value: unknown, fieldName: string): Array<string> {
  if (!Array.isArray(value)) {
    throw new Error(`Monitor verdict is missing ${fieldName}.`);
  }
  return value.map((item: unknown): string => readString(item, fieldName));
}

/**
 * monitor verdict의 decision field를 loop 제어 신호로 검증합니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`가 상태 전이 전에 호출합니다.
 *
 * 책임/계약: `met`, `revise`, `escalate` 외 문자열을 거부합니다.
 *
 * 데이터 흐름: unknown field value -> `MonitorDecision`.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 공유 상태 없는 순수 검증 함수입니다.
 *
 * 예외/오류: 허용되지 않은 decision이면 Error를 throw합니다.
 *
 * 반환값: loop가 바로 사용할 수 있는 decision literal입니다.
 *
 * 설명: decision은 progress loop의 종료와 revision을 결정하는 SSOT입니다.
 *
 * @param value 검증할 decision 후보 값입니다.
 * @returns 허용된 monitor decision입니다.
 * @throws Error decision이 지원되지 않는 문자열일 때 발생합니다.
 */
function readDecision(value: unknown): MonitorDecision {
  const decision: string = normalizeMonitorDecision(readString(value, "decision"));
  if (decision !== "met" && decision !== "revise" && decision !== "escalate") {
    throw new Error("Monitor verdict has an unsupported decision.");
  }
  return decision;
}

function normalizeMonitorDecision(decision: string): string {
  const normalizedDecision: string = decision.toLowerCase();
  if (normalizedDecision === "pass" || normalizedDecision === "passed") {
    return "met";
  }
  if (normalizedDecision === "fail" || normalizedDecision === "failed") {
    return "revise";
  }
  return normalizedDecision;
}

/**
 * monitor verdict의 숫자 field를 검증합니다.
 *
 * 호출자/맥락: `parseMonitorVerdict()`가 confidence를 읽을 때 호출합니다.
 *
 * 책임/계약: number이면서 NaN이 아닌 값만 허용합니다.
 *
 * 데이터 흐름: unknown field value -> number.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 공유 상태 없는 순수 검증 함수입니다.
 *
 * 예외/오류: 숫자가 아니거나 NaN이면 Error를 throw합니다.
 *
 * 반환값: 검증된 숫자입니다.
 *
 * 설명: confidence 범위는 현재 예제에서 강제하지 않습니다. 모델 출력 shape 검증에만 집중합니다.
 *
 * @param value 읽을 field 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns NaN이 아닌 숫자입니다.
 * @throws Error field가 숫자 계약을 만족하지 않을 때 발생합니다.
 */
function readNumber(value: unknown, fieldName: string): number {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new Error(`Monitor verdict is missing ${fieldName}.`);
  }
  return value;
}

/**
 * monitor agent output을 progress loop가 사용할 verdict로 검증합니다.
 *
 * 호출자/맥락: `runOpenAiProgressMonitorLoop()`가 monitor 실행 직후 호출합니다.
 *
 * 사용 시점/목적: model JSON 후보를 loop 상태 전이에 안전한 `MonitorVerdict`로 좁힐 때 사용합니다.
 *
 * 책임/계약: 빈 출력, JSON object shape, decision, feedback, missingCriteria, confidence를 검증합니다.
 *
 * 데이터 흐름: unknown agent output -> text normalization -> JSON.parse -> `MonitorVerdict`.
 *
 * 부작용: 없음. 상태 변경은 caller loop가 수행합니다.
 *
 * 상태 안전성: 새 verdict 객체와 새 배열을 반환합니다.
 *
 * 예외/오류: 빈 출력, JSON parse 실패, 필수 field 누락, unsupported decision에서 Error가 발생합니다.
 *
 * 반환값: loop status 전이에 사용할 구조화 verdict입니다.
 *
 * 설명: parser는 model의 strict JSON 요청을 신뢰하지 않고 다시 확인합니다. 실패하면 revision을 계속하지 않습니다.
 *
 * @param output monitor agent가 반환한 검증 전 출력입니다.
 * @returns 검증된 monitor verdict입니다.
 * @throws Error 출력이 monitor verdict 계약을 만족하지 않을 때 발생합니다.
 */
export function parseMonitorVerdict(output: unknown): MonitorVerdict {
  const outputText: string = toTextOutput(output).trim();
  if (!outputText) {
    throw new Error("Progress monitor returned empty output.");
  }

  const record: Record<string, unknown> = readRecord(JSON.parse(outputText));
  return {
    decision: readDecision(record.decision),
    feedback: readString(record.feedback, "feedback"),
    missingCriteria: readStringArray(record.missingCriteria, "missingCriteria"),
    confidence: readNumber(record.confidence, "confidence"),
  };
}

/**
 * 목표를 향해 draft를 만들고 monitor verdict에 따라 멈추거나 수정합니다.
 *
 * 호출자/맥락: CLI 직접 실행, chapter 11 spec, 학습자가 import한 예제 코드에서 호출합니다.
 *
 * 사용 시점/목적: success criteria를 기준으로 generator output을 감시하고 bounded revision을 보여줄 때 사용합니다.
 *
 * 책임/계약: generator prompt, monitor prompt, verdict parsing, iteration 기록, 종료 상태 결정을 orchestration합니다.
 *
 * 데이터 흐름: options/defaults -> generator draft -> monitor verdict -> feedback 또는 final state.
 *
 * 부작용: 실제 runner 사용 시 network 호출이 있고, optional logger가 state/request/response log를 남깁니다.
 *
 * 상태 안전성: loop state는 호출 단위 local 값입니다. runner와 logger의 공유 상태는 caller가 소유합니다.
 *
 * 예외/오류: runtime config 오류, runner rejection, 빈 draft, verdict parser 오류가 Promise rejection으로 전파됩니다.
 *
 * 반환값: 최종 progress state, goalMet 파생값, modelName을 담은 Promise resolve 값입니다.
 *
 * 설명: `decision`이 `revise`이면 feedback만 다음 draft prompt에 반영합니다. `met`과 `escalate`는 loop를 즉시 멈춥니다.
 *
 * @param options 목표, criteria, 반복 제한, runtime dependency를 바꾸는 선택 옵션입니다.
 * @returns progress monitoring loop의 최종 관찰 결과입니다.
 * @throws Error runner 실행이나 monitor output 계약 검증이 실패할 때 발생합니다.
 */
export async function runOpenAiProgressMonitorLoop(
  options: RunProgressMonitorLoopOptions = {},
): Promise<ProgressMonitorLoopResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const objective: string =
    options.objective ??
    "Draft a customer support response that resolves a billing inquiry.";
  const criteria: Array<string> = options.criteria ?? [
    "Confirm the billing issue in plain language.",
    "State the next action clearly.",
    "Escalate if account evidence is missing.",
  ];
  const maxIterations: number = options.maxIterations ?? 3;
  const logger: GoalMonitoringLogger | undefined = options.logger;
  const generatorAgent: Agent = new Agent({
    name: "ProgressGeneratorAgent",
    instructions:
      "Create a draft that moves toward the objective and respects all criteria.",
    model: runtimeConfig.backendModel,
  });
  const monitorAgent: Agent = new Agent({
    name: "ProgressMonitorAgent",
    instructions:
      "Compare the draft against the criteria and return only JSON verdict.",
    model: runtimeConfig.backendModel,
  });

  const iterations: Array<ProgressIteration> = [];
  let priorFeedback: string | undefined;
  let finalDraft: string = "";
  let status: ProgressMonitorState["status"] = "max_iterations_reached";

  for (let index: number = 1; index <= maxIterations; index += 1) {
    logger?.(
      `[progress-monitor] state: iteration=${index}/${maxIterations} status=${status} priorFeedback="${toGoalMonitoringLogPreview(priorFeedback ?? "none", 80)}"`,
    );
    const draftPrompt: string = buildDraftPrompt(
      objective,
      criteria,
      priorFeedback,
    );
    logger?.(
      `[progress-monitor] request:draft agent=${generatorAgent.name} input="${toGoalMonitoringLogPreview(draftPrompt)}"`,
    );
    const draftResult: AgentRunResult = await runner.run(
      generatorAgent,
      draftPrompt,
      { maxTurns: 2 },
    );
    logger?.(
      `[progress-monitor] response:draft output="${toGoalMonitoringLogPreview(draftResult.finalOutput)}"`,
    );
    const draft: string = toTextOutput(draftResult.finalOutput).trim();
    if (!draft) {
      throw new Error("Progress generator returned empty output.");
    }

    const monitorPrompt: string = buildMonitorPrompt(objective, criteria, draft);
    logger?.(
      `[progress-monitor] request:monitor agent=${monitorAgent.name} input="${toGoalMonitoringLogPreview(monitorPrompt)}"`,
    );
    const verdictResult: AgentRunResult = await runner.run(
      monitorAgent,
      monitorPrompt,
      { maxTurns: 2 },
    );
    logger?.(
      `[progress-monitor] response:monitor output="${toGoalMonitoringLogPreview(verdictResult.finalOutput)}"`,
    );
    const verdict: MonitorVerdict = parseMonitorVerdict(
      verdictResult.finalOutput,
    );
    iterations.push({ iteration: index, draft, verdict });
    finalDraft = draft;
    let shouldStop: boolean = false;

    if (verdict.decision === "met") {
      status = "goals_met";
      shouldStop = true;
    } else if (verdict.decision === "escalate") {
      status = "escalated";
      shouldStop = true;
    } else {
      priorFeedback = verdict.feedback;
    }

    logger?.(
      `[progress-monitor] state:iteration iteration=${index} status=${status} decision=${verdict.decision} missing=${verdict.missingCriteria.length}`,
    );

    if (shouldStop) {
      break;
    }
  }

  return {
    state: {
      objective,
      criteria,
      iterations,
      finalDraft,
      status,
    },
    goalMet: status === "goals_met",
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiProgressMonitorLoop({ logger: console.log })
    .then((result: ProgressMonitorLoopResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
