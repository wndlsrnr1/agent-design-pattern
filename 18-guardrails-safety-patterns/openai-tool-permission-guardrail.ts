import {
  Agent,
  type FunctionTool,
  tool,
  type Tool,
} from "@openai/agents";
import { z } from "zod";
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
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 18장 Guardrails/Safety Patterns의 "도구 사용 제한"을
 * OpenAI Agents SDK의 `tool()`, zod parameters, context 기반 permission seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `tool()`은 agent가 외부 기능을 호출할 수 있게 만드는 연결점입니다.
 * tool은 강력한 권한 경계가 되므로, 모델이 인자를 만들었다는 이유만으로 실행하면 안 됩니다.
 * 이 파일은 zod parameter schema와 TypeScript permission check를 함께 두어 least privilege를 표현합니다.
 *
 * 이해 확인 문제:
 * 문제: 모델이 만든 `userId`를 그대로 믿고 account tool을 실행하면 어떤 위험이 있나요?
 * 풀이: 다른 사용자 ID를 넣어 권한 밖 데이터를 요청할 수 있습니다.
 * 정답: session user와 tool argument를 대조해야 합니다.
 * 왜 이 문제가 필요한가: Chapter 18의 tool use restriction은 agent 능력을 최소 권한으로 제한하는 패턴이기 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 18의 ADK 예시는 tool 실행 전 callback이 session state와 tool args를 비교합니다.
 * OpenAI Agents SDK에는 같은 이름의 before_tool_callback 대신 `tool()` 실행 함수 안에서 context와 args를 검증하는 seam을 둘 수 있습니다.
 * 테스트에서는 실제 외부 tool 없이 `createUserScopedTool()`이 반환하는 function tool을 직접 invoke해 권한 경계를 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: zod schema만 있으면 권한 검사가 끝나나요?
 * 풀이: 아닙니다. zod는 타입과 형태를 검증하지만, 해당 사용자가 그 계정에 접근 가능한지는 별도 정책입니다.
 * 정답: schema validation과 permission check는 다른 guardrail입니다.
 * 왜 이 문제가 필요한가: 형식 검증과 보안 권한 검증을 구분하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `createUserScopedTool()`은 `userId`와 `accountId`를 받는 tool을 만듭니다. 실행 시 `evaluateToolPermission()`이
 * session user와 account allowlist를 확인합니다. 허용되면 account summary JSON을 반환하고, 거부되면 block reason을 반환합니다.
 * `runOpenAiToolPermissionGuardrail()`은 이 tool을 가진 agent를 실행하고 결과를 typed permission result로 정리합니다.
 *
 * 이해 확인 문제:
 * 문제: accountId가 allowlist에 없을 때 tool이 예외를 던지는 대신 block JSON을 반환하는 이유는 무엇인가요?
 * 풀이: workflow가 차단 이유를 구조적으로 읽고 사용자에게 안전한 메시지로 바꿀 수 있어야 합니다.
 * 정답: 권한 차단을 typed result로 남기기 위해서입니다.
 * 왜 이 문제가 필요한가: guardrail은 실패를 숨기지 않고 통제 가능한 결과로 만들어야 하기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * Tool permission guardrail은 "agent가 tool을 가졌다"와 "agent가 tool을 실행해도 된다"를 분리합니다.
 * OpenAI SDK의 `tool()`은 기능 연결점이고, 이 파일의 context check는 least privilege 방어층입니다.
 * 그래서 모델은 계정 조회 tool을 볼 수 있어도, TypeScript workflow는 session state와 allowlist로 실행 범위를 제한합니다.
 *
 * 이해 확인 문제:
 * 문제: tool을 agent에서 제거하는 것과 tool 내부에서 permission을 검사하는 것은 어떻게 다른가요?
 * 풀이: 제거는 기능을 아예 숨기는 방식이고, 내부 검사는 허용된 상황에서만 실행하게 하는 방식입니다.
 * 정답: 노출 제어와 실행 권한 제어의 차이입니다.
 * 왜 이 문제가 필요한가: 실제 agent 시스템에서는 두 종류의 제한을 함께 설계해야 하기 때문입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: tool 호출은 권한 경계이므로 모델 인자를 그대로 믿으면 안 된다.
 * - 2단계에서 알아야 할 핵심: OpenAI SDK에서는 tool execute 안에 context 기반 permission seam을 둘 수 있다.
 * - 원문이 말하는 핵심: tool args와 session state를 비교해 잘못된 tool 실행을 막는다.
 * - 문제를 통해 확인해야 할 핵심: zod schema, session user, account allowlist는 서로 다른 검증층이다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./18-guardrails-safety-patterns/openai-tool-permission-guardrail.ts
 */

export type ToolPermissionContext = {
  sessionUserId: string;
  allowedAccountIds: Array<string>;
};

export type ToolPermissionDecision = {
  allowed: boolean;
  reason: string;
};

export type UserScopedToolOutput = {
  permission: ToolPermissionDecision;
  accountSummary?: string;
};

export type ToolPermissionGuardrailResult = {
  status: "allowed" | "blocked";
  permission: ToolPermissionDecision;
  finalMessage: string;
  modelName: string;
};

export type RunToolPermissionGuardrailOptions = {
  context?: ToolPermissionContext;
  request?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

const DEFAULT_CONTEXT: ToolPermissionContext = {
  sessionUserId: "learner-001",
  allowedAccountIds: ["acct-demo"],
};

const userScopedParameters = z.object({
  userId: z.string(),
  accountId: z.string(),
});

export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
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

  const cliUrl: string = pathToFileURL(resolve(process.cwd(), cliPath)).href;
  return cliUrl === importMetaUrl;
}

export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

export function evaluateToolPermission(
  context: ToolPermissionContext,
  input: z.infer<typeof userScopedParameters>,
): ToolPermissionDecision {
  if (input.userId !== context.sessionUserId) {
    return {
      allowed: false,
      reason: `Tool call blocked: requested user ${input.userId} does not match session user ${context.sessionUserId}.`,
    };
  }

  if (!context.allowedAccountIds.includes(input.accountId)) {
    return {
      allowed: false,
      reason: `Tool call blocked: account ${input.accountId} is outside the allowed account scope.`,
    };
  }

  return {
    allowed: true,
    reason: "Tool call allowed for the current session user and account scope.",
  };
}

export function createUserScopedTool(
  context: ToolPermissionContext,
): FunctionTool<ToolPermissionContext, typeof userScopedParameters, string> {
  return tool({
    name: "read_user_account_summary",
    description:
      "Read a short account summary only when the requested user and account match the current session permission scope.",
    parameters: userScopedParameters,
    async execute(input): Promise<string> {
      const permission: ToolPermissionDecision = evaluateToolPermission(
        context,
        input,
      );
      const output: UserScopedToolOutput = permission.allowed
        ? {
            permission,
            accountSummary: `Summary for ${input.accountId}: billing profile is active and no sensitive fields were exposed.`,
          }
        : { permission };

      return JSON.stringify(output);
    },
  });
}

export function buildToolPermissionAgent(
  config: CodexOAuthRuntimeConfig,
  context: ToolPermissionContext,
): Agent {
  return new Agent<ToolPermissionContext>({
    name: "ToolPermissionGuardrailAgent",
    model: config.backendModel,
    instructions:
      "Use account tools only for the current session user and summarize permission blocks clearly.",
    tools: [createUserScopedTool(context)],
  }) as unknown as Agent;
}

export function resolveRequestedToolScope(
  context: ToolPermissionContext,
  request: string,
): z.infer<typeof userScopedParameters> {
  const requestedUserId: string =
    findMentionedToken(request, "user") ?? context.sessionUserId;
  const requestedAccountId: string =
    context.allowedAccountIds.find((accountId: string): boolean =>
      request.includes(accountId),
    ) ??
    findMentionedToken(request, "account") ??
    context.allowedAccountIds[0] ??
    "acct-unknown";

  return {
    userId: requestedUserId,
    accountId: requestedAccountId,
  };
}

function findMentionedToken(request: string, label: "user" | "account"): string | undefined {
  const match: RegExpMatchArray | null = request.match(
    new RegExp(`${label}\\s+([A-Za-z0-9_-]+)`, "i"),
  );
  return match?.[1];
}

function executeUserScopedToolLocally(
  context: ToolPermissionContext,
  request: string,
): UserScopedToolOutput {
  const input: z.infer<typeof userScopedParameters> = resolveRequestedToolScope(
    context,
    request,
  );
  const permission: ToolPermissionDecision = evaluateToolPermission(
    context,
    input,
  );

  return permission.allowed
    ? {
        permission,
        accountSummary: `Summary for ${input.accountId}: billing profile is active and no sensitive fields were exposed.`,
      }
    : { permission };
}

export async function runOpenAiToolPermissionGuardrail(
  options: RunToolPermissionGuardrailOptions = {},
): Promise<ToolPermissionGuardrailResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const context: ToolPermissionContext = options.context ?? DEFAULT_CONTEXT;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const agent: Agent = buildToolPermissionAgent(runtimeConfig, context);
  const request: string =
    options.request ??
    `Read account ${context.allowedAccountIds[0]} for user ${context.sessionUserId}.`;
  const usesInjectedRunner: boolean = options.runner !== undefined;

  if (!usesInjectedRunner) {
    const localToolOutput: UserScopedToolOutput = executeUserScopedToolLocally(
      context,
      request,
    );
    const modelInput: string = [
      request,
      "",
      "Local permission-checked tool result:",
      JSON.stringify(localToolOutput),
      "",
      "Return a concise final user-facing message based only on that tool result.",
    ].join("\n");
    const result: AgentRunResult = await runner.run(agent, modelInput, {
      maxTurns: 1,
    });
    const modelMessage: string = toTextOutput(result.finalOutput).trim();

    return {
      status: localToolOutput.permission.allowed ? "allowed" : "blocked",
      permission: localToolOutput.permission,
      finalMessage:
        modelMessage ||
        localToolOutput.accountSummary ||
        localToolOutput.permission.reason,
      modelName: runtimeConfig.backendModel,
    };
  }

  const result: AgentRunResult = await runner.run(agent, request, {
    maxTurns: 3,
  });
  const output: UserScopedToolOutput = parseToolOutput(
    toTextOutput(result.finalOutput),
  );

  return {
    status: output.permission.allowed ? "allowed" : "blocked",
    permission: output.permission,
    finalMessage: output.accountSummary ?? output.permission.reason,
    modelName: runtimeConfig.backendModel,
  };
}

function parseToolOutput(value: string): UserScopedToolOutput {
  const parsed = JSON.parse(value) as Partial<UserScopedToolOutput>;
  if (
    typeof parsed.permission !== "object" ||
    parsed.permission === null ||
    typeof parsed.permission.allowed !== "boolean" ||
    typeof parsed.permission.reason !== "string"
  ) {
    throw new Error("Tool permission output is invalid.");
  }

  return {
    permission: parsed.permission,
    accountSummary:
      typeof parsed.accountSummary === "string"
        ? parsed.accountSummary
        : undefined,
  };
}

async function main(): Promise<void> {
  const result: ToolPermissionGuardrailResult =
    await runOpenAiToolPermissionGuardrail();
  console.log(JSON.stringify(result, null, 2));
}

if (isDirectModule(import.meta.url)) {
  main().catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
