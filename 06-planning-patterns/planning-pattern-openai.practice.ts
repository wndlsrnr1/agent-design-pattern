import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import {
  formatFinalReport,
  runPlanningPattern,
  type PlanningPatternResult,
  type RunPlanningPatternOptions,
} from "./planning-pattern-openai.ts";

export async function runPlanningPatternPractice(
  options: RunPlanningPatternOptions = {},
): Promise<PlanningPatternResult> {
  return runPlanningPattern(options);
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
  runPlanningPatternPractice()
    .then((result: PlanningPatternResult): void => {
      console.log(formatFinalReport(result));
    })
    .catch((error: unknown): void => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exitCode = 1;
    });
}
