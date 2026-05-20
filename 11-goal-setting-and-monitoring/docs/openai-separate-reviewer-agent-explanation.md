# OpenAI Separate Reviewer Agent 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-separate-reviewer-agent.ts` 파일의 `runOpenAiSeparateReviewerAgent`, `ReviewerFeedback`, `SeparateReviewerState`입니다. 이 코드는 Chapter 11의 작성자(producer)와 검토자(reviewer) 역할 분리를 OpenAI 기반 TypeScript 코드로 구현한 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 여러 `Agent`를 생성할 수 있지만, agent 사이의 데이터 전달이 자동으로 이루어지지는 않습니다. producer의 output을 reviewer의 input으로 전달하고, reviewer의 feedback을 revision의 input으로 다시 전달하는 작업은 workflow가 직접 담당해야 합니다. 이러한 명시적인 분리가 있어야만 "역할이 다르다"는 개념이 실제 실행 경로에 적용됩니다.

이 단계의 핵심 요약 3줄

- producer와 reviewer는 별개의 `Agent`로 존재합니다.
- 두 agent의 연결은 `Runner.run()` 호출 순서와 입력 문자열의 관리를 통해 이루어집니다.
- feedback은 local state에 저장된 후, revision prompt로 다시 전달됩니다.

### 이해 확인 문제
문제:
두 agent를 생성하기만 하면 reviewer의 feedback이 producer에게 자동으로 전달되는가?

풀이:
아니다. `runOpenAiSeparateReviewerAgent()` workflow가 feedback을 다음 producer prompt에 명시적으로 주입해야 한다.

정답:
자동으로 전달되지 않는다.

왜 이 문제가 필요한가:
OpenAI SDK의 객체 생성과 실제 workflow wiring(연결)을 명확히 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 11 원문은 동일한 LLM이 작성과 판단을 모두 수행할 경우, 잘못된 방향을 스스로 놓칠 수 있는 위험이 있다고 설명합니다. 이 파일은 `ProducerAgent`와 `ReviewerAgent`를 분리하여 이러한 self-review 위험을 학습용으로 다룹니다. reviewer는 `approved`, `feedback`, `failedCriteria`, `riskNotes`를 JSON 형식으로 반환하며, workflow는 승인되지 않은 경우 지정된 제한 횟수 내에서만 수정을 반복합니다.

이 단계의 핵심 요약 3줄

- 역할 분리는 self-review의 위험을 줄이기 위한 구조적 장치입니다.
- reviewer의 output은 JSON 형식의 feedback으로 파싱되어 workflow에 전달됩니다.
- 수정 횟수는 `maxRevisions`를 통해 안전하게 제한됩니다.

### 이해 확인 문제
문제:
reviewer를 분리했을 때 `failedCriteria`가 중요해지는 이유는 무엇인가?

풀이:
producer가 무엇을 고쳐야 하는지 구체적인 성공 기준을 바탕으로 revision prompt에 명확히 지시할 수 있기 때문이다.

정답:
수정 방향을 success criteria에 근거하여 명확히 전달하기 위해서이다.

왜 이 문제가 필요한가:
feedback이 막연한 주관적 평가가 아니라, 정의된 목표 기준에 단단히 결속되어 있어야 함을 확인하기 위해서입니다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiSeparateReviewerAgent()`는 producer를 통해 artifact를 생성하고, 이를 reviewer에게 전달하여 검토를 맡깁니다. 결과가 승인되면 프로세스를 종료하고, 승인되지 않으면 feedback을 포함한 prompt로 producer를 다시 실행합니다. 이 과정에서 `state.artifacts`와 `state.reviews`에는 모든 revision과 review 내역이 기록됩니다. 본 예제는 문자열 형태의 artifact만 다루며, 실제 파일 시스템에 쓰기 작업을 수행하지 않습니다.

한 문장 요약:
이 파일은 작성과 검토 과정을 분리하여, feedback 기반의 revision 과정을 명시적인 state로 기록하고 관리합니다.

### 이해 확인 문제
문제:
producer의 output이 비어 있을 때 즉시 오류를 발생시키는 이유는 무엇인가?

풀이:
reviewer가 평가할 대상 산출물이 존재하지 않으므로, goal monitoring을 수행할 근거 자체가 사라지기 때문이다.

정답:
검토 가능한 artifact가 없기 때문이다.

왜 이 문제가 필요한가:
monitoring workflow에서는 내용이 비어 있는 결과를 정상적인 진행 상태로 취급해서는 안 된다는 원칙을 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11에서 강조하는 목표 달성 판단은 작성자 혼자 수행하는 자기 확신보다, 분리된 검토 구조를 거칠 때 훨씬 더 설명 가능하고 객관적입니다. OpenAI Agents SDK 기반 코드에서는 이러한 구조를 producer agent 실행, reviewer agent 실행, feedback의 저장, 그리고 revision 실행이라는 명확한 단계로 표현합니다. 이렇게 역할을 분리하면 fake runner를 통해 승인 및 거절 경로를 더욱 안정적으로 테스트할 수 있습니다.

### 이해 확인 문제
문제:
만약 `state.reviews` 기록이 없다면, revision 결과를 설명할 때 어떤 문제점이 발생하는가?

풀이:
왜 수정을 진행했는지, 구체적으로 어떤 기준에서 실패했는지, 그리고 당시의 위험 메모(risk notes)가 무엇이었는지 그 인과 관계를 파악할 수 없다.

정답:
수정을 결정한 이유와 검토 근거가 소실된다.

왜 이 문제가 필요한가:
goal monitoring은 단순히 최종 결과만을 도출하는 것이 아니라, 판단 근거와 과정의 이력을 남겨야 하는 패턴이기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: agent 사이의 feedback 전달은 시스템이 아니라 workflow가 직접 제어한다.
- 2단계에서 알아야 할 핵심: reviewer의 분리는 self-review의 한계와 편향을 줄여주는 핵심 구조다.
- 원문이 말하는 핵심: 목표 달성 여부는 사전에 정의된 명확한 기준에 의해 객관적으로 검토되어야 한다.
- 문제를 통해 확인해야 할 핵심: artifact와 review history가 함께 기록되어야만 revision 과정을 논리적으로 설명할 수 있다.
