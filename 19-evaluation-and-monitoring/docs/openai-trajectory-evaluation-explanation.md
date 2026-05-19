# OpenAI trajectory evaluation 코드 설명

확인한 범위: `19-evaluation-and-monitoring/openai-trajectory-evaluation.ts`의 `evaluateTrajectory()`, `buildTrajectoryScorecard()`, `runOpenAiTrajectoryEvaluation()`입니다. 이 코드는 `Evaluation and Monitoring`의 agent trajectory와 tool use 평가를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 agent 실행은 최종 답변을 만들 수 있지만, 평가자는 최종 답변뿐 아니라 어떤 tool/action을 거쳤는지도 봐야 합니다. 이 파일은 expected action과 actual action을 별도 배열로 보관합니다. `Runner.run()`은 scorecard를 만든 뒤 운영자용 설명을 생성하는 역할만 맡습니다.

이 단계의 핵심 요약 3줄

- trajectory는 final output과 별도의 실행 evidence입니다.
- `AgentAction`은 step 번호와 tool 이름을 담습니다.
- scorecard는 agent 설명보다 먼저 deterministic하게 계산됩니다.

### 이해 확인 문제
문제:
최종 답변이 맞아도 wrong tool을 사용했다면 monitoring에서 문제가 될 수 있나요?

풀이:
고위험 도메인에서는 잘못된 tool 선택이 보안, 비용, 정확도 위험을 만들 수 있습니다.

정답:
예. trajectory 평가가 별도로 필요합니다.

왜 이 문제가 필요한가:
agentic system 평가는 결과와 과정을 함께 봐야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 19는 trajectory 비교 방식으로 exact match, in-order match, any-order match, precision, recall, single-tool use를 제시합니다. `evaluateTrajectory()`는 이 비교 방식을 `TrajectoryComparisonMode`로 표현합니다. exact는 순서와 길이가 모두 같아야 하고, in-order는 필요한 action이 순서대로 있으면 extra step을 허용합니다. precision과 recall은 extra action과 missing action을 수치로 봅니다.

이 단계의 핵심 요약 3줄

- exact는 가장 엄격한 trajectory 비교입니다.
- in-order와 any-order는 더 유연한 운영 평가에 맞습니다.
- precision/recall은 관련 action 비율과 필수 action 포착률을 나눠 봅니다.

### 이해 확인 문제
문제:
actual action에 extra step이 있어도 in-order가 통과할 수 있는 조건은 무엇인가요?

풀이:
expected tool들이 actual 안에서 같은 순서로 모두 등장하면 됩니다.

정답:
필수 action sequence가 순서대로 보존되는 경우입니다.

왜 이 문제가 필요한가:
metric 선택이 agent 요구사항의 엄격도에 따라 달라짐을 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`evaluateTrajectory()`는 expected와 actual의 toolName 목록을 만들고 missingTools, extraTools, precision, recall을 계산합니다. mode가 exact, in_order, any_order, single_tool, precision_recall 중 무엇인지에 따라 `passed` 조건이 달라집니다. `runOpenAiTrajectoryEvaluation()`은 여러 mode 결과를 `TrajectoryScorecard`로 묶고, `TrajectoryEvaluationReportAgent`에게 설명을 요청합니다.

한 문장 요약:
trajectory 점수는 TypeScript가 계산하고, agent는 그 scorecard를 설명합니다.

### 이해 확인 문제
문제:
`single_tool` mode에서 `requiredToolName`이 필요한 이유는 무엇인가요?

풀이:
어떤 특정 tool 사용 여부를 검사할지 지정하지 않으면 pass/fail 기준이 없습니다.

정답:
검사 대상 tool을 명시하기 위해서입니다.

왜 이 문제가 필요한가:
특정 안전 tool이나 검색 tool 사용 여부를 monitoring할 때 필요한 계약입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 Chapter 19의 trajectory 평가를 OpenAI Agents SDK 학습 흐름에 맞게 분리합니다. deterministic scorecard는 테스트와 CI에 적합하고, agent-generated summary는 운영자가 해석하기 쉽습니다. 그래서 모델 호출이 없어도 exact/in-order/any-order/precision/recall 계산을 검증할 수 있고, 실제 실행에서는 같은 scorecard를 audit report나 evaluation dashboard에 연결할 수 있습니다.

### 이해 확인 문제
문제:
scorecard와 finalMessage를 모두 반환하는 이유는 무엇인가요?

풀이:
scorecard는 시스템이 쓰는 평가 근거이고, finalMessage는 사람이 읽는 요약입니다.

정답:
기계용 evidence와 사람용 설명을 함께 제공하기 위해서입니다.

왜 이 문제가 필요한가:
Evaluation and Monitoring은 자동 판정과 보고 흐름을 동시에 요구합니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: trajectory는 최종 답변과 별도로 저장할 실행 근거다.
- 2단계에서 알아야 할 핵심: 비교 mode마다 pass/fail의 엄격도가 다르다.
- 원문이 말하는 핵심: agent의 tool selection과 step sequence도 평가 대상이다.
- 문제를 통해 확인해야 할 핵심: scorecard를 먼저 계산하고 agent 설명은 그 뒤에 붙인다.
