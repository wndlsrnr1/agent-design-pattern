# OpenAI Separate Reviewer Agent 코드 설명

확인한 범위: `11-goal-setting-and-monitoring/openai-separate-reviewer-agent.ts`의 `runOpenAiSeparateReviewerAgent`, `ReviewerFeedback`, `SeparateReviewerState`입니다. 이 코드는 Chapter 11의 작성자와 검토자 분리를 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK에서 여러 `Agent`를 만들 수 있지만, agent 사이의 데이터 전달은 자동이 아닙니다. producer output을 reviewer input으로 넣고, reviewer feedback을 revision input으로 넣는 일은 workflow가 담당합니다. 이 분리가 있어야 "역할이 다르다"는 말이 실제 실행 경로가 됩니다.

이 단계의 핵심 요약 3줄

- producer와 reviewer는 별도 `Agent`이다.
- 두 agent의 연결은 `Runner.run()` 호출 순서와 입력 문자열로 이루어진다.
- feedback은 local state에 저장되어 revision prompt로 다시 들어간다.

### 이해 확인 문제
문제:
두 agent를 만들기만 하면 reviewer feedback이 producer에게 자동 전달되는가?

풀이:
아니다. `runOpenAiSeparateReviewerAgent()`가 feedback을 다음 producer prompt에 넣어야 한다.

정답:
자동 전달되지 않는다.

왜 이 문제가 필요한가:
OpenAI SDK 객체 생성과 실제 workflow wiring을 구분하기 위해서이다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 11 원문은 같은 LLM이 작성과 판단을 모두 맡으면 잘못된 방향을 놓칠 수 있다고 설명합니다. 이 파일은 `ProducerAgent`와 `ReviewerAgent`를 분리해 이 위험을 학습용으로 다룹니다. reviewer는 `approved`, `feedback`, `failedCriteria`, `riskNotes`를 JSON으로 반환하고, workflow는 승인되지 않은 경우 제한된 횟수만 수정합니다.

이 단계의 핵심 요약 3줄

- 역할 분리는 self-review 위험을 줄이기 위한 구조이다.
- reviewer output은 JSON feedback으로 workflow에 들어간다.
- 수정 횟수는 `maxRevisions`로 제한된다.

### 이해 확인 문제
문제:
reviewer를 분리하면 왜 `failedCriteria`가 중요해지는가?

풀이:
producer가 무엇을 고쳐야 하는지 구체적인 기준을 revision prompt에 넣을 수 있기 때문이다.

정답:
수정 방향을 success criteria 기준으로 전달하기 위해서이다.

왜 이 문제가 필요한가:
feedback이 막연한 평가가 아니라 목표 기준에 묶여 있어야 함을 확인하기 위해서이다.

## 3단계. 원문에 대한 쉬운 설명

`runOpenAiSeparateReviewerAgent()`는 producer artifact를 만들고 reviewer에게 검토를 맡깁니다. 승인되면 멈추고, 승인되지 않으면 feedback을 포함한 prompt로 다시 producer를 실행합니다. `state.artifacts`와 `state.reviews`에는 모든 revision과 review가 저장됩니다. 이 예제는 문자열 artifact만 다루며 파일을 쓰지 않습니다.

한 문장 요약:
이 파일은 작성과 검토를 분리해 feedback 기반 revision 과정을 state로 남긴다.

### 이해 확인 문제
문제:
producer output이 비어 있으면 왜 즉시 오류를 내는가?

풀이:
reviewer가 평가할 산출물이 없으므로 goal monitoring의 근거가 사라진다.

정답:
검토 가능한 artifact가 없기 때문이다.

왜 이 문제가 필요한가:
monitoring workflow에서는 비어 있는 결과를 정상 진행으로 취급하면 안 된다는 점을 확인하기 위해서이다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

Chapter 11의 목표 달성 판단은 작성자 혼자 하는 자기 확신보다 분리된 검토 구조가 더 설명 가능합니다. OpenAI Agents SDK 코드에서는 이 구조를 producer agent 실행, reviewer agent 실행, feedback 저장, revision 실행으로 표현합니다. 이렇게 나누면 fake runner로 승인과 거절 경로를 안정적으로 테스트할 수 있습니다.

### 이해 확인 문제
문제:
`state.reviews`가 없다면 revision 결과를 설명할 때 무엇이 부족해지는가?

풀이:
왜 수정했는지, 어떤 기준이 실패했는지, 위험 메모가 무엇이었는지 알 수 없다.

정답:
수정 이유와 검토 근거가 부족해진다.

왜 이 문제가 필요한가:
goal monitoring은 결과뿐 아니라 판단 근거를 남겨야 하는 패턴이기 때문이다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: agent 사이의 feedback 전달은 workflow가 직접 한다.
- 2단계에서 알아야 할 핵심: reviewer 분리는 self-review 한계를 줄이는 구조다.
- 원문이 말하는 핵심: 목표 달성 여부는 명확한 기준으로 검토되어야 한다.
- 문제를 통해 확인해야 할 핵심: artifact와 review history가 함께 있어야 revision을 설명할 수 있다.
