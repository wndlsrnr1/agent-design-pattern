import { Agent } from "@openai/agents";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type AgentRunResult,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 15장 A2A의 secure delegation을 OpenAI Agents SDK의 local audit summary와
 * 함께 읽는 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK의 `Runner.run()`에 넣는 prompt는 모델이 볼 수 있는 입력입니다. 따라서 API key나
 * OAuth token 원문을 prompt에 넣어서는 안 됩니다. A2A에서도 Agent Card에는 인증 scheme만 선언하고,
 * 실제 credential은 HTTP header 같은 transport 경로로 다룹니다. 이 파일은 credential을 redaction한
 * audit event만 local agent에게 전달합니다.
 *
 * 이해 확인 문제:
 * 문제: 보안 검토용 summary agent에게 실제 API key를 prompt로 넘겨도 되나요?
 * 풀이: 안 됩니다. 모델 입력은 로그나 trace에 남을 수 있으므로 credential 원문은 제외해야 합니다.
 * 정답: 넘기면 안 됩니다.
 * 왜 이 문제가 필요한가: SDK prompt와 protocol credential boundary를 구분해야 하기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * A2A의 remote agent는 opaque system입니다. client는 내부 구현을 알지 못한 채 공개된 card와 auth
 * scheme을 확인하고 task를 위임합니다. secure delegation에서는 agent card 확인, 위임 시작, 완료 같은
 * audit event를 남겨 나중에 누가 어떤 원격 agent에 어떤 목적의 task를 보냈는지 추적합니다.
 *
 * 이해 확인 문제:
 * 문제: remote agent가 opaque라면 audit log가 필요 없나요?
 * 풀이: 오히려 더 필요합니다. 내부 구현이 보이지 않으므로 외부 호출 경계와 결과를 명시적으로 남겨야 합니다.
 * 정답: 필요합니다.
 * 왜 이 문제가 필요한가: A2A interoperability는 책임 추적과 함께 설계되어야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `createSecureDelegationClient()`는 credential 원문을 받지만 결과에는 저장하지 않습니다.
 * `runOpenAiA2aSecureDelegation()`은 auth scheme을 확인하고, redacted audit log를 만든 뒤,
 * `A2aSecureDelegationAgent`에게 안전한 요약만 요청합니다. 테스트는 결과 JSON에 credential 원문이
 * 포함되지 않는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: `credentialRedacted`가 true이면 무엇을 보장하려는 신호인가요?
 * 풀이: 위임에는 credential이 필요했지만 결과와 모델 입력에는 원문이 남지 않았다는 설계 신호입니다.
 * 정답: credential 원문을 결과/모델 입력에서 제거했다는 신호입니다.
 * 왜 이 문제가 필요한가: 보안 예제는 기능 성공뿐 아니라 민감정보 경계까지 보여야 합니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow에서 TypeScript는 credential과 audit boundary를 통제하고, OpenAI agent는 이미
 * redacted된 audit context만 설명합니다. A2A의 secure delegation은 원격 agent에게 task를 보내는
 * 편리함과 함께 인증 방식 선언, credential 비노출, audit trail을 같이 요구합니다. 그래서 이 파일은
 * 위임 client seam과 summary runner seam을 분리합니다.
 *
 * 이해 확인 문제:
 * 문제: secure delegation 결과가 remote agent 내부 chain-of-thought를 포함하지 않는 이유는 무엇인가요?
 * 풀이: A2A remote agent는 opaque이며, client는 공개 결과와 audit 경계만 다룹니다.
 * 정답: 내부 추론이 아니라 공개 delegation 결과와 audit event만 다루기 때문입니다.
 * 왜 이 문제가 필요한가: agent 간 통신에서 관찰 가능한 계약과 내부 구현을 구분하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: 모델 입력에 credential 원문을 넣지 않습니다.
 * - 2단계에서 알아야 할 핵심: secure delegation은 auth scheme 확인과 audit trail을 포함합니다.
 * - 원문이 말하는 핵심: A2A는 agent 간 통신을 표준화하지만 보안 경계를 함께 설계해야 합니다.
 * - 문제를 통해 확인해야 할 핵심: redacted context만 local OpenAI agent에게 전달해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./15-inter-agent-communication-a2a/openai-a2a-secure-delegation.ts
 */

export type AuditEvent =
  | "agent_card_checked"
  | "delegation_started"
  | "delegation_completed";

export type A2aAuditLogEntry = {
  event: AuditEvent;
  remoteAgentName: string;
  detail: string;
  credentialRedacted: boolean;
};

export type SecureDelegationRequest = {
  remoteAgentName: string;
  authenticationScheme: "apiKey" | "oauth2";
  credential: string;
  task: string;
};

export type SecureDelegationResponse = {
  remoteAgentName: string;
  authenticationScheme: "apiKey" | "oauth2";
  credentialRedacted: true;
  auditLog: Array<A2aAuditLogEntry>;
  remoteResult: string;
};

export type SecureDelegationClient = {
  delegate: (
    request: SecureDelegationRequest,
  ) => Promise<SecureDelegationResponse>;
};

export type A2aSecureDelegationResult = SecureDelegationResponse & {
  finalMessage: string;
  modelName: string;
};

export type RunA2aSecureDelegationOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  secureClient?: SecureDelegationClient;
  credential?: string;
  task?: string;
};

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

export function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  if (env.NODE_TEST_CONTEXT !== undefined) {
    return false;
  }

  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }

  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function createSecureDelegationClient(): SecureDelegationClient {
  return {
    async delegate(
      request: SecureDelegationRequest,
    ): Promise<SecureDelegationResponse> {
      if (!request.credential.trim()) {
        throw new Error("Credential is required for secure delegation.");
      }

      const remoteAgentName: string = request.remoteAgentName;
      const auditLog: Array<A2aAuditLogEntry> = [
        {
          event: "agent_card_checked",
          remoteAgentName,
          detail: `Verified auth scheme ${request.authenticationScheme}.`,
          credentialRedacted: true,
        },
        {
          event: "delegation_started",
          remoteAgentName,
          detail: `Delegated task: ${request.task}`,
          credentialRedacted: true,
        },
        {
          event: "delegation_completed",
          remoteAgentName,
          detail: "Remote agent returned a public task result.",
          credentialRedacted: true,
        },
      ];

      return {
        remoteAgentName,
        authenticationScheme: request.authenticationScheme,
        credentialRedacted: true,
        auditLog,
        remoteResult: "Remote calendar agent accepted the secure task.",
      };
    },
  };
}

export function buildSecureDelegationPrompt(
  response: SecureDelegationResponse,
): string {
  return [
    "Summarize this secure A2A delegation without secrets.",
    `remoteAgentName: ${response.remoteAgentName}`,
    `authenticationScheme: ${response.authenticationScheme}`,
    `credentialRedacted: ${response.credentialRedacted}`,
    `auditLog: ${JSON.stringify(response.auditLog)}`,
    `remoteResult: ${response.remoteResult}`,
  ].join("\n");
}

export async function runOpenAiA2aSecureDelegation(
  options: RunA2aSecureDelegationOptions = {},
): Promise<A2aSecureDelegationResult> {
  const { runtimeConfig, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const secureClient: SecureDelegationClient =
    options.secureClient ?? createSecureDelegationClient();
  const delegationCredential: string =
    options.credential ?? "demo-secure-delegation-credential";

  const response: SecureDelegationResponse = await secureClient.delegate({
    remoteAgentName: "Calendar Agent",
    authenticationScheme: "apiKey",
    credential: delegationCredential,
    task: options.task ?? "Check availability for tomorrow afternoon.",
  });
  const prompt: string = buildSecureDelegationPrompt(response);
  if (prompt.includes(delegationCredential)) {
    throw new Error("Secure delegation prompt contains a raw credential.");
  }

  const agent: Agent = new Agent({
    name: "A2aSecureDelegationAgent",
    instructions:
      "Explain an A2A secure delegation audit trail without exposing credentials.",
    model: runtimeConfig.backendModel,
  });
  const runResult: AgentRunResult = await runner.run(agent, prompt, {
    maxTurns: 2,
  });
  const finalMessage: string = toTextOutput(runResult.finalOutput).trim();
  if (!finalMessage) {
    throw new Error("A2aSecureDelegationAgent returned empty output.");
  }

  return {
    ...response,
    finalMessage,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiA2aSecureDelegation()
    .then((result: A2aSecureDelegationResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
