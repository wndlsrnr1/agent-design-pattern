# OpenAI A2A Secure Delegation 코드 설명

확인한 범위: `15-inter-agent-communication-a2a/openai-a2a-secure-delegation.ts`의 `createSecureDelegationClient`, `buildSecureDelegationPrompt`, `runOpenAiA2aSecureDelegation`입니다. 이 코드는 `A2A secure delegation`을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI SDK에서 `Runner.run()`에 전달되는 prompt는 모델이 볼 수 있는 입력입니다. API key나 OAuth token 같은 credential 원문은 prompt, result, log에 남기지 않아야 합니다. A2A Agent Card도 인증 방식을 선언할 뿐 credential 원문을 담지 않습니다.

이 단계의 핵심 요약 3줄

- 모델 입력에는 credential 원문을 넣지 않습니다.
- Agent Card에는 auth scheme만 선언합니다.
- secure delegation은 task 성공과 정보 비노출을 함께 봅니다.

### 이해 확인 문제
문제:
보안 요약을 정확히 만들기 위해 API key 원문을 summary prompt에 넣어야 하는가?

풀이:
아닙니다. credential 원문은 모델 입력에 넣지 않고 redacted 여부와 auth scheme만 전달합니다.

정답:
넣으면 안 됩니다.

왜 이 문제가 필요한가:
OpenAI SDK 입력 경계와 A2A credential 경계를 구분하기 위해서입니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

`SecureDelegationClient`는 원격 agent에 task를 위임하는 seam입니다. 요청에는 credential이 필요하지만, 응답 타입인 `SecureDelegationResponse`에는 `credentialRedacted: true`와 audit log만 남습니다. audit log는 `agent_card_checked`, `delegation_started`, `delegation_completed` 순서로 기록됩니다.

이 단계의 핵심 요약 3줄

- 위임 요청과 위임 결과의 정보 경계가 다릅니다.
- 결과에는 raw credential이 남지 않습니다.
- audit log는 원격 호출 책임 추적을 돕습니다.

### 이해 확인 문제
문제:
remote agent가 opaque system이면 audit log를 생략해도 되는가?

풀이:
오히려 내부가 보이지 않으므로 외부 호출 경계와 결과를 명시적으로 남겨야 합니다.

정답:
생략하면 안 됩니다.

왜 이 문제가 필요한가:
A2A 상호운용에는 책임 추적이 함께 필요하기 때문입니다.

## 3단계. 원문에 대한 쉬운 설명

`createSecureDelegationClient()`는 credential을 검사하지만 audit log나 response에 credential 원문을 저장하지 않습니다. `buildSecureDelegationPrompt()`는 auth scheme, redaction flag, audit log, public remote result만 prompt로 만듭니다. `runOpenAiA2aSecureDelegation()`은 prompt에 credential 원문이 섞이면 오류를 내고, 안전한 prompt만 `A2aSecureDelegationAgent`에게 전달합니다.

한 문장 요약:
이 파일은 A2A 위임을 수행하면서 credential 원문을 모델 입력과 결과에서 제거하는 경계를 보여줍니다.

### 이해 확인 문제
문제:
테스트가 `JSON.stringify(result).includes("secret-token")`을 확인하는 이유는 무엇인가?

풀이:
결과 객체에 credential 원문이 남지 않는다는 보안 계약을 고정하기 위해서입니다.

정답:
민감정보 비노출을 검증하기 위해서입니다.

왜 이 문제가 필요한가:
보안 예제는 기능 경로뿐 아니라 누출 방지 경로도 테스트해야 합니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

A2A secure delegation은 원격 agent 협업을 가능하게 하면서도 credential과 audit boundary를 분명히 해야 합니다. 이 예제에서 TypeScript workflow는 credential을 transport seam 안에 가두고, OpenAI agent는 이미 redacted된 audit context만 봅니다. 따라서 학습자는 "원격 agent에 안전하게 task를 보낸다"는 말이 auth scheme 확인, credential 비노출, audit trail까지 포함한다는 점을 코드로 확인합니다.

### 이해 확인 문제
문제:
`A2aSecureDelegationAgent`가 redacted audit context만 받는 이유는 무엇인가?

풀이:
모델은 보안 판단을 설명할 수 있지만 credential 자체를 볼 필요는 없습니다.

정답:
민감정보 없이도 위임 경계와 audit 결과를 설명할 수 있기 때문입니다.

왜 이 문제가 필요한가:
agent workflow에서 모델이 알아야 하는 정보와 애플리케이션이 보호해야 하는 정보를 분리하기 위해서입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: credential 원문은 model prompt에 들어가지 않습니다.
- 2단계에서 알아야 할 핵심: secure delegation 결과는 redaction flag와 audit log를 남깁니다.
- 원문이 말하는 핵심: A2A communication은 보안과 accountability를 포함해야 합니다.
- 문제를 통해 확인해야 할 핵심: 기능 성공과 민감정보 비노출을 함께 테스트해야 합니다.
