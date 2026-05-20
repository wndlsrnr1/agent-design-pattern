# OpenAI Evolutionary Optimizer 코드 설명

확인한 범위: `09-learning-and-adaptation/openai-evolutionary-optimizer.ts`의 `EvaluatedProgram`, `CandidateEvaluator`, `runOpenAiEvolutionaryOptimizer`입니다. 이 코드는 Chapter 9의 AlphaEvolve/OpenEvolve식 진화적 최적화(evolutionary optimization)를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 agent는 새 후보 소스(candidate source)를 제안할 수 있습니다. 하지만 그 후보가 좋은지 평가하고, 아카이브(archive)에 저장하고, 최적의 프로그램(best program)을 선택하는 책임은 SDK가 자동으로 처리하지 않습니다. 이 파일은 `Runner.run()`을 후보 생성에만 사용하고, 평가와 선택은 명시적 TypeScript 계약으로 분리합니다.

이 단계의 핵심 요약 3줄

- `Runner.run()`은 후보 제안(candidate proposal)을 만드는 단계입니다.
- 평가자(evaluator)는 후보 지표(candidate metrics)를 만드는 별도 단계입니다.
- 아카이브(archive)와 선택(selection)이 있어야 진화 루프(evolutionary loop)가 완성됩니다.

### 이해 확인 문제
문제:
`EvolutionProposalAgent`가 소스 문자열을 반환하면 그 즉시 최적의 프로그램(best program)이 되나요?

풀이:
반환된 소스는 평가자(evaluator) 점수를 받고 아카이브의 기존 후보와 비교되어야 합니다.

정답:
즉시 최적의 프로그램이 되지 않습니다.

왜 이 문제가 필요한가:
제안(proposal)과 선택(selection)을 구분해야 진화적 최적화(evolutionary optimization)를 이해할 수 있기 때문입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

AlphaEvolve/OpenEvolve식 구조는 LLM이 후보를 만들고, 자동 평가가 선택 압력으로 작동하며, 좋은 후보가 다음 세대의 부모(parent)가 되는 루프입니다. 이 파일은 실제 코드 실행이나 분산 평가를 하지 않고, `InMemoryEvolutionArchive` 안의 `EvaluatedProgram`만 갱신합니다. 테스트에서는 가짜 러너(fake runner)와 가짜 평가자(fake evaluator)로 부모 선택, 후보 저장, 최적 선택(best selection)을 확인합니다.

이 단계의 핵심 요약 3줄

- `EvaluatedProgram`은 소스와 지표(metrics)를 함께 저장합니다.
- 현재 최적의 프로그램(best program)은 다음 제안의 부모(parent)가 됩니다.
- 실제 파일이 아니라 아카이브 안의 후보 소스(candidate source)가 진화합니다.

### 이해 확인 문제
문제:
이 예제에서 진화하는 대상은 운영 파일인가요, 아카이브의 소스 문자열인가요?

풀이:
학습 안전성을 위해 파일을 바꾸지 않고 후보 소스 문자열만 아카이브에 저장합니다.

정답:
아카이브의 소스 문자열입니다.

왜 이 문제가 필요한가:
진화형 코딩 에이전트(evolutionary coding agent)의 실제 실행 위험과 학습용 시뮬레이션을 구분하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiEvolutionaryOptimizer()`는 아카이브에서 `selectBestProgram()`으로 부모를 고릅니다. 그런 다음 `EvolutionProposalAgent`를 실행해 새 소스를 받습니다. 소스가 비어 있으면 `EvolutionProposalAgent returned an empty candidate.` 오류를 냅니다. 유효한 소스는 `CandidateEvaluator.evaluate()`로 지표를 받고 `archive.addEvaluatedProgram()`으로 저장됩니다. 반복이 끝나면 점수(score)가 가장 높은 `bestProgram`을 반환합니다.

한 문장 요약:
이 파일은 후보 생성, 평가, 아카이브 저장, 최적 선택을 반복해 더 나은 후보 소스를 찾는 진화적 적응(evolutionary adaptation) 예제입니다.

### 이해 확인 문제
문제:
비어 있는 후보 제안(empty candidate proposal)에서 평가자를 실행하지 않는 이유는 무엇인가요?

풀이:
평가할 실제 후보가 없으므로 아카이브에 의미 없는 기록을 남기면 안 됩니다.

정답:
유효하지 않은 후보는 진화 단계(evolution step)로 인정하지 않기 때문입니다.

왜 이 문제가 필요한가:
평가와 저장은 유효한 제안(proposal) 뒤에만 이어져야 함을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 9의 진화적 최적화(evolutionary optimization)는 LLM 생성과 자동 평가가 반복되며 더 좋은 후보를 찾는 구조입니다. OpenAI Agents SDK는 이 중 후보 생성 실행(run)을 담당하고, TypeScript 코드는 평가자, 아카이브, 그리고 선택을 담당합니다. 이렇게 분리하면 학습자는 "LLM이 코드를 만든다"보다 "후보를 만들고 평가하고 선택하는 피드백 루프(feedback loop)"를 중심으로 패턴을 이해할 수 있습니다.

### 이해 확인 문제
문제:
러너, 평가자, 아카이브를 분리한 설계가 주는 가장 큰 학습 효과는 무엇인가요?

풀이:
각 단계의 책임이 드러나므로 네트워크 통신 없이도 진화 루프의 상태 전이를 검증할 수 있습니다.

정답:
후보 생성, 평가, 저장, 선택의 책임을 분리해 이해할 수 있습니다.

왜 이 문제가 필요한가:
OpenAI SDK 호출과 적응 정책(adaptation policy)을 혼동하지 않기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: SDK run은 후보 생성이고, 평가는 별도 계약입니다.
- 2단계에서 알아야 할 핵심: 아카이브 안의 `EvaluatedProgram`이 세대별 상태입니다.
- 원문이 말하는 핵심: LLM 제안(proposal)과 자동 평가를 반복하면 더 좋은 후보를 찾을 수 있습니다.
- 문제를 통해 확인해야 할 핵심: 제안, 평가, 아카이브, 선택을 분리해서 추적해야 합니다.
