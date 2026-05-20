# OpenAI Human Review Escalation

이 예제는 고객 지원을 위한 human-in-the-loop workflow를 모델링합니다. 결정론적인(deterministic) 정책이 먼저 이슈에 대한 리뷰가 필요한지를 결정합니다. 리뷰가 필요한 문제만 agent prompt를 생성합니다.

## Flow

1. `SupportIssue`가 외부 입력을 캡처합니다.
2. `evaluateHumanReviewPolicy()`가 안전 관련 용어, 신뢰도, 그리고 고객 티어를 검토 이유로 변환합니다.
3. 일상적인 이슈는 모델 호출 없이 `resolved_without_review`를 반환합니다.
4. 위험성이 있는 이슈는 `HumanReviewRequest`를 생성합니다.
5. `HumanReviewEscalationAgent`가 사람 리뷰어를 위한 제한된 권장 사항을 작성합니다.

중요한 경계는 모델이 리뷰가 필요한지 여부를 결정하지 않는다는 점입니다. 모델은 결정론적인 정책이 이미 escalation을 생성한 후에 리뷰어를 위한 권장 사항을 준비하는 것만 돕습니다.
