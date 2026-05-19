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
 * 이 파일을 읽는 법: 11장 Goal Setting and Monitoring의 "작성자와 검토자 분리"를
 * OpenAI Agents SDK의 producer agent, reviewer agent, bounded revision flow로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 여러 `Agent`를 만든다고 해서 상태가 자동으로 공유되지는 않습니다. producer가 만든 artifact를
 * reviewer에게 보여주려면 workflow가 그 artifact를 reviewer input에 넣어야 합니다. reviewer feedback도 다음 producer
 * 실행의 input으로 명시해야 수정 방향이 이어집니다.
 *
 * 이해 확인 문제:
 * 문제: producer agent와 reviewer agent가 같은 `Runner`로 실행되면 artifact가 자동 공유되나요?
 * 풀이: 자동 공유되지 않습니다. workflow가 artifact와 feedback을 prompt에 연결해야 합니다.
 * 정답: 자동 공유되지 않습니다.
 * 왜 이 문제가 필요한가: multi-agent wiring에서 local state와 model-visible input을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 11은 목표를 감시할 때 같은 agent의 self-review만 믿으면 편향이 생길 수 있음을 보여줍니다.
 * 이 파일은 `ProducerAgent`가 artifact를 만들고 `ReviewerAgent`가 criteria에 따라 승인 여부와 실패 기준을
 * JSON으로 돌려주는 구조를 둡니다. `maxRevisions`는 검토가 끝없이 이어지는 것을 막습니다.
 *
 * 이해 확인 문제:
 * 문제: reviewer feedback이 JSON 계약을 가져야 하는 이유는 무엇인가요?
 * 풀이: approved 여부와 failed criteria를 workflow가 구조적으로 읽어 다음 반복 또는 종료를 결정해야 합니다.
 * 정답: revision loop의 제어 신호를 안정적으로 읽기 위해서입니다.
 * 왜 이 문제가 필요한가: 자연어 feedback과 상태 전이 계약을 분리해서 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiSeparateReviewerAgent()`는 producer가 만든 artifact를 state에 쌓고 reviewer에게 넘깁니다.
 * reviewer가 승인하면 loop를 멈추고, 승인하지 않으면 feedback과 failed criteria를 다음 producer prompt에 넣습니다.
 * 최종 결과는 마지막 artifact와 마지막 review의 approved 상태를 함께 반환합니다.
 *
 * 이해 확인 문제:
 * 문제: 첫 review가 실패하면 다음 producer prompt에는 무엇이 추가되나요?
 * 풀이: reviewer feedback과 failed criteria가 들어가 producer가 같은 기준을 다시 볼 수 있습니다.
 * 정답: reviewer feedback과 failed criteria입니다.
 * 왜 이 문제가 필요한가: revision이 단순 재시도가 아니라 evidence 기반 수정임을 확인하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 파일은 목표 감시에서 역할 분리가 왜 필요한지 보여줍니다. OpenAI Agents SDK는 producer와 reviewer 실행을 맡고,
 * TypeScript workflow는 artifact history, review history, revision limit을 보존합니다. 그래서 separated reviewer
 * pattern을 편향 완화, 구조화 feedback, bounded revision이 결합된 workflow로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: artifact와 review history를 모두 남기면 어떤 점을 검증할 수 있나요?
 * 풀이: 각 revision이 어떤 feedback 때문에 만들어졌는지 추적할 수 있습니다.
 * 정답: revision 근거와 승인 여부의 흐름입니다.
 * 왜 이 문제가 필요한가: monitoring은 마지막 결과만이 아니라 판단 근거의 기록도 중요하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: agent 사이 상태 전달은 workflow가 prompt로 연결해야 한다.
 * - 2단계에서 알아야 할 핵심: reviewer JSON은 revision loop의 제어 계약이다.
 * - 원문이 말하는 핵심: producer와 reviewer를 분리하면 self-review 편향을 줄일 수 있다.
 * - 문제를 통해 확인해야 할 핵심: artifact, feedback, failed criteria가 다음 revision을 움직인다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./11-goal-setting-and-monitoring/openai-separate-reviewer-agent.ts
 */

/**
 * reviewer가 producer artifact에 대해 돌려주는 구조화된 feedback입니다.
 *
 * 호출자/맥락: `parseReviewerFeedback()`가 만들고 revision loop가 다음 producer prompt에 반영합니다.
 *
 * 책임/계약: 승인 여부, 수정 feedback, 실패 기준, 위험 메모를 JSON 계약으로 보존합니다.
 *
 * 데이터 흐름: reviewer agent JSON -> parser -> state.reviews와 다음 producer prompt.
 *
 * 부작용: 없음. review 판단 DTO입니다.
 *
 * 상태 안전성: parser가 새 객체와 배열을 반환하고, workflow state가 소유합니다.
 *
 * 설명: `approved`가 loop 종료의 SSOT입니다. `failedCriteria`는 다음 revision의 evidence로 전달됩니다.
 */
export type ReviewerFeedback = {
  approved: boolean;
  feedback: string;
  failedCriteria: Array<string>;
  riskNotes: Array<string>;
};

/**
 * producer가 만든 각 artifact version입니다.
 *
 * 호출자/맥락: `runOpenAiSeparateReviewerAgent()`가 매 revision마다 state에 추가합니다.
 *
 * 책임/계약: revision 번호와 해당 artifact text를 함께 기록합니다.
 *
 * 데이터 흐름: producer output -> `toTextOutput().trim()` 검증 -> state.artifacts.
 *
 * 부작용: 없음. workflow state 내부 기록 DTO입니다.
 *
 * 상태 안전성: 반환 state의 소유권은 caller에게 있습니다.
 *
 * 설명: revision은 0부터 시작합니다. 최대 revision 횟수와 배열 길이는 같은 의미가 아닐 수 있습니다.
 */
export type ArtifactVersion = {
  revision: number;
  content: string;
};

/**
 * 역할 분리 workflow가 남기는 local state입니다.
 *
 * 호출자/맥락: `runOpenAiSeparateReviewerAgent()`가 반환하고 spec이 artifacts와 reviews 흐름을 검증합니다.
 *
 * 책임/계약: task, criteria, artifact history, review history를 한 실행 단위로 보존합니다.
 *
 * 데이터 흐름: options/defaults -> producer/reviewer 반복 -> final state.
 *
 * 부작용: 없음. 실행 후 관찰 가능한 state DTO입니다.
 *
 * 상태 안전성: state는 호출 단위 local 값이며 반환 뒤 caller가 소유합니다.
 *
 * 설명: artifact와 review 배열은 같은 revision 순서로 쌓입니다. reviewer가 throw하면 해당 review는 추가되지 않습니다.
 */
export type SeparateReviewerState = {
  task: string;
  criteria: Array<string>;
  artifacts: Array<ArtifactVersion>;
  reviews: Array<ReviewerFeedback>;
};

/**
 * 역할 분리 workflow의 최종 관찰 결과입니다.
 *
 * 호출자/맥락: CLI 직접 실행과 chapter 11 spec이 사용합니다.
 *
 * 책임/계약: 전체 state, 마지막 승인 여부, 마지막 artifact, model 이름을 반환합니다.
 *
 * 데이터 흐름: revision state -> last review와 last artifact -> result DTO.
 *
 * 부작용: 없음. 이미 실행된 workflow의 결과 shape입니다.
 *
 * 상태 안전성: 반환 객체는 caller가 소유합니다.
 *
 * 설명: review가 하나도 없으면 `approved`는 false이고 `finalArtifact`는 빈 문자열입니다.
 */
export type SeparateReviewerResult = {
  state: SeparateReviewerState;
  approved: boolean;
  finalArtifact: string;
  modelName: string;
};

/**
 * separate reviewer workflow의 입력과 dependency를 바꾸는 옵션입니다.
 *
 * 호출자/맥락: CLI는 기본값을 쓰고, spec은 runtimeConfig, runner, logger, revision limit을 주입합니다.
 *
 * 책임/계약: task, criteria, revision limit, 실행 dependency를 호출 단위로 변경할 수 있게 합니다.
 *
 * 데이터 흐름: options -> producer/reviewer prompt builder와 runner orchestration.
 *
 * 부작용: 옵션 자체는 없음. 주입된 runner와 logger가 실행 중 부작용을 가질 수 있습니다.
 *
 * 상태 안전성: runner와 logger의 상태 소유권은 caller에게 있습니다.
 *
 * 설명: `maxRevisions`는 첫 artifact 이후 허용되는 추가 revision 횟수처럼 동작하며 loop는 0부터 시작합니다.
 */
export type RunSeparateReviewerAgentOptions = {
  task?: string;
  criteria?: Array<string>;
  maxRevisions?: number;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  logger?: GoalMonitoringLogger;
};

/**
 * agent output을 artifact 또는 reviewer parser가 읽을 문자열로 정규화합니다.
 *
 * 호출자/맥락: producer output 검증과 reviewer feedback parser가 사용합니다.
 *
 * 사용 시점/목적: SDK나 fake runner가 문자열 대신 객체를 반환해도 같은 text boundary를 적용합니다.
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
 * 설명: producer artifact의 빈 문자열과 reviewer JSON 오류는 caller가 별도로 검증합니다.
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
 * 설명: direct-run guard는 학습용 CLI와 spec boundary를 분리합니다.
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
 * producer agent가 artifact를 작성할 prompt를 구성합니다.
 *
 * 호출자/맥락: `runOpenAiSeparateReviewerAgent()`와 revision feedback 테스트가 호출합니다.
 *
 * 사용 시점/목적: task, review criteria, 이전 reviewer feedback을 producer가 볼 수 있는 input으로 묶습니다.
 *
 * 책임/계약: feedback이 있을 때만 feedback과 failed criteria를 prompt에 포함하고 빈 줄은 제거합니다.
 *
 * 데이터 흐름: task/criteria/feedback -> producer prompt.
 *
 * 부작용: 없음. 문자열만 생성합니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 함수입니다.
 *
 * 예외/오류: 의도된 throw는 없습니다.
 *
 * 반환값: producer agent에 전달할 prompt 문자열입니다.
 *
 * 설명: reviewer feedback은 local state에만 있으면 producer가 볼 수 없습니다. 이 함수가 revision evidence를 다음 실행으로 연결합니다.
 *
 * @param task producer가 작성해야 할 작업 설명입니다.
 * @param criteria reviewer가 평가할 기준 목록입니다.
 * @param feedback 이전 reviewer feedback입니다. 없으면 revision 지시를 넣지 않습니다.
 * @returns `ProducerAgent`에 전달할 prompt 문자열입니다.
 */
export function buildProducerPrompt(
  task: string,
  criteria: Array<string>,
  feedback?: ReviewerFeedback,
): string {
  return [
    `Task: ${task}`,
    "Review criteria:",
    ...criteria.map((criterion: string): string => `- ${criterion}`),
    feedback ? `Reviewer feedback: ${feedback.feedback}` : "",
    feedback?.failedCriteria.length
      ? `Failed criteria: ${feedback.failedCriteria.join("; ")}`
      : "",
    "Return only the artifact text.",
  ]
    .filter((line: string): boolean => line.length > 0)
    .join("\n");
}

/**
 * reviewer agent가 artifact를 평가할 prompt를 구성합니다.
 *
 * 호출자/맥락: `runOpenAiSeparateReviewerAgent()`가 producer artifact 생성 직후 호출합니다.
 *
 * 사용 시점/목적: artifact를 task와 criteria 기준으로 검토하고 strict JSON feedback을 받기 위해 사용합니다.
 *
 * 책임/계약: task, criteria, artifact, 기대 JSON field 안내를 같은 input에 포함합니다.
 *
 * 데이터 흐름: task/criteria/artifact -> reviewer prompt.
 *
 * 부작용: 없음. 문자열만 생성합니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 함수입니다.
 *
 * 예외/오류: 의도된 throw는 없습니다.
 *
 * 반환값: reviewer agent에 전달할 prompt 문자열입니다.
 *
 * 설명: prompt는 JSON feedback을 요청하지만 검증은 `parseReviewerFeedback()`가 수행합니다.
 *
 * @param task producer artifact가 해결해야 할 작업 설명입니다.
 * @param criteria reviewer가 확인할 기준 목록입니다.
 * @param artifact producer가 만든 검증 전 artifact text입니다.
 * @returns `ReviewerAgent`에 전달할 prompt 문자열입니다.
 */
export function buildReviewerPrompt(
  task: string,
  criteria: Array<string>,
  artifact: string,
): string {
  return [
    "Review the artifact against the criteria. Return strict JSON.",
    `Task: ${task}`,
    "Criteria:",
    ...criteria.map((criterion: string): string => `- ${criterion}`),
    "Artifact:",
    artifact,
    "JSON fields: approved, feedback, failedCriteria, riskNotes.",
  ].join("\n");
}

/**
 * reviewer feedback JSON이 object인지 확인하는 내부 guard입니다.
 *
 * 호출자/맥락: `parseReviewerFeedback()`가 JSON.parse 결과를 읽기 전에 호출합니다.
 *
 * 책임/계약: null과 배열을 제외한 object만 record로 통과시킵니다.
 *
 * 데이터 흐름: parsed JSON -> Record.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 입력 값을 mutate하지 않는 순수 guard입니다.
 *
 * 예외/오류: object가 아니면 reviewer feedback 계약 오류를 throw합니다.
 *
 * 반환값: key 접근 가능한 record입니다.
 *
 * 설명: 외부 JSON은 TypeScript type만으로 안전하지 않습니다. 이 guard가 runtime boundary를 좁힙니다.
 *
 * @param value 검증할 JSON 후보 값입니다.
 * @returns null과 배열이 아닌 record입니다.
 * @throws Error feedback이 JSON object가 아닐 때 발생합니다.
 */
function readRecord(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new Error("Reviewer feedback must be a JSON object.");
}

/**
 * reviewer feedback의 필수 문자열 field를 읽습니다.
 *
 * 호출자/맥락: feedback, failedCriteria 원소, riskNotes 원소 검증에서 호출합니다.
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
 * 설명: 빈 feedback은 현재 계약에서 허용하지 않습니다. revision prompt에 반영할 설명이 필요하기 때문입니다.
 *
 * @param value 읽을 field 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns trim된 non-empty 문자열입니다.
 * @throws Error field가 필수 문자열 계약을 만족하지 않을 때 발생합니다.
 */
function readString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Reviewer feedback is missing ${fieldName}.`);
  }
  return value.trim();
}

/**
 * reviewer feedback의 문자열 배열 field를 검증합니다.
 *
 * 호출자/맥락: `parseReviewerFeedback()`가 failedCriteria와 riskNotes를 읽을 때 호출합니다.
 *
 * 책임/계약: 배열 shape를 요구하고 각 원소를 trim된 non-empty 문자열로 바꿉니다.
 *
 * 데이터 흐름: unknown array 후보 -> string 배열.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 새 배열을 반환하고 입력 배열을 mutate하지 않습니다.
 *
 * 예외/오류: 배열이 아니거나 원소가 문자열 계약을 만족하지 않으면 Error를 throw합니다.
 *
 * 반환값: trim된 문자열 배열입니다. 빈 배열은 허용됩니다.
 *
 * 설명: 승인된 review에서는 failedCriteria와 riskNotes가 빈 배열일 수 있습니다. 빈 배열은 누락과 다릅니다.
 *
 * @param value 읽을 배열 후보 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns trim된 문자열 배열입니다.
 * @throws Error field가 문자열 배열 계약을 만족하지 않을 때 발생합니다.
 */
function readStringArray(value: unknown, fieldName: string): Array<string> {
  if (!Array.isArray(value)) {
    throw new Error(`Reviewer feedback is missing ${fieldName}.`);
  }
  return value.map((item: unknown): string => readString(item, fieldName));
}

/**
 * reviewer agent output을 revision loop가 사용할 feedback으로 검증합니다.
 *
 * 호출자/맥락: `runOpenAiSeparateReviewerAgent()`가 reviewer 실행 직후 호출합니다.
 *
 * 사용 시점/목적: reviewer의 JSON 후보를 loop 종료와 다음 producer prompt에 안전하게 쓰기 위해 사용합니다.
 *
 * 책임/계약: 빈 출력, JSON object shape, approved boolean, feedback, failedCriteria, riskNotes를 검증합니다.
 *
 * 데이터 흐름: unknown agent output -> text normalization -> JSON.parse -> `ReviewerFeedback`.
 *
 * 부작용: 없음. state 변경은 caller workflow가 수행합니다.
 *
 * 상태 안전성: 새 feedback 객체와 새 배열을 반환합니다.
 *
 * 예외/오류: 빈 출력, JSON parse 실패, 필수 field 누락, approved type 오류에서 Error가 발생합니다.
 *
 * 반환값: revision loop가 사용할 구조화 feedback입니다.
 *
 * 설명: `approved`는 boolean이어야 합니다. 문자열 `"true"` 같은 값은 loop 제어 신호로 받아들이지 않습니다.
 *
 * @param output reviewer agent가 반환한 검증 전 출력입니다.
 * @returns 검증된 reviewer feedback입니다.
 * @throws Error 출력이 reviewer feedback 계약을 만족하지 않을 때 발생합니다.
 */
export function parseReviewerFeedback(output: unknown): ReviewerFeedback {
  const outputText: string = toTextOutput(output).trim();
  if (!outputText) {
    throw new Error("Reviewer agent returned empty output.");
  }

  const record: Record<string, unknown> = readRecord(JSON.parse(outputText));
  if (typeof record.approved !== "boolean") {
    throw new Error("Reviewer feedback is missing approved.");
  }

  return {
    approved: record.approved,
    feedback: readString(record.feedback, "feedback"),
    failedCriteria: readStringArray(record.failedCriteria, "failedCriteria"),
    riskNotes: readStringArray(record.riskNotes, "riskNotes"),
  };
}

/**
 * producer와 reviewer를 분리해 목표 충족 여부와 수정 흐름을 보여줍니다.
 *
 * 호출자/맥락: CLI 직접 실행, chapter 11 spec, 학습자가 import한 예제 코드에서 호출합니다.
 *
 * 사용 시점/목적: self-review 편향을 줄이기 위해 작성과 검토 역할을 분리한 bounded revision을 보여줄 때 사용합니다.
 *
 * 책임/계약: producer 실행, reviewer 실행, feedback parsing, artifact/review history, 승인 종료를 orchestration합니다.
 *
 * 데이터 흐름: task/criteria -> producer artifact -> reviewer feedback -> 다음 producer prompt 또는 final result.
 *
 * 부작용: 실제 runner 사용 시 network 호출이 있고, optional logger가 state/request/response log를 남깁니다.
 *
 * 상태 안전성: workflow state는 호출 단위 local 값입니다. runner와 logger의 공유 상태는 caller가 소유합니다.
 *
 * 예외/오류: runtime config 오류, runner rejection, 빈 artifact, feedback parser 오류가 Promise rejection으로 전파됩니다.
 *
 * 반환값: artifact/review history, 승인 여부, 마지막 artifact, modelName을 담은 Promise resolve 값입니다.
 *
 * 설명: reviewer가 승인하지 않으면 feedback과 failed criteria를 다음 producer prompt에 넣습니다. `maxRevisions`가 반복을 제한합니다.
 *
 * @param options task, criteria, 반복 제한, runtime dependency를 바꾸는 선택 옵션입니다.
 * @returns separate reviewer workflow의 최종 관찰 결과입니다.
 * @throws Error runner 실행이나 reviewer output 계약 검증이 실패할 때 발생합니다.
 */
export async function runOpenAiSeparateReviewerAgent(
  options: RunSeparateReviewerAgentOptions = {},
): Promise<SeparateReviewerResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const task: string =
    options.task ??
    "Write a safe outline for resolving a customer billing inquiry.";
  const criteria: Array<string> = options.criteria ?? [
    "The response confirms the user goal.",
    "The response states a next action.",
    "The response escalates missing account evidence.",
  ];
  const maxRevisions: number = options.maxRevisions ?? 2;
  const logger: GoalMonitoringLogger | undefined = options.logger;
  const producerAgent: Agent = new Agent({
    name: "ProducerAgent",
    instructions:
      "Produce the requested artifact. Use reviewer feedback only when it is included in the input.",
    model: runtimeConfig.backendModel,
  });
  const reviewerAgent: Agent = new Agent({
    name: "ReviewerAgent",
    instructions:
      "Review the artifact against the criteria and return only JSON feedback.",
    model: runtimeConfig.backendModel,
  });
  const state: SeparateReviewerState = {
    task,
    criteria,
    artifacts: [],
    reviews: [],
  };

  let feedback: ReviewerFeedback | undefined;

  for (let revision: number = 0; revision <= maxRevisions; revision += 1) {
    logger?.(
      `[separate-reviewer] state: revision=${revision}/${maxRevisions} artifacts=${state.artifacts.length} reviews=${state.reviews.length} approved=false`,
    );
    const producerPrompt: string = buildProducerPrompt(
      task,
      criteria,
      feedback,
    );
    logger?.(
      `[separate-reviewer] request:producer agent=${producerAgent.name} input="${toGoalMonitoringLogPreview(producerPrompt)}"`,
    );
    const producerResult: AgentRunResult = await runner.run(
      producerAgent,
      producerPrompt,
      { maxTurns: 2 },
    );
    logger?.(
      `[separate-reviewer] response:producer output="${toGoalMonitoringLogPreview(producerResult.finalOutput)}"`,
    );
    const artifact: string = toTextOutput(producerResult.finalOutput).trim();
    if (!artifact) {
      throw new Error("Producer agent returned empty output.");
    }

    state.artifacts.push({ revision, content: artifact });

    const reviewerPrompt: string = buildReviewerPrompt(task, criteria, artifact);
    logger?.(
      `[separate-reviewer] request:reviewer agent=${reviewerAgent.name} input="${toGoalMonitoringLogPreview(reviewerPrompt)}"`,
    );
    const reviewResult: AgentRunResult = await runner.run(
      reviewerAgent,
      reviewerPrompt,
      { maxTurns: 2 },
    );
    logger?.(
      `[separate-reviewer] response:reviewer output="${toGoalMonitoringLogPreview(reviewResult.finalOutput)}"`,
    );
    feedback = parseReviewerFeedback(reviewResult.finalOutput);
    state.reviews.push(feedback);
    logger?.(
      `[separate-reviewer] state:revision revision=${revision} approved=${feedback.approved} artifacts=${state.artifacts.length} reviews=${state.reviews.length}`,
    );

    if (feedback.approved) {
      break;
    }
  }

  const finalArtifact: string =
    state.artifacts[state.artifacts.length - 1]?.content ?? "";
  const lastReview: ReviewerFeedback | undefined =
    state.reviews[state.reviews.length - 1];

  return {
    state,
    approved: lastReview?.approved ?? false,
    finalArtifact,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiSeparateReviewerAgent({ logger: console.log })
    .then((result: SeparateReviewerResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
