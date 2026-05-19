# OpenAI Evolutionary Optimizer 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-evolutionary-optimizer.ts`의 `EvaluatedProgram`, `CandidateEvaluator`, `runOpenAiEvolutionaryOptimizer`입니다. 이 코드는 Chapter 9의 AlphaEvolve/OpenEvolve식 evolutionary optimization을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 agent는 새 candidate source를 제안할 수 있습니다. 하지만 그 후보가 좋은지 평가하고, archive에 저장하고, best program을 선택하는 책임은 SDK가 자동으로 처리하지 않습니다. 이 파일은 `Runner.run()`을 후보 생성에만 사용하고, 평가와 선택은 명시적 TypeScript 계약으로 분리합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 candidate proposal을 만드는 단계입니다.
- evaluator는 candidate metrics를 만드는 별도 단계입니다.
- archive와 selection이 있어야 evolutionary loop가 됩니다.

### 이해 확인 문제
문제:
`EvolutionProposalAgent`가 source 문자열을 반환하면 그 즉시 best program이 되나요?

풀이:
반환된 source는 evaluator 점수를 받고 archive의 기존 후보와 비교되어야 합니다.

정답:
즉시 best가 되지 않습니다.

왜 이 문제가 필요한가:
proposal과 selection을 구분해야 evolutionary optimization을 이해할 수 있기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

AlphaEvolve/OpenEvolve식 구조는 LLM이 후보를 만들고, 자동 평가가 선택 압력으로 작동하며, 좋은 후보가 다음 세대의 parent가 되는 loop입니다. 이 파일은 실제 코드 실행이나 분산 평가를 하지 않고, `InMemoryEvolutionArchive` 안의 `EvaluatedProgram`만 갱신합니다. 테스트에서는 fake runner와 fake evaluator로 parent 선택, candidate 저장, best selection을 확인합니다.

이 단계의 핵심 요약 3줄

- `EvaluatedProgram`은 source와 metrics를 함께 저장합니다.
- 현재 best program은 다음 proposal의 parent가 됩니다.
- 실제 파일이 아니라 archive 안의 candidate source가 진화합니다.

### 이해 확인 문제
문제:
이 예제에서 진화하는 대상은 운영 파일인가요, archive의 source 문자열인가요?

풀이:
학습 안전성을 위해 파일을 바꾸지 않고 candidate source 문자열만 archive에 저장합니다.

정답:
archive의 source 문자열입니다.

왜 이 문제가 필요한가:
evolutionary coding agent의 실제 실행 위험과 학습용 simulation을 구분하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiEvolutionaryOptimizer()`는 archive에서 `selectBestProgram()`으로 parent를 고릅니다. 그런 다음 `EvolutionProposalAgent`를 실행해 새 source를 받습니다. source가 비어 있으면 `EvolutionProposalAgent returned an empty candidate.` 오류를 냅니다. 유효한 source는 `CandidateEvaluator.evaluate()`로 metrics를 받고 `archive.addEvaluatedProgram()`으로 저장됩니다. 반복이 끝나면 score가 가장 높은 `bestProgram`을 반환합니다.

한 문장 요약:
이 파일은 후보 생성, 평가, archive 저장, best selection을 반복해 더 나은 candidate source를 찾는 evolutionary adaptation 예제입니다.

### 이해 확인 문제
문제:
empty candidate proposal에서 evaluator를 실행하지 않는 이유는 무엇인가요?

풀이:
평가할 실제 후보가 없으므로 archive에 의미 없는 기록을 남기면 안 됩니다.

정답:
유효하지 않은 후보는 evolution step으로 인정하지 않기 때문입니다.

왜 이 문제가 필요한가:
평가와 저장은 유효한 proposal 뒤에만 이어져야 함을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 9의 evolutionary optimization은 LLM 생성과 자동 평가가 반복되며 더 좋은 후보를 찾는 구조입니다. OpenAI Agents SDK는 이 중 후보 생성 run을 담당하고, TypeScript code는 evaluator와 archive와 selection을 담당합니다. 이렇게 분리하면 학습자는 "LLM이 코드를 만든다"보다 "후보를 만들고 평가하고 선택하는 feedback loop"를 중심으로 패턴을 이해할 수 있습니다.

### 이해 확인 문제
문제:
runner, evaluator, archive를 분리한 설계가 주는 가장 큰 학습 효과는 무엇인가요?

풀이:
각 단계의 책임이 드러나므로 네트워크 없이도 evolutionary loop의 상태 전이를 검증할 수 있습니다.

정답:
후보 생성, 평가, 저장, 선택의 책임을 분리해 이해할 수 있습니다.

왜 이 문제가 필요한가:
OpenAI SDK 호출과 adaptation 정책을 혼동하지 않기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: SDK run은 후보 생성이고, 평가는 별도 계약입니다.
- 2단계에서 알아야 할 핵심: archive 안의 `EvaluatedProgram`이 세대별 상태입니다.
- 원문이 말하는 핵심: LLM proposal과 자동 평가를 반복하면 더 좋은 후보를 찾을 수 있습니다.
- 문제를 통해 확인해야 할 핵심: proposal, evaluation, archive, selection을 분리해서 추적해야 합니다.
