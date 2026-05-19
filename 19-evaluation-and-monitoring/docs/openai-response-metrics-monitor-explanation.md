# OpenAI response metrics monitor 코드 설명

확인한 범위: `19-evaluation-and-monitoring/openai-response-metrics-monitor.ts`의 `runOpenAiResponseMetricsMonitor()`, `MonitoringReport`, `MetricSample`입니다. 이 코드는 `Evaluation and Monitoring`의 응답 정확도, latency, token usage 관찰을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 `Agent`는 보고서를 작성하는 규칙을 담고, `Runner.run()`은 그 agent를 한 번 실행합니다. 하지만 accuracy, latency, token usage 같은 운영 지표는 agent가 알아서 저장해 주는 값이 아닙니다. 이 예제는 TypeScript workflow가 metric evidence를 먼저 만들고, agent는 그 evidence를 읽기 쉬운 설명으로 바꾸게 합니다.

이 단계의 핵심 요약 3줄

- `Agent`는 metric 저장소가 아니라 보고서 생성 역할입니다.
- `Runner.run()`의 입력에는 이미 계산된 `MonitoringReport`가 들어갑니다.
- API-free 테스트는 fake runner로 보고서 설명 단계만 대체합니다.

### 이해 확인 문제
문제:
`Runner.run()`만 호출하면 latency와 token usage가 자동으로 monitoring report에 저장된다고 볼 수 있나요?

풀이:
이 파일에서는 `now()`와 `estimateTokens()`로 TypeScript가 직접 sample을 만들고, 그 결과를 agent에게 전달합니다.

정답:
아니요. metric evidence는 workflow가 명시적으로 만들어야 합니다.

왜 이 문제가 필요한가:
OpenAI SDK 실행과 운영 지표 수집의 책임을 구분해야 하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 19는 exact-match accuracy가 간단하지만 의미가 같은 문장도 틀렸다고 볼 수 있다는 한계를 설명합니다. 이 파일의 `evaluateResponseAccuracy()`는 정규화된 문자열이 완전히 같을 때만 1점을 줍니다. `MetricSample`은 case별 accuracy, latency, input token estimate, output token estimate를 저장하고, `MonitoringSummary`는 전체 실패 수와 합계를 계산합니다.

이 단계의 핵심 요약 3줄

- exact match는 빠르지만 semantic equivalence를 보장하지 못합니다.
- `MetricSample`은 개별 case의 관찰 증거입니다.
- `MonitoringSummary`는 운영자가 볼 수 있는 전체 지표입니다.

### 이해 확인 문제
문제:
`"The capital of France is Paris."`와 `"Paris is the capital of France."`는 이 코드에서 왜 0점인가요?

풀이:
두 문장은 의미는 비슷하지만 normalized string이 동일하지 않습니다.

정답:
이 코드는 semantic similarity가 아니라 strict exact match를 사용하기 때문입니다.

왜 이 문제가 필요한가:
자동 지표의 장점과 한계를 알아야 LLM-as-a-Judge 같은 보완 평가를 이해할 수 있습니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiResponseMetricsMonitor()`는 기본 evaluation case 또는 옵션으로 받은 case 배열을 순회합니다. 각 case마다 시작 시간과 종료 시간을 읽고, 응답 정확도와 token estimate를 계산합니다. 그 sample들을 `buildMonitoringReport()`로 묶은 뒤 `EvaluationReportAgent`에게 JSON report를 전달합니다. 최종 결과는 `ResponseMetricsMonitorResult`이며 `report`, `finalMessage`, `modelName`을 포함합니다.

한 문장 요약:
metric은 TypeScript가 계산하고, agent는 그 metric report를 해석해 설명합니다.

### 이해 확인 문제
문제:
`finalMessage`가 비어 있으면 왜 오류로 처리하나요?

풀이:
monitoring report 자체는 만들어졌더라도 사용자가 읽을 설명이 없으면 agent 보고서 생성 단계가 실패한 것입니다.

정답:
`EvaluationReportAgent returned empty output.` 오류가 납니다.

왜 이 문제가 필요한가:
SDK final output도 workflow가 검증해야 하는 출력 계약임을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 파일은 Chapter 19의 "continuous measurement"를 한 파일에서 읽을 수 있게 만듭니다. OpenAI Agents SDK는 보고서 agent를 실행하는 데 쓰이고, evaluation evidence는 TypeScript 타입으로 고정됩니다. 그래서 테스트는 실제 모델 호출 없이 failed exact match, latency 합계, token 합계가 맞는지 검증할 수 있습니다. 실제 운영에서는 같은 `MonitoringReport`를 로그, 대시보드, A/B 테스트 비교 입력으로 확장할 수 있습니다.

### 이해 확인 문제
문제:
fake runner를 넣어도 이 예제에서 metric 계산을 검증할 수 있는 이유는 무엇인가요?

풀이:
metric 계산은 runner가 아니라 `runOpenAiResponseMetricsMonitor()` 내부의 deterministic TypeScript 코드가 수행합니다.

정답:
모델 설명 생성과 metric evidence 계산이 분리되어 있기 때문입니다.

왜 이 문제가 필요한가:
OpenAI SDK workflow에서 네트워크 호출 없이 검증 가능한 경계를 찾는 연습이 됩니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: `Agent`는 보고서를 설명하고 metric state는 workflow가 만든다.
- 2단계에서 알아야 할 핵심: exact match는 빠르지만 의미 동등성을 놓칠 수 있다.
- 원문이 말하는 핵심: latency와 token usage는 agent 운영 평가의 핵심 지표다.
- 문제를 통해 확인해야 할 핵심: 구조화된 `MonitoringReport`가 있어야 테스트와 보고가 가능하다.
