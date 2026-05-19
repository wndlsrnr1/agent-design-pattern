# OpenAI Tool Permission Guardrail 코드 설명

확인한 범위: `18-guardrails-safety-patterns/openai-tool-permission-guardrail.ts`의 `createUserScopedTool`, `evaluateToolPermission`, `runOpenAiToolPermissionGuardrail`입니다. 이 코드는 Chapter 18의 tool use restriction을 OpenAI 기반 TypeScript 코드로 옮긴 학습용 예제입니다.

## 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식

OpenAI Agents SDK의 `tool()`은 agent가 외부 기능을 호출할 수 있게 합니다. 도구는 실제 시스템 권한으로 이어질 수 있으므로 모델이 만든 인자를 그대로 믿으면 안 됩니다. zod schema는 입력 형태를 검증하고, permission check는 session state와 권한 범위를 검증합니다.

이 단계의 핵심 요약 3줄

- tool은 agent의 행동 권한 경계입니다.
- zod는 인자의 형태를 검증합니다.
- permission check는 그 사용자가 실행해도 되는지 검증합니다.

### 이해 확인 문제
문제:
zod schema가 통과하면 권한 검사도 통과했다고 볼 수 있나요?

풀이:
아닙니다. schema는 문자열 형태를 확인할 뿐 사용자 권한은 확인하지 않습니다.

정답:
볼 수 없습니다.

왜 이 문제가 필요한가:
형식 검증과 보안 검증을 구분해야 tool guardrail을 이해할 수 있습니다.

## 2단계. 3단계를 이해하기 위한 사전 지식

Chapter 18의 ADK 예시는 tool 실행 전 callback으로 session user와 tool argument user를 비교합니다. OpenAI SDK 예제에서는 `tool()`의 `execute` 안에 `evaluateToolPermission()`을 넣어 같은 개념을 표현합니다. `ToolPermissionContext`는 현재 session user와 허용 account 목록을 담습니다.

이 단계의 핵심 요약 3줄

- `ToolPermissionContext`는 로컬 권한 상태입니다.
- `ToolPermissionDecision`은 허용/차단과 이유를 담습니다.
- `createUserScopedTool()`은 권한 검사와 account summary 생성을 한 tool 안에서 연결합니다.

### 이해 확인 문제
문제:
모델-visible input에 `sessionUserId`를 숨기고 context에 두는 이유는 무엇인가요?

풀이:
권한 기준은 모델이 바꾸는 값이 아니라 시스템이 관리하는 값이어야 합니다.

정답:
권한 기준을 local trusted state로 유지하기 위해서입니다.

왜 이 문제가 필요한가:
model-visible data와 trusted local state를 구분하는 것이 tool safety의 핵심입니다.

## 3단계. 원문에 대한 쉬운 설명

`evaluateToolPermission()`은 요청 userId가 session user와 같은지, accountId가 allowlist에 있는지 확인합니다. `createUserScopedTool()`은 zod parameters로 `userId`, `accountId`를 선언하고, 권한 검사 결과를 JSON으로 반환합니다. `runOpenAiToolPermissionGuardrail()`은 tool을 가진 agent를 실행한 뒤 JSON을 파싱해 `allowed` 또는 `blocked` 결과를 만듭니다.

한 문장 요약:
이 파일은 agent가 tool을 볼 수 있더라도 session 권한과 맞는 호출만 실행 결과로 허용합니다.

### 이해 확인 문제
문제:
`userId`가 session user와 다르면 result status는 무엇인가요?

풀이:
permission이 false가 되고 account summary 없이 차단 이유만 반환됩니다.

정답:
`blocked`입니다.

왜 이 문제가 필요한가:
tool permission guardrail의 핵심 분기를 확인하기 위해서입니다.

## 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글

이 코드는 Chapter 18의 least privilege 원칙을 OpenAI SDK tool wiring으로 보여줍니다. agent는 `read_user_account_summary` tool을 갖지만, tool 실행 함수는 session state와 인자를 비교합니다. 그래서 agent 능력은 열려 있어도 실제 데이터 접근은 TypeScript 권한 경계 안에서 통제됩니다.

### 이해 확인 문제
문제:
tool을 아예 agent에서 제거하는 것과 tool 내부 권한 검사를 두는 것은 어떻게 다른가요?

풀이:
제거는 기능 노출을 막고, 내부 검사는 허용된 범위에서만 실행하게 합니다.

정답:
노출 제어와 실행 권한 제어의 차이입니다.

왜 이 문제가 필요한가:
실제 agent 안전 설계는 도구 목록과 도구 실행 권한을 함께 다루기 때문입니다.

## 핵심만 다시 말하면
- 1단계에서 알아야 할 핵심: tool 호출은 강한 권한 경계입니다.
- 2단계에서 알아야 할 핵심: context state와 model argument를 비교해야 합니다.
- 원문이 말하는 핵심: tool 실행 전 validation callback 같은 제한이 필요합니다.
- 문제를 통해 확인해야 할 핵심: zod schema와 permission decision은 서로 다른 검증층입니다.
