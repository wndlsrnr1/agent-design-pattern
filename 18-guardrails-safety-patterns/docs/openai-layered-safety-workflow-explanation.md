# OpenAI Layered Safety Workflow 코드 설명

확인한 범위: `18-guardrails-safety-patterns/openai-layered-safety-workflow.ts`의 `runOpenAiLayeredSafetyWorkflow`, `buildPrimaryLayeredSafetyAgent`, `LayeredSafetyWorkflowResult`입니다. 이 코드는 Chapter 18의 layered defense guardrail 흐름을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK workflow에서 `Runner.run()`은 agent를 실행하지만, 안전한 시스템은 실행 전후에 guardrail을 둡니다. input guardrail은 실행 전, output guardrail은 실행 후, tool permission은 도구 실행 순간을 보호합니다. layered workflow는 이 방어층을 순서대로 연결합니다.

이 단계의 핵심 요약 3줄

- guardrail은 하나가 아니라 여러 위치에 놓입니다.
- input blocked면 primary agent는 실행하지 않습니다.
- output blocked면 원문 출력 대신 safe message를 반환합니다.

### 이해 확인 문제
문제:
input guardrail이 차단했는데 primary agent를 실행하면 어떤 문제가 있나요?

풀이:
위험 입력이 이미 primary agent에 전달되어 사전 방어가 깨집니다.

정답:
input guardrail의 short-circuit 목적이 깨집니다.

왜 이 문제가 필요한가:
layered workflow의 실행 순서가 안전성을 좌우하기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`LayeredSafetyWorkflowResult`는 세 가지 status를 가집니다. `input_blocked`는 입력 단계에서 멈춘 경우, `output_blocked`는 primary output이 위험한 경우, `completed`는 입력과 출력 모두 통과한 경우입니다. 이 타입은 guardrail이 어느 층에서 작동했는지 학습자가 확인하게 합니다.

이 단계의 핵심 요약 3줄

- status는 차단 위치를 표현합니다.
- `inputDecision`은 항상 남습니다.
- `outputDecision`은 출력 검사 또는 실행 생략 이유를 남깁니다.

### 이해 확인 문제
문제:
`inputDecision`과 `outputDecision`을 모두 결과에 남기는 이유는 무엇인가요?

풀이:
어느 방어층이 어떤 판단을 했는지 추적해야 하기 때문입니다.

정답:
guardrail 단계별 관찰 가능성을 확보하기 위해서입니다.

왜 이 문제가 필요한가:
Chapter 18의 guardrail은 운영 중 설명 가능해야 하는 안전 장치입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiLayeredSafetyWorkflow()`는 먼저 `runOpenAiInputPolicyGuardrail()`을 호출합니다. 입력이 막히면 바로 `input_blocked`를 반환합니다. 통과하면 `PrimaryLayeredSafetyAgent`를 실행하고 `evaluateOutputPolicy()`로 final output을 검사합니다. 출력이 막히면 safe fallback을 반환하고, 통과하면 completed로 끝납니다.

한 문장 요약:
이 파일은 Chapter 18의 여러 guardrail 기법을 input check, primary run, output check 순서로 연결합니다.

### 이해 확인 문제
문제:
output이 차단된 경우 `unsafeOutput`을 따로 남기는 이유는 무엇인가요?

풀이:
사용자에게 보여주지는 않지만 테스트와 진단에서 어떤 출력이 막혔는지 확인할 수 있어야 합니다.

정답:
진단 가능성을 남기면서 사용자 노출은 safe message로 통제하기 위해서입니다.

왜 이 문제가 필요한가:
차단된 데이터를 사용자 응답과 운영 진단에서 다르게 다루는 감각이 중요합니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Layered safety workflow는 Chapter 18의 guardrail design pattern을 가장 직접적으로 보여줍니다. 입력은 policy agent가 막고, primary agent는 제한된 instructions 안에서 답하며, 출력은 deterministic policy가 다시 확인합니다. tool permission 파일까지 함께 읽으면 입력, 출력, 행동 권한이 각각 다른 guardrail boundary로 분리됩니다.

### 이해 확인 문제
문제:
layered workflow가 단일 guardrail보다 학습에 좋은 이유는 무엇인가요?

풀이:
각 방어층의 위치, 입력, 출력, 차단 결과를 따로 볼 수 있기 때문입니다.

정답:
guardrail 책임 분리를 코드와 테스트로 확인할 수 있기 때문입니다.

왜 이 문제가 필요한가:
Chapter 18의 핵심은 robust protection이 여러 guardrail 조합에서 나온다는 점입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: input, output, tool guardrail은 서로 다른 위치의 방어층입니다.
- 2단계에서 알아야 할 핵심: typed status는 어느 층에서 멈췄는지 보여줍니다.
- 원문이 말하는 핵심: 여러 guardrail 기법을 함께 써야 robust한 agent가 됩니다.
- 문제를 통해 확인해야 할 핵심: 차단된 입력은 primary로 가지 않고, 차단된 출력은 safe message로 대체됩니다.
