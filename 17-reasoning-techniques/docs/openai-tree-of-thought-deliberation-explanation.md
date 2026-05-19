# OpenAI Tree Of Thought Deliberation 코드 설명

확인한 범위: `17-reasoning-techniques/openai-tree-of-thought-deliberation.ts`의 `runOpenAiTreeOfThoughtDeliberation`, `ThoughtCandidate`, `parseCritiqueScore`입니다. 이 코드는 Tree-of-Thought를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `Runner.run()`은 한 번의 agent 실행을 만듭니다. ToT는 여러 실행을 후보 경로로 쌓고 평가해야 하므로, SDK 호출 결과를 TypeScript 배열에 보관해야 합니다. 이 배열이 학습용 tree state 역할을 합니다.

이 단계의 핵심 요약 3줄

- runner 실행 하나는 reasoning path 하나로 볼 수 있습니다.
- 여러 path의 비교 정보는 local state에 남겨야 합니다.
- SDK가 자동으로 best path를 고르지 않습니다.

### 이해 확인 문제
문제:
`ThoughtCandidate`에 `proposal`, `critique`, `score`가 모두 필요한 이유는 무엇인가요?

풀이:
제안 내용, 평가 근거, 선택 기준을 분리해야 best path를 설명할 수 있습니다.

정답:
대안 탐색과 선택 근거를 함께 보존하기 위해서입니다.

왜 이 문제가 필요한가:
ToT는 단일 답변이 아니라 후보 비교 패턴입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

이 파일은 `ThoughtPathAgent`와 `ThoughtCritiqueAgent`를 분리합니다. path agent는 전략별 proposal을 만들고, critique agent는 `score: 0.00` 형식의 평가를 돌려줍니다. `parseCritiqueScore()`는 그 점수를 숫자로 바꿔 정렬 가능한 상태로 만듭니다.

이 단계의 핵심 요약 3줄

- 후보 생성과 후보 평가는 다른 agent 역할입니다.
- score는 selection을 위한 local contract입니다.
- score가 없으면 기본값 `0.5`를 사용합니다.

### 이해 확인 문제
문제:
`parseCritiqueScore()`가 필요한 이유는 무엇인가요?

풀이:
모델 출력은 문자열이므로 best path 선택에 쓰려면 숫자 점수로 바꿔야 합니다.

정답:
critique 문자열을 정렬 가능한 점수로 바꾸기 위해서입니다.

왜 이 문제가 필요한가:
모델 출력과 TypeScript decision logic의 경계를 이해하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiTreeOfThoughtDeliberation()`은 기본 세 전략인 direct decomposition, tool-assisted verification, iterative refinement를 순서대로 실행합니다. 각 proposal은 critique를 받고, 가장 높은 score가 `bestPath`가 됩니다. 나머지는 `rejectedPaths`로 남습니다.

한 문장 요약:
이 파일은 여러 reasoning path를 만들고 평가한 뒤 가장 높은 점수의 path를 선택합니다.

### 이해 확인 문제
문제:
`rejectedPaths`를 결과에 포함하면 어떤 점이 좋아지나요?

풀이:
선택되지 않은 후보와 best path를 비교할 수 있어 deliberation 과정을 추적할 수 있습니다.

정답:
대안 평가의 흔적을 볼 수 있습니다.

왜 이 문제가 필요한가:
ToT의 학습 포인트는 선택된 답만이 아니라 비교 과정입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 예제는 ToT를 한 agent의 긴 답변으로 숨기지 않고, 여러 `Runner.run()` 호출을 후보 생성과 평가 단계로 나눕니다. TypeScript는 후보 배열과 정렬 기준을 관리하고, OpenAI agent는 각 후보의 텍스트 생성과 critique를 담당합니다.

### 이해 확인 문제
문제:
이 파일에서 TypeScript가 맡는 핵심 책임은 무엇인가요?

풀이:
후보 state를 보존하고 score를 비교해 best path와 rejected paths를 구성합니다.

정답:
deliberation state와 선택 로직 관리입니다.

왜 이 문제가 필요한가:
SDK agent 실행과 workflow orchestration의 책임을 구분하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: 여러 runner 실행이 ToT 후보 경로가 됩니다.
- 2단계에서 알아야 할 핵심: critique score를 local decision logic에 연결합니다.
- 원문이 말하는 핵심: 여러 사고 경로를 탐색하고 비교하면 복잡한 문제에 더 견고해집니다.
- 문제를 통해 확인해야 할 핵심: best path만이 아니라 rejected paths도 학습 증거입니다.
