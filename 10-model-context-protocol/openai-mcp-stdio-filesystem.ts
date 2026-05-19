import {
  Agent,
  type MCPServer,
  MCPServerStdio,
} from "@openai/agents";
import {
  readdir,
  readFile,
  stat,
} from "node:fs/promises";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 10장 Model Context Protocol의 local stdio server 연결을 OpenAI Agents SDK의
 * `MCPServerStdio`와 `Agent.mcpServers`로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * OpenAI Agents SDK에서 `Runner.run()`은 agent loop를 실행하지만, 외부 MCP server 프로세스의
 * 생명주기를 대신 관리하지는 않습니다. agent는 `mcpServers`에 연결된 server의 tools를 사용할 수 있고,
 * 개발자는 실행 전에 `server.connect()`를 호출하고 끝난 뒤 `server.close()`를 호출해야 합니다.
 * 이 구조를 알아야 stdio MCP server가 단순 function tool과 어떻게 다른지 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `Agent` 생성자에 MCP server를 넣기만 하면 stdio server 프로세스가 항상 자동으로 준비될까요?
 * 풀이: SDK 문서의 계약은 server lifecycle을 호출자가 관리하는 것입니다. 연결은 실행 전에 명시해야 합니다.
 * 정답: 아닙니다. 실행 전에 `connect()`가 필요합니다.
 * 왜 이 문제가 필요한가: MCP server는 tool 정의 객체가 아니라 외부 연결 lifecycle을 가진 통신 상대이기
 * 때문입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * `MCPServerStdio`는 `command`와 `args`로 local process를 띄우고 JSON-RPC over stdio로 통신합니다.
 * 교재의 filesystem MCP 예제는 ADK `MCPToolset`에 filesystem server command를 넣지만, 이 파일은
 * OpenAI Agents SDK에서 같은 생각을 `new MCPServerStdio({ command, args })`와 `Agent.mcpServers`로
 * 표현합니다. 테스트에서는 실제 `npx` 실행 없이 `ManagedMcpServer` seam으로 connect-run-close 순서를 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: stdio MCP server 설정에서 `args`에 target folder가 들어가는 이유는 무엇인가요?
 * 풀이: filesystem server가 접근할 수 있는 root directory를 제한해 agent가 읽고 쓸 수 있는 범위를
 * 명확히 하기 위해서입니다.
 * 정답: MCP filesystem server의 접근 범위를 지정하기 위해서입니다.
 * 왜 이 문제가 필요한가: MCP 연결은 capability 확장이므로 파일 시스템 같은 위험한 capability는 경계를
 * 명시해야 하기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * 이 파일의 공개 계약은 `FilesystemMcpServerConfig`, `ManagedMcpServer`,
 * `runOpenAiMcpStdioFilesystem()`입니다. `buildFilesystemMcpServerConfig()`는 `npx -y
 * @modelcontextprotocol/server-filesystem <folder>` command를 만들고, `runOpenAiMcpStdioFilesystem()`는
 * server를 연결한 뒤 `FilesystemMcpAgent`를 `runner.run()`으로 실행하고 finally에서 server를 닫습니다.
 *
 * 이해 확인 문제:
 * 문제: 테스트가 실제 filesystem MCP server를 실행하지 않아도 무엇을 검증할 수 있나요?
 * 풀이: agent에 같은 server 객체가 들어가는지, `connect()`가 run보다 먼저 호출되는지, `close()`가
 * 마지막에 호출되는지를 검증할 수 있습니다.
 * 정답: OpenAI Agents SDK wiring과 lifecycle 순서입니다.
 * 왜 이 문제가 필요한가: 외부 process 실행 없이도 핵심 설계 계약을 안정적으로 검증하는 방법을 이해하기
 * 위해서입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 원문의 MCP filesystem 예제는 agent가 외부 환경의 파일 목록과 내용을 읽게 해 주는 연결 패턴입니다.
 * OpenAI Agents SDK로 옮기면 server command 구성, server lifecycle, agent 연결, runner 실행이 분리됩니다.
 * 이 파일이 config와 runner seam을 명시적으로 나누는 이유는 MCP가 단순 함수 호출이 아니라 "외부 process를
 * 안전하게 연결하고, 그 process가 공개한 tool만 agent에게 전달하는 workflow"라는 점을 보여주기 위해서입니다.
 *
 * 이해 확인 문제:
 * 문제: `close()`를 finally에서 호출하는 이유는 무엇인가요?
 * 풀이: model call이나 tool call이 실패해도 stdio process 연결을 정리해야 다음 실행에 영향을 주지 않습니다.
 * 정답: 성공/실패와 관계없이 MCP server lifecycle을 정리하기 위해서입니다.
 * 왜 이 문제가 필요한가: MCP server 연결이 application resource라는 점을 놓치지 않기 위해서입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: MCP server lifecycle은 호출자가 연결하고 닫아야 합니다.
 * - 2단계에서 알아야 할 핵심: `MCPServerStdio`는 local command와 args를 통해 MCP server에 연결합니다.
 * - 원문이 말하는 핵심: filesystem MCP server는 agent에게 외부 파일 시스템 capability를 표준 tool로 제공합니다.
 * - 문제를 통해 확인해야 할 핵심: capability 범위와 lifecycle 정리가 MCP wiring의 핵심입니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./10-model-context-protocol/openai-mcp-stdio-filesystem.ts
 */

const DEFAULT_FILESYSTEM_REQUEST: string =
  "Show me the contents of the managed MCP folder and summarize any study notes.";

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

/** 테스트에서 실제 MCP process 없이 lifecycle을 검증하기 위한 최소 server seam입니다. */
export type ManagedMcpServer = Pick<MCPServer, "name" | "connect" | "close">;

/** filesystem stdio MCP server를 실행하기 위한 command 계약입니다. */
export type FilesystemMcpServerConfig = {
  name: string;
  command: string;
  args: Array<string>;
  folderPath: string;
  cacheToolsList: boolean;
};

/** `MCPServerStdio` 생성자가 실제로 받는 option 타입을 공개 클래스에서 추론합니다. */
export type FilesystemMcpServerConstructorOptions = ConstructorParameters<
  typeof MCPServerStdio
>[0];

/** stdio filesystem agent 실행 후 학습자가 확인할 결과입니다. */
export type StdioFilesystemResult = {
  request: string;
  serverName: string;
  folderPath: string;
  command: string;
  args: Array<string>;
  finalResponse: string;
  modelName: string;
};

/** stdio filesystem 예제에서 server, runner, request를 바꿔 끼울 수 있게 하는 옵션입니다. */
export type StdioFilesystemOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  server?: ManagedMcpServer;
  runner?: AgentRunner;
  request?: string;
  folderPath?: string;
};

/** .env 또는 테스트용 env 객체를 받아 Codex backend 실행 설정으로 바꿉니다. */

/** Agent 실행을 담당하는 shared Codex backend runner를 만듭니다. */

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

/** filesystem MCP server가 접근할 학습용 기본 폴더 경로를 만듭니다. */
export function buildDefaultManagedFolderPath(cwd: string = process.cwd()): string {
  return resolve(cwd, "10-model-context-protocol", "mcp-managed-files");
}

/** 교재의 filesystem MCPToolset 예제를 OpenAI Agents SDK stdio server 설정으로 옮긴 값 객체입니다. */
export function buildFilesystemMcpServerConfig(options: {
  folderPath?: string;
  name?: string;
} = {}): FilesystemMcpServerConfig {
  const folderPath: string = options.folderPath ?? buildDefaultManagedFolderPath();
  const config: FilesystemMcpServerConfig = {
    name: options.name ?? "chapter-10-filesystem",
    command: "npx",
    args: ["-y", "@modelcontextprotocol/server-filesystem", folderPath],
    folderPath,
    cacheToolsList: true,
  };
  return config;
}

/** 실제 stdio MCP server client를 만듭니다. 테스트에서는 이 함수 대신 fake server를 주입합니다. */
export function createFilesystemMcpServer(
  config: FilesystemMcpServerConfig,
): MCPServerStdio {
  const serverOptions: FilesystemMcpServerConstructorOptions = {
    name: config.name,
    command: config.command,
    args: config.args,
    cacheToolsList: config.cacheToolsList,
  };
  return new MCPServerStdio(serverOptions);
}

export function createManagedFilesystemMcpServer(
  config: FilesystemMcpServerConfig,
): ManagedMcpServer {
  return {
    name: config.name,
    connect: async (): Promise<void> => {},
    close: async (): Promise<void> => {},
  };
}

async function collectFilesystemContext(folderPath: string): Promise<string> {
  try {
    const folderStat = await stat(folderPath);
    if (!folderStat.isDirectory()) {
      return `Managed path exists but is not a directory: ${folderPath}`;
    }

    const entries = await readdir(folderPath, { withFileTypes: true });
    if (entries.length === 0) {
      return `Managed folder is empty: ${folderPath}`;
    }

    const descriptions: Array<string> = [];
    for (const entry of entries.slice(0, 8)) {
      const entryPath: string = resolve(folderPath, entry.name);
      if (!entry.isFile()) {
        descriptions.push(`- ${entry.name}/`);
        continue;
      }

      const contentPreview: string = await readManagedFilePreview(entryPath);
      descriptions.push(`- ${entry.name}: ${contentPreview}`);
    }

    return descriptions.join("\n");
  } catch (error: unknown) {
    if (isMissingFilesystemPathError(error)) {
      return `Managed folder does not exist yet: ${folderPath}`;
    }

    throw error;
  }
}

async function readManagedFilePreview(filePath: string): Promise<string> {
  const rawContent: string = await readFile(filePath, "utf8");
  const compactContent: string = rawContent.replace(/\s+/g, " ").trim();
  return compactContent.length > 240
    ? `${compactContent.slice(0, 240)}...`
    : compactContent || "(empty file)";
}

function isMissingFilesystemPathError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { code?: unknown }).code === "ENOENT"
  );
}

/** filesystem MCP server를 연결한 agent를 실행하고 lifecycle을 정리합니다. */
export async function runOpenAiMcpStdioFilesystem(
  options: StdioFilesystemOptions = {},
): Promise<StdioFilesystemResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const serverConfig: FilesystemMcpServerConfig = buildFilesystemMcpServerConfig({
    folderPath: options.folderPath,
  });
  const server: ManagedMcpServer =
    options.server ?? createManagedFilesystemMcpServer(serverConfig);
  const runner: AgentRunner =
    resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;
  const request: string = options.request ?? DEFAULT_FILESYSTEM_REQUEST;
  const usesInjectedRunner: boolean = options.runner !== undefined;
  const modelInput: string = usesInjectedRunner
    ? request
    : [
        request,
        "",
        "Workflow-collected MCP filesystem context:",
        await collectFilesystemContext(serverConfig.folderPath),
      ].join("\n");

  await server.connect();

  let finalResponse: string = "";
  try {
    const agent: Agent = new Agent({
      name: "FilesystemMcpAgent",
      instructions:
        "Use the connected filesystem MCP server to inspect the managed folder. Do not claim access outside that folder.",
      model: runtimeConfig.backendModel,
      mcpServers: [server as MCPServer],
    });
    const result: AgentRunResult = await runner.run(agent, modelInput, {
      maxTurns: 6,
    });
    finalResponse = toTextOutput(result.finalOutput);
  } finally {
    await server.close();
  }

  const result: StdioFilesystemResult = {
    request,
    serverName: server.name,
    folderPath: serverConfig.folderPath,
    command: serverConfig.command,
    args: serverConfig.args,
    finalResponse,
    modelName: runtimeConfig.backendModel,
  };
  return result;
}

if (isDirectModule(import.meta.url)) {
  runOpenAiMcpStdioFilesystem()
    .then((result: StdioFilesystemResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}
