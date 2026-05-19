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
 * 이 파일을 읽는 법: 11장 Goal Setting and Monitoring의 "목표 계약"을
 * OpenAI Agents SDK의 agent 실행, 구조화 출력 검증, local store 저장으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`은 agent 실행 결과를 `finalOutput`으로 돌려줍니다. 이 값은 검증 전 외부 출력이므로
 * 다음 workflow가 바로 믿을 수 있는 domain object가 아닙니다. 문자열로 정규화하고 JSON으로 파싱한 뒤,
 * 목표 계약에 필요한 필드가 있는지 TypeScript 코드가 확인해야 합니다.
 *
 * 이해 확인 문제:
 * 문제: `finalOutput`이 JSON처럼 보이면 검증 없이 `GoalContract`로 써도 되나요?
 * 풀이: 안 됩니다. 외부 출력은 비어 있거나 필드가 빠질 수 있으므로 parser가 계약을 확인해야 합니다.
 * 정답: 검증한 뒤 사용해야 합니다.
 * 왜 이 문제가 필요한가: 모델 출력과 application state 사이의 boundary를 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 11의 goal setting은 모호한 목표를 objective, success criteria, constraints, monitoring signals로 바꾸는 단계입니다.
 * 이 파일은 `GoalContractAgent`가 strict JSON을 만들게 하고, `parseGoalContractOutput()`이 그 JSON을 `GoalContract`로
 * 읽습니다. `GoalContractStore`는 다음 monitor 단계가 같은 목표 계약을 다시 읽을 수 있게 하는 저장 경계입니다.
 *
 * 이해 확인 문제:
 * 문제: success criteria와 monitoring signals를 따로 두는 이유는 무엇인가요?
 * 풀이: success criteria는 달성 기준이고, monitoring signals는 진행 중 위험을 관찰하는 신호입니다.
 * 정답: 달성 기준과 관찰 신호의 책임이 다르기 때문입니다.
 * 왜 이 문제가 필요한가: 목표 설정과 목표 감시가 같은 문자열 하나로 뭉개지지 않게 하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiGoalContract()`는 입력 목표와 제약을 prompt로 만들고 `GoalContractAgent`를 실행합니다.
 * 응답은 `parseGoalContractOutput()`을 지나 `GoalContract`가 되고, store에 저장됩니다. 반환값에는 계약,
 * 저장 여부, 사용 모델, 실제 prompt가 함께 들어 있어 request와 state 흐름을 확인할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: store에 저장한 뒤 다시 `get()`으로 확인하는 이유는 무엇인가요?
 * 풀이: 목표 계약이 다음 단계에서 읽을 수 있는 상태로 남았는지 observable result로 보여주기 위해서입니다.
 * 정답: persisted 상태를 명확히 확인하기 위해서입니다.
 * 왜 이 문제가 필요한가: goal contract는 생성만이 아니라 monitor가 읽을 수 있게 보존되어야 하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 예제의 핵심은 목표를 모델 출력에만 맡기지 않고 application 계약으로 고정하는 것입니다. Agent는 후보 JSON을 만들고,
 * parser는 필수 필드를 검증하며, store는 다음 workflow가 읽을 state를 보존합니다. 그래서 goal setting을
 * prompt, response, validated contract, persisted state가 이어지는 OpenAI SDK workflow로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: agent, parser, store를 나누면 어떤 점이 좋아지나요?
 * 풀이: 모델 호출, 출력 검증, 상태 저장 책임을 분리해 네트워크 없는 테스트에서도 흐름을 검증할 수 있습니다.
 * 정답: 실행 책임과 검증 책임, 저장 책임을 분리할 수 있습니다.
 * 왜 이 문제가 필요한가: 목표 계약 workflow의 Single Source of Truth가 어디서 만들어지는지 이해하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `finalOutput`은 검증 전 외부 출력이다.
 * - 2단계에서 알아야 할 핵심: 목표 계약은 objective, criteria, constraints, monitoring signals로 구조화된다.
 * - 원문이 말하는 핵심: agent가 움직일 목표는 측정 가능하고 감시 가능한 계약이어야 한다.
 * - 문제를 통해 확인해야 할 핵심: prompt, response, parser, store가 목표 설정 흐름을 만든다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./11-goal-setting-and-monitoring/openai-goal-contract.ts
 */

/**
 * 목표 달성 여부를 판단할 수 있게 만드는 개별 성공 기준입니다.
 *
 * 호출자/맥락: goal contract parser, store, spec fixture, 이후 monitor 단계가 읽습니다.
 *
 * 책임/계약: 사람이 읽는 기준과 측정 이름, 목표 상태를 함께 보존합니다.
 *
 * 데이터 흐름: agent JSON 출력 -> parser 검증 -> `GoalContract.successCriteria`.
 *
 * 부작용: 없음. 목표 계약 내부의 값 객체 역할입니다.
 *
 * 상태 안전성: workflow가 mutate하지 않는 계약 값으로 다룹니다.
 *
 * 설명: `metric`과 `target`은 실행 코드가 아니라 monitor가 해석할 측정 설명입니다.
 */
export type SuccessCriterion = {
  id: string;
  description: string;
  metric: string;
  target: string;
};

/**
 * monitoring loop가 관찰해야 하는 진행 신호입니다.
 *
 * 호출자/맥락: `GoalContract`를 만든 뒤 progress monitor나 reviewer 단계가 참고할 수 있습니다.
 *
 * 책임/계약: 어떤 source에서 어떤 warning condition을 관찰할지 계약으로 남깁니다.
 *
 * 데이터 흐름: agent JSON 출력 -> parser 검증 -> 저장된 goal contract.
 *
 * 부작용: 없음. 관찰 규칙의 shape만 정의합니다.
 *
 * 상태 안전성: 불변 값처럼 다루며 runtime subscription을 직접 만들지 않습니다.
 *
 * 설명: signal은 실제 감시 실행이 아니라 감시해야 할 항목의 설명입니다.
 */
export type MonitoringSignal = {
  name: string;
  source: string;
  warningCondition: string;
};

/**
 * goal setting 결과를 다음 단계가 읽을 수 있게 고정한 계약입니다.
 *
 * 호출자/맥락: `runOpenAiGoalContract()`, `InMemoryGoalContractStore`, chapter 11 spec이 사용합니다.
 *
 * 책임/계약: objective, 성공 기준, 제약, 감시 신호, deadline을 하나의 SSOT로 묶습니다.
 *
 * 데이터 흐름: model output JSON -> parser 검증 -> store 저장 -> 후속 monitor 입력.
 *
 * 부작용: 없음. workflow 상태로 저장될 domain DTO입니다.
 *
 * 상태 안전성: store는 top-level shallow copy로 반환해 내부 Map 직접 변경을 막습니다.
 *
 * 설명: success criteria와 monitoring signals는 빈 배열이면 parser가 거부합니다.
 */
export type GoalContract = {
  id: string;
  objective: string;
  successCriteria: Array<SuccessCriterion>;
  constraints: Array<string>;
  monitoringSignals: Array<MonitoringSignal>;
  deadline: string;
};

/**
 * 목표 계약을 저장하고 나중에 monitor가 다시 읽을 수 있게 하는 저장 경계입니다.
 *
 * 호출자/맥락: `runOpenAiGoalContract()`가 기본 memory store 또는 테스트 store를 통해 호출합니다.
 *
 * 책임/계약: contract id를 기준으로 put, get, list 동작을 제공합니다.
 *
 * 데이터 흐름: 검증된 `GoalContract` -> store -> persisted 확인과 후속 조회.
 *
 * 부작용: 구현체에 따라 memory, database, cache 저장이 발생할 수 있습니다.
 *
 * 상태 안전성: 상태 소유권은 구현체가 갖고, caller는 반환된 contract를 자신의 값으로 다룹니다.
 *
 * 설명: repository boundary의 축약판입니다. 이 예제는 persistence 개념을 memory로 보여줍니다.
 */
export type GoalContractStore = {
  put: (contract: GoalContract) => Promise<void>;
  get: (id: string) => Promise<GoalContract | undefined>;
  list: () => Promise<Array<GoalContract>>;
};

/**
 * 목표 계약 agent가 받는 application 입력입니다.
 *
 * 호출자/맥락: `buildGoalContractPrompt()`와 `runOpenAiGoalContract()`가 사용합니다.
 *
 * 책임/계약: 사용자의 목표, 제약, deadline을 prompt 생성 전 단계에서 명시합니다.
 *
 * 데이터 흐름: options 기본값 또는 caller 입력 -> prompt 문자열.
 *
 * 부작용: 없음. prompt 생성을 위한 command DTO입니다.
 *
 * 상태 안전성: caller가 소유하며 workflow 내부에서 mutate하지 않습니다.
 *
 * 설명: 입력 기본값은 runner가 채우고, 출력 계약 검증은 parser가 맡습니다.
 */
export type GoalContractInput = {
  objective: string;
  constraints: Array<string>;
  deadline: string;
};

/**
 * 목표 계약 workflow가 학습자에게 보여주는 최종 결과입니다.
 *
 * 호출자/맥락: CLI 직접 실행, spec, 학습용 import 실행에서 사용합니다.
 *
 * 책임/계약: 검증된 contract, 저장 확인 여부, model 이름, 실제 prompt를 함께 반환합니다.
 *
 * 데이터 흐름: runner output -> parser -> store -> observable result.
 *
 * 부작용: 없음. 이미 실행된 workflow의 결과 DTO입니다.
 *
 * 상태 안전성: 반환 객체는 caller가 소유합니다.
 *
 * 설명: `persisted`는 store의 `get()` 확인 결과입니다. store 오류는 Promise rejection으로 전파됩니다.
 */
export type GoalContractResult = {
  contract: GoalContract;
  persisted: boolean;
  modelName: string;
  prompt: string;
};

/**
 * 목표 계약 생성 workflow의 주입 가능한 옵션입니다.
 *
 * 호출자/맥락: CLI는 기본값을 쓰고, spec은 runner, store, runtimeConfig, logger를 주입합니다.
 *
 * 책임/계약: network 실행과 저장, 로그 출력을 caller가 테스트 가능하게 바꿀 수 있게 합니다.
 *
 * 데이터 흐름: Partial input과 optional dependency -> `runOpenAiGoalContract()` orchestration.
 *
 * 부작용: 옵션 자체는 없음. 주입된 runner, store, logger가 실행 중 부작용을 가집니다.
 *
 * 상태 안전성: runner와 store의 공유 상태는 주입한 caller가 관리합니다.
 *
 * 설명: `input`은 부분 입력입니다. 빠진 필드는 chapter 기본값으로 채워집니다.
 */
export type RunGoalContractOptions = {
  input?: Partial<GoalContractInput>;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  store?: GoalContractStore;
  logger?: GoalMonitoringLogger;
};

/**
 * 외부 DB 없이 목표 계약을 보존하는 학습용 memory store입니다.
 *
 * 호출자/맥락: `runOpenAiGoalContract()`의 기본 store이며 spec에서 persistence 확인에 사용합니다.
 *
 * 사용 시점/목적: 목표 계약이 다음 workflow에서 다시 읽힐 수 있다는 상태 저장 개념을 보여줄 때 사용합니다.
 *
 * 책임/계약: contract id별 저장, 단건 조회, 전체 목록 조회를 memory Map으로 제공합니다.
 *
 * 데이터 흐름: 검증된 `GoalContract` -> Map 저장 -> shallow copy 반환.
 *
 * 부작용: 인스턴스 내부 Map을 변경합니다. 외부 DB나 network 호출은 없습니다.
 *
 * 상태 안전성: 반환 시 shallow copy를 만들어 top-level 속성 재할당이 store에 직접 반영되지 않게 합니다.
 *
 * 설명: nested 배열과 객체는 깊은 복사를 하지 않습니다. 학습용 store라 persistence boundary만 작게 보여줍니다.
 */
export class InMemoryGoalContractStore implements GoalContractStore {
  readonly #contractsById: Map<string, GoalContract>;

  /**
   * 초기 목표 계약을 id 기준 memory index로 적재합니다.
   *
   * 호출자/맥락: spec fixture 또는 기본 store 생성 흐름에서 호출됩니다.
   *
   * 책임/계약: 같은 id가 중복되면 Map 규칙에 따라 뒤쪽 contract가 남습니다.
   *
   * 데이터 흐름: 초기 contract 배열 -> id keyed Map.
   *
   * 부작용: 새 store 인스턴스의 내부 Map을 초기화합니다.
   *
   * 상태 안전성: 입력 배열 자체는 mutate하지 않습니다.
   *
   * 반환값: 없음.
   *
   * 설명: constructor는 검증 계층이 아닙니다. 이미 검증된 contract를 받는다는 전제로 작동합니다.
   *
   * @param initialContracts store에 미리 넣을 목표 계약 목록입니다. 기본값은 빈 배열입니다.
   */
  constructor(initialContracts: Array<GoalContract> = []) {
    this.#contractsById = new Map<string, GoalContract>(
      initialContracts.map(
        (contract: GoalContract): [string, GoalContract] => [
          contract.id,
          contract,
        ],
      ),
    );
  }

  /**
   * 목표 계약을 id 기준으로 저장하거나 교체합니다.
   *
   * 호출자/맥락: `runOpenAiGoalContract()`가 parser를 통과한 contract를 저장할 때 호출합니다.
   *
   * 책임/계약: 같은 id의 기존 contract가 있으면 새 contract로 대체합니다.
   *
   * 데이터 흐름: `GoalContract` -> 내부 Map.
   *
   * 부작용: 내부 Map 상태를 변경합니다.
   *
   * 상태 안전성: top-level shallow copy를 저장해 caller의 객체 재할당과 store 상태를 분리합니다.
   *
   * 반환값: Promise가 resolve되면 저장이 끝난 상태입니다.
   *
   * 설명: Promise 형태는 persistence boundary와 테스트 seam을 맞추기 위한 계약입니다.
   *
   * @param contract 저장할 검증 완료 목표 계약입니다. `id`가 store key입니다.
   * @returns 저장 완료 시 resolve되는 Promise입니다.
   */
  async put(contract: GoalContract): Promise<void> {
    this.#contractsById.set(contract.id, { ...contract });
  }

  /**
   * id로 저장된 목표 계약을 조회합니다.
   *
   * 호출자/맥락: `runOpenAiGoalContract()`가 persisted 여부를 확인하고, spec이 저장 결과를 검증할 때 호출합니다.
   *
   * 책임/계약: id가 없으면 `undefined`를 반환합니다.
   *
   * 데이터 흐름: id 문자열 -> 내부 Map 조회 -> shallow copy 또는 `undefined`.
   *
   * 부작용: 없음. 조회만 수행합니다.
   *
   * 상태 안전성: 반환 contract는 top-level copy입니다.
   *
   * 반환값: 저장된 contract의 copy입니다. 없으면 `undefined`입니다.
   *
   * 설명: `undefined`는 없는 id를 뜻합니다. 빈 contract를 뜻하지 않습니다.
   *
   * @param id 조회할 goal contract id입니다. 빈 문자열 검증은 하지 않습니다.
   * @returns contract copy 또는 없는 id를 나타내는 `undefined`입니다.
   */
  async get(id: string): Promise<GoalContract | undefined> {
    const contract: GoalContract | undefined = this.#contractsById.get(id);
    return contract ? { ...contract } : undefined;
  }

  /**
   * store에 저장된 모든 목표 계약을 나열합니다.
   *
   * 호출자/맥락: chapter 11 spec이 저장 개수를 확인할 때 호출합니다.
   *
   * 책임/계약: Map insertion order에 따라 contract copy 배열을 반환합니다.
   *
   * 데이터 흐름: 내부 Map values -> shallow copy 배열.
   *
   * 부작용: 없음. 조회만 수행합니다.
   *
   * 상태 안전성: 반환 배열과 top-level contract 객체는 caller가 소유합니다.
   *
   * 반환값: 저장된 contract copy 배열입니다. 비어 있으면 빈 배열입니다.
   *
   * 설명: 반환 순서는 Map의 삽입 순서를 따릅니다. 정렬 규칙은 별도로 적용하지 않습니다.
   *
   * @returns 저장된 모든 contract의 copy 배열입니다.
   */
  async list(): Promise<Array<GoalContract>> {
    return Array.from(this.#contractsById.values()).map(
      (contract: GoalContract): GoalContract => ({ ...contract }),
    );
  }
}

/**
 * 문자열이 아닌 `finalOutput`도 JSON 텍스트로 확인할 수 있게 바꿉니다.
 *
 * 호출자/맥락: parser와 로그 preview가 agent 실행 결과를 문자열 경계로 넘길 때 사용합니다.
 *
 * 사용 시점/목적: SDK 또는 fake runner가 객체를 돌려주는 경우에도 같은 parser 흐름을 태웁니다.
 *
 * 책임/계약: 문자열은 그대로 반환하고, 그 외 값은 JSON.stringify 결과로 변환합니다.
 *
 * 데이터 흐름: unknown output -> JSON 텍스트.
 *
 * 부작용: 없음. 입력 값을 mutate하지 않습니다.
 *
 * 상태 안전성: 공유 상태가 없는 순수 변환 함수입니다.
 *
 * 예외/오류: 순환 참조처럼 JSON 직렬화할 수 없는 값이면 오류가 전파됩니다.
 *
 * 반환값: 변환된 문자열입니다. 직렬화 결과가 `undefined`이면 빈 문자열입니다.
 *
 * 설명: 빈 문자열은 parser에서 별도 오류로 다룹니다. 변환 함수는 출력의 의미를 검증하지 않습니다.
 *
 * @param output agent가 돌려준 검증 전 출력입니다.
 * @returns parser가 읽을 수 있는 JSON 후보 문자열입니다.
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
 * 호출자/맥락: 파일 하단의 direct-run guard가 호출합니다.
 *
 * 사용 시점/목적: spec import 중에는 예제 workflow가 자동 실행되지 않게 막습니다.
 *
 * 책임/계약: `NODE_TEST_CONTEXT`가 있으면 false를 반환하고, CLI path가 현재 module URL과 같을 때만 true를 반환합니다.
 *
 * 데이터 흐름: `import.meta.url`, `process.argv`, env -> boolean.
 *
 * 부작용: 없음. process 값을 읽기만 합니다.
 *
 * 상태 안전성: 공유 상태를 변경하지 않습니다.
 *
 * 예외/오류: path URL 변환 과정의 런타임 오류가 전파될 수 있습니다.
 *
 * 반환값: 직접 실행이면 true, import 또는 테스트 환경이면 false입니다.
 *
 * 설명: Node의 experimental strip types 실행에서도 같은 guard를 재사용하기 위한 작은 utility입니다.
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
 * CLI 오류를 학습자가 읽기 쉬운 한 줄로 보여줍니다.
 *
 * 호출자/맥락: 파일 하단 direct-run Promise chain의 catch callback에서 호출합니다.
 *
 * 사용 시점/목적: 예제 실행 실패를 stack trace보다 짧은 메시지와 exit code로 드러낼 때 사용합니다.
 *
 * 책임/계약: Error이면 message를, 아니면 문자열 변환값을 stderr로 출력하고 exitCode를 1로 지정합니다.
 *
 * 데이터 흐름: unknown error -> console error message와 process exit code.
 *
 * 부작용: `console.error()`를 호출하고 `process.exitCode`를 변경합니다.
 *
 * 상태 안전성: process 전역 상태를 바꾸므로 CLI boundary에서만 호출합니다.
 *
 * 예외/오류: console 출력 실패 같은 런타임 오류는 전파될 수 있습니다.
 *
 * 반환값: 없음.
 *
 * 설명: 테스트 import 중에는 direct-run guard 때문에 호출되지 않습니다. workflow 내부 오류를 삼키지 않습니다.
 *
 * @param error Promise rejection에서 받은 오류 값입니다.
 */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/**
 * 목표 계약 agent에게 전달할 structured prompt를 만듭니다.
 *
 * 호출자/맥락: `runOpenAiGoalContract()`와 spec의 fake runner 입력 검증에서 호출됩니다.
 *
 * 사용 시점/목적: objective, deadline, constraints를 모델이 strict JSON 계약으로 바꾸도록 요청할 때 사용합니다.
 *
 * 책임/계약: 입력 순서를 objective, deadline, constraints, 반환 JSON field 안내 순서로 고정합니다.
 *
 * 데이터 흐름: `GoalContractInput` -> agent input 문자열.
 *
 * 부작용: 없음. 문자열만 생성합니다.
 *
 * 상태 안전성: 공유 상태 없는 순수 함수입니다.
 *
 * 예외/오류: 의도된 throw는 없습니다.
 *
 * 반환값: 줄바꿈으로 연결된 prompt 문자열입니다.
 *
 * 설명: prompt는 출력 schema를 설명하지만 검증을 대체하지 않습니다. 최종 계약 확인은 parser가 맡습니다.
 *
 * @param input 목표, deadline, 제약을 담은 command DTO입니다.
 * @returns `GoalContractAgent`에 전달할 prompt 문자열입니다.
 */
export function buildGoalContractPrompt(input: GoalContractInput): string {
  return [
    "Create a goal contract as strict JSON.",
    `Objective: ${input.objective}`,
    `Deadline: ${input.deadline}`,
    "Constraints:",
    ...input.constraints.map((constraint: string): string => `- ${constraint}`),
    "Return exactly one JSON object with these top-level keys: id, objective, successCriteria, constraints, monitoringSignals, deadline.",
    "The constraints key is mandatory. Copy the constraints above verbatim as a JSON string array. If no constraints are listed, return constraints as an empty array.",
    "Return successCriteria as objects with id, description, metric, target.",
    "Return monitoringSignals as objects with name, source, warningCondition.",
    "Do not rename constraints to limitations, requirements, scope, or notes.",
    "JSON shape:",
    '{"id":"goal_contract_short_name","objective":"...","successCriteria":[{"id":"criterion_1","description":"...","metric":"...","target":"..."}],"constraints":["..."],"monitoringSignals":[{"name":"...","source":"...","warningCondition":"..."}],"deadline":"..."}',
  ].join("\n");
}

/**
 * parser가 JSON object boundary를 확인하는 내부 guard입니다.
 *
 * 호출자/맥락: goal contract parser의 nested field reader들이 사용합니다.
 *
 * 책임/계약: 배열과 null을 제외한 object만 record로 통과시킵니다.
 *
 * 데이터 흐름: JSON.parse 결과 또는 nested item -> Record.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 입력을 mutate하지 않는 순수 guard입니다.
 *
 * 예외/오류: object가 아니면 goal contract 출력 오류를 throw합니다.
 *
 * 반환값: key 접근이 가능한 record입니다.
 *
 * 설명: TypeScript type assertion은 런타임 검증이 아닙니다. 이 guard가 외부 JSON boundary를 좁힙니다.
 *
 * @param value 검증할 JSON 후보 값입니다.
 * @returns null과 배열을 제외한 record입니다.
 * @throws Error 값이 JSON object 계약을 만족하지 않을 때 발생합니다.
 */
function readObject(value: unknown): Record<string, unknown> {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  throw new Error("Goal contract output must be a JSON object.");
}

/**
 * 필수 문자열 field를 trim된 non-empty 문자열로 읽습니다.
 *
 * 호출자/맥락: `parseGoalContractOutput()`과 nested criteria, signal reader가 사용합니다.
 *
 * 책임/계약: 문자열이 아니거나 trim 후 빈 값이면 해당 field 누락으로 간주합니다.
 *
 * 데이터 흐름: unknown field value -> trimmed string.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 공유 상태 없는 순수 검증 함수입니다.
 *
 * 예외/오류: 필수 문자열 계약을 만족하지 않으면 Error를 throw합니다.
 *
 * 반환값: trim된 문자열입니다. 빈 문자열은 반환하지 않습니다.
 *
 * 설명: fieldName은 오류 메시지의 경로 역할을 합니다. nested 배열 index를 포함할 수 있습니다.
 *
 * @param value 읽을 field 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름 또는 경로입니다.
 * @returns trim된 non-empty 문자열입니다.
 * @throws Error field가 문자열 계약을 만족하지 않을 때 발생합니다.
 */
function readString(value: unknown, fieldName: string): string {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`Goal contract output is missing ${fieldName}.`);
  }
  return value.trim();
}

/**
 * 필수 문자열 배열 field를 검증해 trim된 문자열 배열로 읽습니다.
 *
 * 호출자/맥락: `parseGoalContractOutput()`이 constraints를 읽을 때 호출합니다.
 *
 * 책임/계약: 배열 shape를 요구하고 각 원소는 `readString()` 계약을 따릅니다.
 *
 * 데이터 흐름: unknown array 후보 -> string 배열.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 새 배열을 반환하며 입력 배열을 mutate하지 않습니다.
 *
 * 예외/오류: 배열이 아니거나 원소가 non-empty 문자열이 아니면 Error를 throw합니다.
 *
 * 반환값: trim된 문자열 배열입니다. 빈 배열은 현재 허용됩니다.
 *
 * 설명: constraints는 빈 배열일 수 있습니다. success criteria와 monitoring signals는 별도 reader가 빈 배열을 막습니다.
 *
 * @param value 읽을 배열 후보 값입니다.
 * @param fieldName 오류 메시지에 넣을 field 이름입니다.
 * @returns trim된 문자열 배열입니다.
 * @throws Error field가 문자열 배열 계약을 만족하지 않을 때 발생합니다.
 */
function readStringArray(value: unknown, fieldName: string): Array<string> {
  if (!Array.isArray(value)) {
    throw new Error(`Goal contract output is missing ${fieldName}.`);
  }
  return value.map((item: unknown): string => readString(item, fieldName));
}

/**
 * 목표 계약의 success criteria 배열을 domain DTO로 검증합니다.
 *
 * 호출자/맥락: `parseGoalContractOutput()`이 model JSON의 `successCriteria` field를 읽을 때 호출합니다.
 *
 * 책임/계약: 최소 1개 이상의 criterion과 id, description, metric, target 문자열을 요구합니다.
 *
 * 데이터 흐름: unknown JSON field -> `Array<SuccessCriterion>`.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 새 배열과 새 객체를 반환합니다.
 *
 * 예외/오류: 배열이 비었거나 필수 field가 누락되면 Error를 throw합니다.
 *
 * 반환값: 검증된 성공 기준 배열입니다. 빈 배열은 반환하지 않습니다.
 *
 * 설명: goal contract는 측정 가능한 기준 없이 저장되면 안 됩니다. 이 함수가 그 최소 계약을 지킵니다.
 *
 * @param value model JSON의 `successCriteria` 후보 값입니다.
 * @returns 검증된 성공 기준 배열입니다.
 * @throws Error success criteria 계약을 만족하지 않을 때 발생합니다.
 */
function readSuccessCriteria(value: unknown): Array<SuccessCriterion> {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Goal contract output must include successCriteria.");
  }

  return value.map((item: unknown, index: number): SuccessCriterion => {
    const record: Record<string, unknown> = readObject(item);
    return {
      id: readString(record.id, `successCriteria[${index}].id`),
      description: readString(
        record.description,
        `successCriteria[${index}].description`,
      ),
      metric: readString(record.metric, `successCriteria[${index}].metric`),
      target: readString(record.target, `successCriteria[${index}].target`),
    };
  });
}

/**
 * 목표 계약의 monitoring signals 배열을 검증합니다.
 *
 * 호출자/맥락: `parseGoalContractOutput()`이 model JSON의 `monitoringSignals` field를 읽을 때 호출합니다.
 *
 * 책임/계약: 최소 1개 이상의 signal과 name, source, warningCondition 문자열을 요구합니다.
 *
 * 데이터 흐름: unknown JSON field -> `Array<MonitoringSignal>`.
 *
 * 부작용: 없음.
 *
 * 상태 안전성: 새 배열과 새 객체를 반환합니다.
 *
 * 예외/오류: 배열이 비었거나 필수 field가 누락되면 Error를 throw합니다.
 *
 * 반환값: 검증된 monitoring signal 배열입니다. 빈 배열은 반환하지 않습니다.
 *
 * 설명: monitoring signal은 다음 단계가 무엇을 관찰할지 알려주는 계약입니다. 빈 배열이면 감시 evidence가 사라집니다.
 *
 * @param value model JSON의 `monitoringSignals` 후보 값입니다.
 * @returns 검증된 monitoring signal 배열입니다.
 * @throws Error monitoring signal 계약을 만족하지 않을 때 발생합니다.
 */
function readMonitoringSignals(value: unknown): Array<MonitoringSignal> {
  if (!Array.isArray(value) || value.length === 0) {
    throw new Error("Goal contract output must include monitoringSignals.");
  }

  return value.map((item: unknown, index: number): MonitoringSignal => {
    const record: Record<string, unknown> = readObject(item);
    return {
      name: readString(record.name, `monitoringSignals[${index}].name`),
      source: readString(record.source, `monitoringSignals[${index}].source`),
      warningCondition: readString(
        record.warningCondition,
        `monitoringSignals[${index}].warningCondition`,
      ),
    };
  });
}

/**
 * 모델 출력이 다음 workflow에서 쓸 수 있는 목표 계약인지 확인합니다.
 *
 * 호출자/맥락: `runOpenAiGoalContract()`와 parser-focused 테스트가 호출합니다.
 *
 * 사용 시점/목적: agent의 `finalOutput`을 store에 넣기 전 application 계약으로 좁힐 때 사용합니다.
 *
 * 책임/계약: 비어 있지 않은 JSON object와 필수 goal contract field를 검증합니다.
 *
 * 데이터 흐름: unknown agent output -> text normalization -> JSON.parse -> `GoalContract`.
 *
 * 부작용: 없음. 저장이나 network 호출을 하지 않습니다.
 *
 * 상태 안전성: 새 객체와 nested 배열을 반환합니다.
 *
 * 예외/오류: 빈 출력, JSON parse 실패, 필수 field 누락, 빈 criteria/signals에서 Error가 발생합니다.
 *
 * 반환값: 검증된 `GoalContract`입니다. `undefined`나 부분 객체를 반환하지 않습니다.
 *
 * 설명: agent가 strict JSON을 요청받아도 외부 출력은 신뢰 경계 밖에 있습니다. 이 parser가 store 이전의 SSOT 검증 지점입니다.
 *
 * @param output agent가 반환한 검증 전 출력입니다.
 * @returns store와 monitor 단계가 읽을 수 있는 목표 계약입니다.
 * @throws Error 출력이 목표 계약 JSON 계약을 만족하지 않을 때 발생합니다.
 */
export function parseGoalContractOutput(output: unknown): GoalContract {
  const outputText: string = toTextOutput(output).trim();
  if (!outputText) {
    throw new Error("Goal contract agent returned empty output.");
  }

  const firstParsed: unknown = JSON.parse(outputText);
  const parsed: unknown =
    typeof firstParsed === "string" ? JSON.parse(firstParsed) : firstParsed;
  const record: Record<string, unknown> = readObject(parsed);
  return {
    id: readString(record.id, "id"),
    objective: readString(record.objective, "objective"),
    successCriteria: readSuccessCriteria(record.successCriteria),
    constraints: readStringArray(record.constraints, "constraints"),
    monitoringSignals: readMonitoringSignals(record.monitoringSignals),
    deadline: readString(record.deadline, "deadline"),
  };
}

/**
 * 목표 설정 단계를 OpenAI Agent 실행과 local state 저장으로 보여줍니다.
 *
 * 호출자/맥락: CLI 직접 실행, chapter 11 spec, 학습자가 직접 import한 예제 코드에서 호출합니다.
 *
 * 사용 시점/목적: high-level objective를 측정 가능한 goal contract로 만들고 persisted 상태를 확인할 때 사용합니다.
 *
 * 책임/계약: 입력 기본값 보완, prompt 생성, agent 실행, output 검증, store 저장, 로그 기록을 orchestration합니다.
 *
 * 데이터 흐름: options input/runtime dependencies -> `GoalContractAgent` prompt -> parser -> store -> result DTO.
 *
 * 부작용: 실제 runner 사용 시 network 호출을 하고, store와 optional logger에 상태를 남깁니다.
 *
 * 상태 안전성: workflow local state는 호출 단위로만 유지됩니다. store와 runner 공유 상태는 주입한 caller가 소유합니다.
 *
 * 예외/오류: runtime config 오류, runner rejection, parser 오류, store 오류가 Promise rejection으로 전파됩니다.
 *
 * 반환값: contract, persisted 여부, model name, prompt가 담긴 Promise resolve 값입니다.
 *
 * 설명: agent가 만든 JSON을 곧바로 저장하지 않습니다. parser를 통과한 contract만 store boundary로 넘어갑니다.
 *
 * @param options 입력과 runtime dependency를 바꾸는 선택 옵션입니다. 생략하면 chapter 기본값과 실제 Runner를 사용합니다.
 * @returns 목표 계약 생성과 저장 확인 결과입니다.
 * @throws Error runtime config, agent output, store 저장 계약을 만족하지 못할 때 발생합니다.
 */
export async function runOpenAiGoalContract(
  options: RunGoalContractOptions = {},
): Promise<GoalContractResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const store: GoalContractStore =
    options.store ?? new InMemoryGoalContractStore();
  const logger: GoalMonitoringLogger | undefined = options.logger;
  const input: GoalContractInput = {
    objective:
      options.input?.objective ??
      "Produce a concise implementation plan for a billing support automation.",
    constraints: options.input?.constraints ?? [
      "Do not expose customer private data.",
      "Escalate if billing adjustment evidence is missing.",
    ],
    deadline:
      options.input?.deadline ?? "before handing the request to an operator",
  };
  const prompt: string = buildGoalContractPrompt(input);
  logger?.(
    `[goal-contract] state: objective="${toGoalMonitoringLogPreview(input.objective, 80)}" constraints=${input.constraints.length} persisted=false`,
  );

  const agent: Agent = new Agent({
    name: "GoalContractAgent",
    instructions:
      "Turn a high-level goal into measurable criteria, constraints, and monitoring signals. Return only JSON.",
    model: runtimeConfig.backendModel,
  });

  logger?.(
    `[goal-contract] request:contract agent=${agent.name} input="${toGoalMonitoringLogPreview(prompt)}"`,
  );
  const result: AgentRunResult = await runner.run(agent, prompt, {
    maxTurns: 2,
  });
  logger?.(
    `[goal-contract] response:contract output="${toGoalMonitoringLogPreview(result.finalOutput)}"`,
  );
  const contract: GoalContract = parseGoalContractOutput(result.finalOutput);
  await store.put(contract);
  const persisted: boolean = (await store.get(contract.id)) !== undefined;
  logger?.(
    `[goal-contract] state:persisted id=${contract.id} criteria=${contract.successCriteria.length} persisted=${persisted}`,
  );

  return {
    contract,
    persisted,
    modelName: runtimeConfig.backendModel,
    prompt,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiGoalContract({ logger: console.log })
    .then((result: GoalContractResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
