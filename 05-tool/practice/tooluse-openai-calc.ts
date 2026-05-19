import {
  Agent,
  type Session,
} from "@openai/agents";
import { randomUUID } from "node:crypto";
import {
  join,
  resolve,
} from "node:path";
import { pathToFileURL } from "node:url";
import {
  type AgentRunner,
  type CodexOAuthRuntimeConfig,
  resolveCodexOAuthRuntime,
  resolveCodexOAuthRuntimeConfig,
} from "../../shared/codex-oauth-agent-runner.ts";

/**
 * Run:
 * node --env-file=.env --experimental-strip-types ./05-tool/practice/tooluse-openai-calc.ts
 */

type OpenAICalculatorSessionRouting = {
  appName: string;
  userId: string;
  sessionId: string;
};

export type ConfigDTO = CodexOAuthRuntimeConfig & {
  sessionRouting: OpenAICalculatorSessionRouting;
};

function resolveOpenAICalculatorRuntimeConfig(
  env: NodeJS.ProcessEnv = process.env,
): ConfigDTO {
  return {
    ...resolveCodexOAuthRuntimeConfig({ env }),
    sessionRouting: {
      appName: "calculator",
      userId: env.CODEX_CALCULATOR_USER_ID?.trim() || randomUUID(),
      sessionId: env.CODEX_CALCULATOR_SESSION_ID?.trim() || randomUUID(),
    },
  };
}

function toTextOutput(output: unknown): string {
  if (typeof output === "string") {
    return output;
  }

  return JSON.stringify(output, null, 2) ?? "";
}

function calculateFactorial(value: number): string {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error("Factorial requires a non-negative integer.");
  }

  let result: number = 1;
  for (let index: number = 2; index <= value; index += 1) {
    result *= index;
  }
  return String(result);
}

function evaluateArithmeticExpression(rawExpression: string): string {
  const mathExpression: string = rawExpression
    .replace(/calculate\s+the\s+value\s+of/gi, "")
    .replace(/calculate/gi, "")
    .replace(/what\s+is/gi, "")
    .replace(/\?/g, "")
    .trim();

  if (!/^[0-9+\-*/().\s]+$/.test(mathExpression)) {
    throw new Error(
      "Only digits, spaces, parentheses, and operators + - * / are allowed.",
    );
  }

  const tokenMatches: Array<string> =
    mathExpression.match(/\d+(?:\.\d+)?|[()+\-*/]/g) || [];
  if (tokenMatches.length === 0) {
    throw new Error("No arithmetic tokens found.");
  }

  const outputQueue: Array<string> = [];
  const operatorStack: Array<string> = [];
  let expectingValue: boolean = true;

  for (const token of tokenMatches) {
    if (/^\d/.test(token)) {
      outputQueue.push(token);
      expectingValue = false;
      continue;
    }

    if (token === "(") {
      operatorStack.push(token);
      expectingValue = true;
      continue;
    }

    if (token === ")") {
      let foundOpenParenthesis: boolean = false;
      while (operatorStack.length > 0) {
        const currentOperator: string = operatorStack.pop()!;
        if (currentOperator === "(") {
          foundOpenParenthesis = true;
          break;
        }
        outputQueue.push(currentOperator);
      }
      if (!foundOpenParenthesis) {
        throw new Error("Mismatched parentheses.");
      }
      expectingValue = false;
      continue;
    }

    if (!["+", "-", "*", "/"].includes(token)) {
      throw new Error(`Unsupported operator token: ${token}`);
    }

    if (token === "-" && expectingValue) {
      outputQueue.push("0");
    }

    const incomingPrecedence: number = token === "+" || token === "-" ? 1 : 2;
    while (operatorStack.length > 0) {
      const topOperator: string = operatorStack[operatorStack.length - 1]!;
      if (topOperator === "(") {
        break;
      }

      const topPrecedence: number =
        topOperator === "+" || topOperator === "-" ? 1 : 2;
      if (topPrecedence < incomingPrecedence) {
        break;
      }

      outputQueue.push(operatorStack.pop()!);
    }

    operatorStack.push(token);
    expectingValue = true;
  }

  while (operatorStack.length > 0) {
    const remainingOperator: string = operatorStack.pop()!;
    if (remainingOperator === "(") {
      throw new Error("Mismatched parentheses.");
    }
    outputQueue.push(remainingOperator);
  }

  const evaluationStack: Array<number> = [];
  for (const token of outputQueue) {
    if (/^\d/.test(token)) {
      evaluationStack.push(Number.parseFloat(token));
      continue;
    }

    const rightOperand: number | undefined = evaluationStack.pop();
    const leftOperand: number | undefined = evaluationStack.pop();
    if (leftOperand === undefined || rightOperand === undefined) {
      throw new Error("Invalid expression structure.");
    }

    if (token === "+") {
      evaluationStack.push(leftOperand + rightOperand);
    } else if (token === "-") {
      evaluationStack.push(leftOperand - rightOperand);
    } else if (token === "*") {
      evaluationStack.push(leftOperand * rightOperand);
    } else {
      if (rightOperand === 0) {
        throw new Error("Division by zero is not allowed.");
      }
      evaluationStack.push(leftOperand / rightOperand);
    }
  }

  if (evaluationStack.length !== 1) {
    throw new Error("Expression evaluation did not resolve to one value.");
  }

  const finalNumber: number = evaluationStack[0]!;
  const integerNumber: number = Math.trunc(finalNumber);
  return Math.abs(finalNumber - integerNumber) < 1e-12
    ? String(integerNumber)
    : String(finalNumber);
}

export function runSafeCalculator(query: string): string {
  const normalizedQuery: string = query.trim().toLowerCase();
  const factorialMatch: RegExpMatchArray | null =
    normalizedQuery.match(/(?:what\s+is\s+)?(\d+)\s+factorial\??/) ??
    normalizedQuery.match(/factorial\s+of\s+(\d+)\??/);
  if (factorialMatch) {
    return calculateFactorial(Number.parseInt(factorialMatch[1]!, 10));
  }

  return evaluateArithmeticExpression(query);
}

export async function runExample(
  query: string,
  config: ConfigDTO = resolveOpenAICalculatorRuntimeConfig(process.env),
  runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig: config }).runner,
): Promise<string> {
  const calculatorResult: string = runSafeCalculator(query);
  const calculatorAgent: Agent = new Agent({
    name: "calculator_agent",
    model: config.backendModel,
    instructions: [
      "You are a calculator result presenter.",
      "Use the provided local safe_calculator result.",
      "Return only the result text, without markdown or explanation.",
    ].join("\n"),
  });

  const runResult = await runner.run(
    calculatorAgent,
    [
      `User request: ${query}`,
      `Session: ${config.sessionRouting.appName}:${config.sessionRouting.userId}:${config.sessionRouting.sessionId}`,
      `Local safe_calculator result: ${calculatorResult}`,
    ].join("\n"),
    { maxTurns: 3 },
  );
  const finalText: string = toTextOutput(runResult.finalOutput).trim();
  if (finalText.length === 0) {
    throw new Error("OpenAI calculator agent completed without a text response.");
  }

  return finalText;
}

function isDirectModule(
  importMetaUrl: string,
  argv: Array<string> = process.argv,
): boolean {
  const cliPath: string | undefined = argv[1];
  if (!cliPath) {
    return false;
  }
  return pathToFileURL(resolve(process.cwd(), cliPath)).href === importMetaUrl;
}

if (isDirectModule(import.meta.url)) {
  const config: ConfigDTO = resolveOpenAICalculatorRuntimeConfig(process.env);
  void runExample("Calculate the value of (5 + 7) * 3", config)
    .then((firstResult: string): Promise<string> => {
      console.log(`===FirstResult===\n${firstResult}`);
      return runExample("What is 10 factorial?", config);
    })
    .then((secondResult: string): void => {
      console.log(`===SecondResult===\n${secondResult}`);
    })
    .catch((error: unknown): void => {
      const message: string = error instanceof Error ? error.message : String(error);
      console.error(message);
      process.exitCode = 1;
    });
}
