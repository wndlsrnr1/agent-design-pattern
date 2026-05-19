import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  runOpenAiParallelWorkflow,
  type ParallelWorkflowResult,
  type RunParallelWorkflowOptions,
} from "./openai-parallel.ts";

export async function runOpenAiParallelWorkflowPractice(
  options: RunParallelWorkflowOptions = {},
): Promise<ParallelWorkflowResult> {
  return runOpenAiParallelWorkflow(options);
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

if (isDirectModule(import.meta.url)) {
  runOpenAiParallelWorkflowPractice()
    .then((result: ParallelWorkflowResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch((error: unknown): void => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
