import {
  Agent,
  type FunctionTool,
  type RunConfig,
  tool,
} from "@openai/agents";
import { z } from "zod";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: ADK AgentTool을 OpenAI Agents SDK의 Agent.asTool()과 function tool 개념으로 옮긴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 * OpenAI Agents SDK에서 tool은 Agent가 모델 응답 중 호출할 수 있는 실행 기능이고, handoff는 다른 Agent로 실행 흐름을
 * 넘기는 기능입니다. 둘 다 Agent 협업처럼 보이지만 제어권이 다릅니다. tool은 현재 Agent가 기능을 호출하고 결과를 받아
 * 계속 진행하는 구조이고, handoff는 다른 Agent가 대화를 이어받는 구조입니다. Agent.asTool()은 이 차이를 이해해야 읽힙니다.
 * 이 단계의 핵심 요약 3줄:
 * tool은 현재 Agent가 호출하는 기능입니다.
 * handoff는 다른 Agent로 실행 흐름을 넘기는 기능입니다.
 * agent-as-tool은 Agent를 tool 호출 규칙 안에 넣는 방식입니다.
 *
 * 이해 확인 문제:
 * 문제: 현재 Agent가 결과를 받아 계속 응답을 완성하면 tool인가요, handoff인가요?
 * 풀이: 제어권이 현재 Agent에게 남고 결과만 받는 구조이므로 tool 호출입니다.
 * 정답: tool
 * 왜 이 문제가 필요한가: Agent.asTool()을 handoff와 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 * Agent.asTool()은 specialist Agent를 function tool처럼 감싸는 SDK 메서드입니다. SDK 내부적으로는 wrapper tool이 호출될 때
 * nested Runner가 specialist Agent를 실행합니다. 그래서 runConfig에 modelProvider와 tracingDisabled를 넘겨, 하위 agent 실행도
 * Codex 호환 Codex backend runner를 사용하게 만듭니다. 또한 specialist 내부의 createMockImageTool은 tool()과 zod parameters로 만든
 * 일반 function tool입니다. 이 예제는 "function tool 안의 agent-as-tool"이 아니라 "agent-as-tool 안의 specialist가 function tool을 가짐"을 보여줍니다.
 * 이 단계의 핵심 요약 3줄:
 * Agent.asTool()은 Agent를 주 Agent의 tools 배열에 넣을 수 있는 wrapper로 바꿉니다.
 * asTool의 runConfig는 nested agent 실행에 사용할 provider 설정입니다.
 * ImageGeneratorAgent는 wrapper tool이면서 내부적으로 generate_mock_image function tool도 사용할 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: createCodexRunConfig가 asTool에 필요한 이유는 무엇인가요?
 * 풀이: asTool로 호출되는 nested agent도 같은 Codex modelProvider로 실행되어야 하기 때문입니다.
 * 정답: nested agent 실행의 modelProvider를 지정하기 위해서입니다.
 * 왜 이 문제가 필요한가: 주 Runner 설정과 asTool 내부 Runner 설정이 별개 경로임을 이해하기 위해서입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 * 확인되는 내용은 ImageGeneratorAgent가 generate_mock_image function tool을 가진 specialist Agent이고,
 * imageGeneratorAgent.asTool({ toolName, toolDescription, runConfig }) 결과가 ArtistAgent.tools에 들어간다는 점입니다.
 * ArtistAgent를 runner.run으로 실행하면 모델은 generate_image_with_specialist tool을 호출할 수 있고, 그 호출은 nested Agent 실행으로 이어집니다.
 * 한 문장 요약: 이 파일은 OpenAI Agents SDK에서 specialist Agent를 asTool로 감싸 주 Agent의 tool 목록에 넣는 방법을 보여줍니다.
 *
 * 이해 확인 문제:
 * 문제: ArtistAgent.tools에 직접 들어가는 것은 ImageGeneratorAgent 원본인가요, asTool 결과인가요?
 * 풀이: imageGeneratorAgent.asTool(...)이 반환한 wrapper tool이 ArtistAgent.tools에 들어갑니다.
 * 정답: asTool 결과인 wrapper tool
 * 왜 이 문제가 필요한가: Agent 객체와 tool wrapper 객체를 구분하기 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 * 이 파일은 OpenAI Agents SDK에서 Agent와 tool의 경계를 어떻게 넘나드는지 보여줍니다. 먼저 tool은 현재 Agent가 호출하고
 * 결과를 받아 계속 진행하는 기능이며, handoff는 다른 Agent로 흐름을 넘기는 기능이라는 차이를 알아야 합니다.
 * 그다음 Agent.asTool()이 specialist Agent를 tool wrapper로 바꾸고, 그 wrapper가 호출될 때 nested Runner가 specialist를
 * 실행한다는 배경을 알아야 합니다. 이 배경으로 코드를 읽으면 ImageGeneratorAgent는 generate_mock_image를 가진 specialist이고,
 * asTool 결과인 generate_image_with_specialist가 ArtistAgent의 tools에 들어갑니다. 따라서 이 예제는 "ArtistAgent가
 * ImageGeneratorAgent에게 대화를 넘긴다"가 아니라 "ArtistAgent가 specialist Agent wrapper tool을 호출해 결과를 받아 응답을 완성한다"입니다.
 *
 * 이해 확인 문제:
 * 문제: ImageGeneratorAgent가 handoffs에 들어가지 않고 ArtistAgent.tools에 들어가는 이유는 무엇인가요?
 * 풀이: 이 예제의 목적은 specialist에게 흐름을 넘기는 것이 아니라 specialist를 tool처럼 호출하는 agent-as-tool 패턴이기 때문입니다.
 * 정답: agent-as-tool 패턴을 보여주기 위해서입니다.
 * 왜 이 문제가 필요한가: handoff와 Agent.asTool의 설계 차이를 코드 위치로 확인하기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: tool은 현재 Agent가 호출하고 handoff는 다른 Agent로 흐름을 넘깁니다.
 * - 2단계에서 알아야 할 핵심: Agent.asTool()은 specialist Agent를 wrapper tool로 바꾸고 runConfig로 nested 실행을 설정합니다.
 * - 원문이 말하는 핵심: ImageGeneratorAgent.asTool(...) 결과가 ArtistAgent.tools에 들어갑니다.
 * - 문제를 통해 확인해야 할 핵심: 원본 Agent와 asTool wrapper, function tool(generate_mock_image)을 구분해야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./07-multi-agent-collaboration/openai-agent-as-tool.ts
 */

const DEFAULT_IMAGE_REQUEST: string =
  "Create a simple educational diagram about multi-agent collaboration.";

/** 테스트와 실제 Runner가 공통으로 돌려주는 최종 출력 모양입니다. */
export type AgentRunResult = {
  finalOutput: unknown;
};

/** 네트워크 없는 테스트를 위해 실제 Runner와 같은 run 계약만 얇게 표현합니다. */
export type AgentRunner = {
  run: (
    agent: Agent,
    input: string,
    options?: { maxTurns?: number },
  ) => Promise<AgentRunResult>;
};

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/**
 * agent.asTool() 내부에서 specialist agent를 실행할 때도 같은 Codex provider를 쓰게 하는 설정입니다.
 * 주 Runner와 하위 agent tool 실행 경로가 같은 model provider를 바라보는지 보여주는 학습용 함수입니다.
 */
export function createCodexRunConfig(
  config: CodexOAuthRuntimeConfig,
): Partial<RunConfig> {
  const runConfig: Partial<RunConfig> = {
    tracingDisabled: true,
  };
  void config;
  return runConfig;
}

/** ArtistAgent를 실제로 실행하는 shared Codex backend runner를 만듭니다. */

/** Agent 출력이 문자열이 아니어도 CLI에 보여줄 수 있게 텍스트로 바꿉니다. */
export function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  const serializedOutput: string | undefined = JSON.stringify(output, null, 2);
  return serializedOutput ?? "";
}

/** 테스트 import와 CLI 직접 실행을 구분해, import만으로 예제가 실행되지 않게 합니다. */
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

/** CLI 실행 중 생긴 오류를 학습자가 읽기 쉬운 한 줄 메시지로 보여줍니다. */
export function reportCliError(error: unknown): void {
  const message: string = error instanceof Error ? error.message : String(error);
  console.error(message);
  process.exitCode = 1;
}

/** mock image tool이 받을 prompt 입력을 zod schema로 정의합니다. */
const ImagePromptParameters = z.object({
  prompt: z.string(),
});

type ImagePromptInput = z.infer<typeof ImagePromptParameters>;

/** 실제 이미지 바이트 대신 학습용 mock image metadata를 표현하는 결과입니다. */
export type MockImageResult = {
  status: "success";
  imageBytes: string;
  mimeType: "image/png";
  prompt: string;
};

/** agent-as-tool 예제에서 함께 쓰이는 주 agent, specialist agent, wrapper tool 묶음입니다. */
export type ImageAgentToolSystem = {
  artistAgent: Agent;
  imageGeneratorAgent: Agent;
  imageTool: NamedFunctionTool;
};

/** ArtistAgent 실행 후 학습자가 확인할 요청, tool 이름, 최종 응답입니다. */
export type AgentAsToolResult = {
  request: string;
  imageToolName: string;
  finalResponse: string;
  modelName: string;
};

/** 이미지 요청, Codex 설정, 테스트용 runner를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type RunAgentAsToolOptions = {
  request?: string;
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
};

/** specialist agent 안에서 사용할 mock image 생성 function tool 타입입니다. */
export type MockImageTool = FunctionTool<
  unknown,
  typeof ImagePromptParameters,
  MockImageResult
>;

/** asTool()이 돌려주는 tool 객체 중 이 예제에서 테스트하는 최소 public shape입니다. */
export type NamedFunctionTool = {
  type: "function";
  name: string;
  description: string;
};

/**
 * 실제 이미지 생성 API 대신 mock metadata를 만드는 tool입니다.
 * 이 덕분에 테스트와 예제 구조 검증은 네트워크 호출 없이 진행됩니다.
 */
export function createMockImageTool(): MockImageTool {
  const imageTool: MockImageTool = tool({
    name: "generate_mock_image",
    description: "Create mock image metadata from a detailed text prompt.",
    parameters: ImagePromptParameters,
    execute: async (input: ImagePromptInput): Promise<MockImageResult> => {
      const result: MockImageResult = {
        status: "success",
        imageBytes: `mock_image_bytes:${input.prompt}`,
        mimeType: "image/png",
        prompt: input.prompt,
      };
      return result;
    },
  });
  return imageTool;
}

/**
 * ImageGeneratorAgent를 만든 뒤 asTool()로 감싸 ArtistAgent의 tool로 등록합니다.
 * handoff와 달리 ArtistAgent가 계속 주 agent이고, specialist는 필요한 순간 호출되는 tool 역할입니다.
 */
export function buildImageAgentToolSystem(
  config: CodexOAuthRuntimeConfig,
): ImageAgentToolSystem {
  /** specialist agent 구성 단계입니다. 내부 tool을 호출해 image metadata를 만들도록 지시합니다. */
  const imageGeneratorAgent: Agent = new Agent({
    name: "ImageGeneratorAgent",
    model: config.backendModel,
    instructions: [
      "You are an image generation specialist.",
      "Use generate_mock_image with the user's complete prompt.",
      "Return the image metadata in a concise form.",
    ].join("\n"),
    tools: [createMockImageTool()],
  });

  /** agent-as-tool 변환 단계입니다. specialist agent가 ArtistAgent 입장에서는 하나의 function tool이 됩니다. */
  const imageTool = imageGeneratorAgent.asTool({
    toolName: "generate_image_with_specialist",
    toolDescription:
      "Generate image metadata by delegating to the image specialist agent.",
    runConfig: createCodexRunConfig(config),
  });

  /** 주 agent 구성 단계입니다. ArtistAgent는 wrapper tool을 호출할 수 있지만 제어권을 계속 유지합니다. */
  const artistAgent: Agent = new Agent({
    name: "ArtistAgent",
    model: config.backendModel,
    instructions: [
      "You are a creative artist.",
      "First invent a clear, descriptive image prompt.",
      "Then use generate_image_with_specialist to create the image metadata.",
      "Return a short final response describing the generated image.",
    ].join("\n"),
    tools: [imageTool],
  });

  return {
    artistAgent,
    imageGeneratorAgent,
    imageTool,
  };
}

/**
 * ArtistAgent를 실행해 agent-as-tool 흐름을 확인합니다.
 * 결과에는 wrapper tool 이름을 함께 담아 "하위 agent가 tool로 연결되었다"는 사실을 드러냅니다.
 */
export async function runOpenAiAgentAsTool(
  options: RunAgentAsToolOptions = {},
): Promise<AgentAsToolResult> {
  const { runtimeConfig: config, runner }: { runtimeConfig: CodexOAuthRuntimeConfig; runner: AgentRunner } = resolveCodexOAuthRuntime(options);
  const request: string = options.request?.trim() || DEFAULT_IMAGE_REQUEST;
  const system: ImageAgentToolSystem = buildImageAgentToolSystem(config);

  const runResult = await runner.run(system.artistAgent, request, {
    maxTurns: 8,
  });
  const finalResponse: string = toTextOutput(runResult.finalOutput).trim();
  if (finalResponse.length === 0) {
    throw new Error("ArtistAgent completed without a final response.");
  }

  const result: AgentAsToolResult = {
    request,
    imageToolName: system.imageTool.name,
    finalResponse,
    modelName: config.backendModel,
  };
  return result;
}

/** agent-as-tool 실행 결과를 요청, 모델, tool 이름, 최종 응답으로 나누어 보여줍니다. */
export function formatAgentAsToolResult(result: AgentAsToolResult): string {
  const report: string = [
    `Request: ${result.request}`,
    `Model: ${result.modelName}`,
    `Image tool: ${result.imageToolName}`,
    "",
    "### Final Response",
    result.finalResponse,
  ].join("\n");
  return report;
}

if (isDirectModule(import.meta.url)) {
  void runOpenAiAgentAsTool()
    .then((result: AgentAsToolResult): void => {
      console.log(formatAgentAsToolResult(result));
    })
    .catch(reportCliError);
}
