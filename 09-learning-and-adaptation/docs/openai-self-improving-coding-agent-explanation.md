# OpenAI Self-Improving Coding Agent 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-self-improving-coding-agent.ts`의 `AgentVersion`, `selectBestAgentVersion`, `runOpenAiSelfImprovingCodingAgent`입니다. 이 코드는 Chapter 9의 SICA 사례를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Runner.run()`은 agent가 개선안을 작성하게 할 수 있습니다. 하지만 SDK가 파일을 직접 고치거나 benchmark archive를 관리하지는 않습니다. 이 파일은 proposal 생성은 agent run에 맡기고, archive 저장, evaluator, overseer는 TypeScript 계약으로 분리합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 개선안 문자열을 만들 수 있습니다.
- 파일 변경, 평가, archive 저장은 SDK가 자동으로 하지 않습니다.
- 안전한 self-improvement 예제는 proposal을 메모리 archive에만 반영합니다.

### 이해 확인 문제
문제:
`runOpenAiSelfImprovingCodingAgent()`는 실제 프로젝트 파일을 수정하나요?

풀이:
이 함수는 candidate instructions를 만들고 archive에 추가할 뿐, 파일 시스템을 수정하지 않습니다.

정답:
수정하지 않습니다.

왜 이 문제가 필요한가:
SICA의 자기수정 개념과 학습용 안전 simulation의 경계를 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

SICA식 loop는 과거 버전 archive를 읽고, 가장 좋은 버전을 시작점으로 선택하고, 개선안을 만들고, overseer 검토와 benchmark 평가 후 archive에 새 버전을 남깁니다. 이 파일에서 `selectBestAgentVersion()`은 score, success rate, latency, cost를 함께 보는 deterministic 정책입니다. `Overseer`는 반복이나 정체를 감지하면 evaluator 실행 전에 중단할 수 있습니다.

이 단계의 핵심 요약 3줄

- archive는 과거 agent versions와 성능 지표를 보관합니다.
- best-version selection은 proposal 생성 전에 실행됩니다.
- overseer는 위험하거나 반복적인 proposal을 archive 반영 전에 차단합니다.

### 이해 확인 문제
문제:
overseer가 `cancel`을 반환하면 evaluator는 실행되어야 하나요?

풀이:
취소 결정은 평가 전에 loop를 멈추라는 뜻입니다. 테스트도 evaluator가 호출되지 않음을 확인합니다.

정답:
실행되지 않아야 합니다.

왜 이 문제가 필요한가:
self-improving system에는 생성뿐 아니라 중단 경로가 필요함을 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`AgentVersion`은 instructions와 benchmark 지표를 한데 묶은 archive entry입니다. `calculateVersionFitness()`와 `selectBestAgentVersion()`은 다음 개선의 출발점을 고릅니다. `runOpenAiSelfImprovingCodingAgent()`는 `SelfImprovementPlannerAgent`로 proposal을 만들고, `Overseer.review()`가 허용하면 `BenchmarkEvaluator.evaluate()`로 점수를 붙입니다. 평가된 candidate는 `archive.addVersion()`으로 저장됩니다.

한 문장 요약:
이 파일은 과거 성능 archive를 근거로 새 agent instructions 후보를 만들고 검토와 평가를 거쳐 저장하는 SICA식 학습 loop입니다.

### 이해 확인 문제
문제:
candidate version이 archive에 저장되기 위해 필요한 단계는 무엇인가요?

풀이:
proposal이 비어 있지 않아야 하고, overseer가 계속 진행을 허용해야 하며, evaluator가 benchmark 결과를 반환해야 합니다.

정답:
proposal 생성, overseer 승인, benchmark 평가입니다.

왜 이 문제가 필요한가:
self-improvement가 단순 생성이 아니라 검증된 상태 변화라는 점을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 9의 SICA 사례는 agent가 과거 버전의 성능을 보고 스스로 개선 방향을 찾는다는 점이 중요합니다. 이 TypeScript 예제는 그 개념을 실제 파일 자기수정으로 구현하지 않고, OpenAI SDK run과 archive update로 분리합니다. agent는 proposal만 만들고, deterministic TypeScript 정책이 best version을 고르며, overseer와 evaluator가 proposal을 걸러 archive에 남깁니다.

### 이해 확인 문제
문제:
`selectBestAgentVersion()`이 별도로 테스트되는 이유는 무엇인가요?

풀이:
best version 선택은 모델 응답이 아니라 archive 지표를 바탕으로 한 deterministic 정책입니다.

정답:
네트워크 없이 핵심 선택 정책을 검증하기 위해서입니다.

왜 이 문제가 필요한가:
OpenAI SDK 실행과 workflow 정책을 분리해서 읽는 능력을 확인하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: SDK run은 proposal을 만들지만 archive와 파일 변경은 workflow 책임입니다.
- 2단계에서 알아야 할 핵심: SICA식 loop는 archive 선택, proposal, overseer, evaluator, 저장으로 나뉩니다.
- 원문이 말하는 핵심: self-improving agent는 과거 성능을 근거로 다음 버전 후보를 만듭니다.
- 문제를 통해 확인해야 할 핵심: 제안은 검토와 평가를 거쳐야 archive에 남는 개선 후보가 됩니다.
