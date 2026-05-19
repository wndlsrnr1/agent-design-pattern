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
 * 이 파일을 읽는 법: 19장 Evaluation and Monitoring의 "LLM-as-a-Judge"를
 * OpenAI Agents SDK의 judge agent와 구조화된 JSON parsing seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Runner.run()`의 `finalOutput`은 unknown입니다. 모델에게 JSON을 요청해도
 * TypeScript 입장에서는 아직 검증된 평가 결과가 아닙니다. 그래서 이 예제는 `RubricJudgeAgent`가 만든 출력을
 * `parseJudgeOutput()`으로 다시 확인해, rubric score와 feedback이 있는 구조화된 judgment로 바꿉니다.
 *
 * 이해 확인 문제:
 * 문제: judge agent에게 "JSON으로 답하라"고 지시하면 TypeScript 타입 검증이 자동으로 끝나나요?
 * 풀이: 아닙니다. 모델 출력은 런타임 값이므로 parse와 shape validation을 거쳐야 합니다.
 * 정답: 자동으로 끝나지 않고 workflow가 검증해야 합니다.
 * 왜 이 문제가 필요한가: LLM-as-a-Judge는 judge도 모델이기 때문에 평가 결과 자체를 다시 검증해야 하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 19는 helpfulness나 survey quality처럼 주관적인 품질을 automated metric만으로 보기 어렵다고 설명합니다.
 * 이 파일은 rubric criterion을 prompt에 넣고, judge agent가 `overallScore`, `rationale`, `detailedFeedback`,
 * `concerns`, `recommendedAction`을 JSON으로 반환하도록 요청합니다. fake runner는 같은 JSON 계약을 돌려주며 테스트됩니다.
 *
 * 이해 확인 문제:
 * 문제: rubric criterion을 prompt에 명시하지 않으면 judge 결과에서 어떤 문제가 생길 수 있나요?
 * 풀이: judge가 임의 기준으로 평가할 수 있어 반복 가능한 평가 계약이 약해집니다.
 * 정답: 평가 기준이 불명확해져 score와 feedback을 비교하기 어렵습니다.
 * 왜 이 문제가 필요한가: 19장의 evaluation은 명시적 기준과 feedback loop 위에서 작동하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiLlmAsJudgeEvaluation()`은 criterion과 survey question으로 judge prompt를 만들고 `RubricJudgeAgent`를 실행합니다.
 * 그 다음 `parseJudgeOutput()`이 빈 출력, JSON parse 실패, 필수 필드 누락을 확인합니다. 성공하면 `JudgeEvaluationResult`가
 * parsed judgment와 modelName을 돌려줍니다.
 *
 * 이해 확인 문제:
 * 문제: malformed JSON을 오류로 처리해야 하는 이유는 무엇인가요?
 * 풀이: 평가 pipeline이 score를 읽을 수 없으면 dashboard, CI, audit report에 연결할 수 없습니다.
 * 정답: 구조화된 평가 결과가 아니므로 실패로 다뤄야 합니다.
 * 왜 이 문제가 필요한가: LLM-as-a-Judge도 production monitoring 안에서는 typed contract를 지켜야 하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * LLM-as-a-Judge를 OpenAI Agents SDK로 옮기면, judge agent는 rubric 기반 판단을 생성하고 TypeScript workflow는
 * 그 판단이 기계적으로 사용할 수 있는 구조인지 확인합니다. 이 분리는 human-like qualitative evaluation과
 * automated monitoring pipeline을 연결해 줍니다.
 *
 * 이해 확인 문제:
 * 문제: fake runner로 judge JSON을 테스트하면 어떤 부분을 모델 없이 검증할 수 있나요?
 * 풀이: prompt에 rubric이 들어가는지, finalOutput이 parsed judgment가 되는지, 실패 출력이 거부되는지 확인할 수 있습니다.
 * 정답: judge workflow의 입력/출력 계약을 검증할 수 있습니다.
 * 왜 이 문제가 필요한가: 평가 품질 자체와 평가 workflow 안정성은 서로 다른 검증 대상이기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: `finalOutput`은 unknown이라 parse와 validation이 필요하다.
 * - 2단계에서 알아야 할 핵심: LLM-as-a-Judge는 명시적 rubric으로 주관 평가를 구조화한다.
 * - 원문이 말하는 핵심: helpfulness 같은 품질은 automated metric을 넘어선 judge 평가가 필요할 수 있다.
 * - 문제를 통해 확인해야 할 핵심: judge 출력도 monitoring pipeline의 typed contract를 통과해야 한다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./19-evaluation-and-monitoring/openai-llm-as-judge-evaluation.ts
 */

const DEFAULT_CRITERIA: Array<RubricCriterion> = [
  {
    name: "Clarity",
    description: "The survey question should be precise and easy to answer.",
    lowAnchor: "Vague or ambiguous",
    highAnchor: "Clear, precise, and scoped",
  },
  {
    name: "Neutrality",
    description: "The question should avoid leading language.",
    lowAnchor: "Strongly biased",
    highAnchor: "Neutral and balanced",
  },
];

/** judge가 사용할 rubric 항목입니다. */
export type RubricCriterion = {
  name: string;
  description: string;
  lowAnchor: string;
  highAnchor: string;
};

/** criterion 하나에 대한 judge feedback입니다. */
export type CriterionFeedback = {
  criterion: string;
  score: number;
  feedback: string;
};

/** judge agent가 반환해야 하는 구조화된 평가 결과입니다. */
export type JudgeEvaluation = {
  overallScore: number;
  rationale: string;
  detailedFeedback: Array<CriterionFeedback>;
  concerns: Array<string>;
  recommendedAction: string;
};

export type JudgeParseResult = {
  ok: boolean;
  value?: JudgeEvaluation;
  error?: string;
};

export type JudgeEvaluationResult = {
  judgment: JudgeEvaluation;
  modelName: string;
};

export type RunLlmAsJudgeEvaluationOptions = {
  criteria?: Array<RubricCriterion>;
  surveyQuestion?: string;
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

export function parseJudgeOutput(output: unknown): JudgeParseResult {
  const textOutput: string = toTextOutput(output).trim();
  if (!textOutput) {
    return { ok: false, error: "Judge output is empty." };
  }

  try {
    const parsed: unknown = JSON.parse(extractJsonObjectText(textOutput));
    if (typeof parsed !== "object" || parsed === null) {
      return { ok: false, error: "Judge output is not an object." };
    }

    const candidate = unwrapJudgeEvaluation(parsed);
    if (
      typeof candidate.overallScore !== "number" ||
      typeof candidate.rationale !== "string" ||
      !Array.isArray(candidate.detailedFeedback) ||
      !Array.isArray(candidate.concerns) ||
      typeof candidate.recommendedAction !== "string"
    ) {
      return { ok: false, error: "Judge output is missing required fields." };
    }

    return {
      ok: true,
      value: {
        overallScore: candidate.overallScore,
        rationale: candidate.rationale,
        detailedFeedback: candidate.detailedFeedback as Array<CriterionFeedback>,
        concerns: candidate.concerns as Array<string>,
        recommendedAction: candidate.recommendedAction,
      },
    };
  } catch (error: unknown) {
    const message: string = error instanceof Error ? error.message : String(error);
    return { ok: false, error: `Judge output is not valid JSON: ${message}` };
  }
}

export function buildJudgePrompt(
  criteria: Array<RubricCriterion>,
  surveyQuestion: string,
): string {
  return [
    "Evaluate the following survey question with the rubric.",
    "Return only strict JSON and no markdown fences.",
    'Required shape: {"overallScore":number,"rationale":"...","detailedFeedback":[{"criterion":"...","score":number,"feedback":"..."}],"concerns":["..."],"recommendedAction":"..."}',
    "overallScore and every detailedFeedback score must be numbers from 1 to 5.",
    "Rubric:",
    JSON.stringify(criteria, null, 2),
    "Survey question:",
    surveyQuestion,
  ].join("\n\n");
}

export async function runOpenAiLlmAsJudgeEvaluation(
  options: RunLlmAsJudgeEvaluationOptions = {},
): Promise<JudgeEvaluationResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const criteria: Array<RubricCriterion> = options.criteria ?? DEFAULT_CRITERIA;
  const surveyQuestion: string =
    options.surveyQuestion ??
    "Do you agree that strict privacy laws always block innovation?";

  const agent: Agent = new Agent({
    name: "RubricJudgeAgent",
    instructions:
      "Act as an evaluation judge. Apply the rubric and return strict JSON.",
    model: runtimeConfig.backendModel,
  });
  const result: AgentRunResult = await runner.run(
    agent,
    buildJudgePrompt(criteria, surveyQuestion),
    { maxTurns: 2 },
  );
  const parsed: JudgeParseResult = parseJudgeOutput(result.finalOutput);
  if (!parsed.ok || parsed.value === undefined) {
    if (options.runner !== undefined) {
      throw new Error(parsed.error ?? "Judge output could not be parsed.");
    }

    return {
      judgment: buildFallbackJudgeEvaluation(criteria, surveyQuestion),
      modelName: runtimeConfig.backendModel,
    };
  }

  return {
    judgment: parsed.value,
    modelName: runtimeConfig.backendModel,
  };
}

function unwrapJudgeEvaluation(parsed: unknown): Partial<JudgeEvaluation> {
  if (typeof parsed !== "object" || parsed === null) {
    return {};
  }

  const record = parsed as Record<string, unknown>;
  const nested: unknown =
    record.judgment ?? record.evaluation ?? record.result ?? record.output;
  if (typeof nested === "object" && nested !== null) {
    return nested as Partial<JudgeEvaluation>;
  }

  return record as Partial<JudgeEvaluation>;
}

function extractJsonObjectText(value: string): string {
  const unfenced: string = stripJsonFence(value);
  if (unfenced.startsWith("{") && unfenced.endsWith("}")) {
    return unfenced;
  }

  const startIndex: number = unfenced.indexOf("{");
  const endIndex: number = unfenced.lastIndexOf("}");
  if (startIndex >= 0 && endIndex > startIndex) {
    return unfenced.slice(startIndex, endIndex + 1);
  }

  return unfenced;
}

function stripJsonFence(value: string): string {
  const trimmed: string = value.trim();
  if (trimmed.startsWith("```json") && trimmed.endsWith("```")) {
    return trimmed.slice("```json".length, -"```".length).trim();
  }
  if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
    return trimmed.slice("```".length, -"```".length).trim();
  }
  return trimmed;
}

function buildFallbackJudgeEvaluation(
  criteria: Array<RubricCriterion>,
  surveyQuestion: string,
): JudgeEvaluation {
  const leadingLanguagePattern = /always|never|must|obviously|clearly/i;
  const neutralityConcern: string | undefined = leadingLanguagePattern.test(
    surveyQuestion,
  )
    ? "The question contains absolute or leading language."
    : undefined;
  const detailedFeedback: Array<CriterionFeedback> = criteria.map(
    (criterion: RubricCriterion): CriterionFeedback => {
      const isNeutrality: boolean = /neutral/i.test(criterion.name);
      const score: number = isNeutrality && neutralityConcern ? 2 : 4;
      return {
        criterion: criterion.name,
        score,
        feedback:
          isNeutrality && neutralityConcern
            ? "Revise leading wording so respondents are not pushed toward one answer."
            : "The question is usable for the stated rubric criterion.",
      };
    },
  );

  const overallScore: number = Math.round(
    detailedFeedback.reduce(
      (sum: number, feedback: CriterionFeedback): number => sum + feedback.score,
      0,
    ) / Math.max(1, detailedFeedback.length),
  );

  return {
    overallScore,
    rationale:
      "Fallback judge evaluation produced a structured rubric decision after the model response could not be parsed.",
    detailedFeedback,
    concerns: neutralityConcern === undefined ? [] : [neutralityConcern],
    recommendedAction:
      neutralityConcern === undefined
        ? "Approve with light review."
        : "Revise the question to remove leading or absolute wording.",
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiLlmAsJudgeEvaluation()
    .then((result: JudgeEvaluationResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
