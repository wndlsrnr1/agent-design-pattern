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
  resolveCodexOAuthRuntimeConfig,
} from "../shared/codex-oauth-agent-runner.ts";

/**
 * 이 파일을 읽는 법: 14장 Knowledge Retrieval (RAG)의 GraphRAG 아이디어를 OpenAI Agents SDK의
 * `Agent`, `Runner.run()`, typed graph retriever seam으로 풀어쓴 학습 파일입니다.
 *
 * 1단계. 2단계를 이해하기 위한 사전 지식의 사전 지식
 *
 * `Runner.run()`은 agent에게 이미 정리된 입력을 전달합니다. GraphRAG에서 관계를 따라 evidence를 모으는
 * 일은 모델이 자동으로 수행하는 숨은 DB 조회가 아니라 workflow가 수행하는 retrieval 단계입니다. agent는
 * 그 evidence를 읽고 비교나 종합 답변을 생성합니다.
 *
 * 이해 확인 문제:
 * 문제: graph edge 목록을 TypeScript 안에 만들면 agent가 자동으로 edge를 순회하나요?
 * 풀이: 자동 순회하지 않습니다. `GraphRetriever.retrieve()`가 관계 evidence를 만들고 input에 넣어야 합니다.
 * 정답: 자동으로 순회하지 않습니다.
 * 왜 이 문제가 필요한가: graph retrieval과 OpenAI agent generation의 역할을 구분하기 위해서입니다.
 *
 * 2단계. 3단계를 이해하기 위한 사전 지식
 *
 * Chapter 14는 GraphRAG가 문서 조각뿐 아니라 entity와 relationship을 이용해 복잡한 질문에 답할 수 있다고
 * 설명합니다. 이 파일은 graph DB 없이 `KnowledgeNode`, `KnowledgeEdge`, `GraphEvidence` 타입으로 관계 기반
 * retrieval을 표현합니다. 테스트는 `has_pricing`, `compared_with` 같은 관계가 model input에 들어가는지 확인합니다.
 *
 * 이해 확인 문제:
 * 문제: GraphRAG result에 `relation`을 남기는 이유는 무엇인가요?
 * 풀이: 어떤 연결 때문에 source node와 target node가 함께 선택되었는지 검증하기 위해서입니다.
 * 정답: multi-hop 근거 경로를 관찰 가능하게 만들기 위해서입니다.
 * 왜 이 문제가 필요한가: GraphRAG의 핵심은 개별 텍스트보다 관계를 통한 종합이기 때문입니다.
 *
 * 3단계. 원문에 대한 쉬운 설명
 *
 * `runOpenAiGraphRagSynthesis()`는 `GraphRetriever.retrieve()`로 시작 node 주변의 relationship evidence를
 * 가져옵니다. `formatGraphEvidence()`는 source, relation, target, target text를 prompt context로 만들고,
 * `GraphRagSynthesisAgent`가 그 context를 사용해 비교나 multi-hop 답변을 만듭니다.
 *
 * 이해 확인 문제:
 * 문제: Product Alpha와 Competitor X를 비교할 때 edge 관계가 필요한 이유는 무엇인가요?
 * 풀이: 가격 node와 competitor node가 어떤 의미로 Product Alpha와 연결되는지 알아야 비교 context가 됩니다.
 * 정답: 관계가 multi-hop synthesis의 의미를 제공하기 때문입니다.
 * 왜 이 문제가 필요한가: GraphRAG는 단순 keyword match보다 연결 구조를 활용하는 패턴이기 때문입니다.
 *
 * 4단계. 1, 2, 3단계를 통합적으로 종합하여 엮은 글
 *
 * 이 OpenAI workflow는 graph traversal을 agent prompt 안에 모호하게 맡기지 않습니다. TypeScript retriever가
 * 관계 evidence를 만들고, OpenAI agent는 그 evidence를 바탕으로 답변을 종합합니다. 그래서 Chapter 14의
 * GraphRAG 개념을 graph DB 없이도 관계, evidence, final answer가 분리된 학습 코드로 읽을 수 있습니다.
 *
 * 이해 확인 문제:
 * 문제: `GraphEvidence`가 source와 target node를 모두 담는 이유는 무엇인가요?
 * 풀이: edge의 양끝과 relation 이름이 함께 있어야 답변 근거 경로를 설명할 수 있기 때문입니다.
 * 정답: 관계 기반 retrieval 경로를 완전하게 남기기 위해서입니다.
 * 왜 이 문제가 필요한가: GraphRAG에서는 어떤 정보가 연결되어 선택되었는지가 답변 신뢰성의 일부입니다.
 *
 * 핵심만 다시 말하면
 * - 1단계에서 알아야 할 핵심: OpenAI agent는 graph DB를 자동 순회하지 않습니다.
 * - 2단계에서 알아야 할 핵심: GraphRAG는 node와 edge 관계를 evidence로 사용합니다.
 * - 원문이 말하는 핵심: 관계 구조를 이용해 복잡하고 연결된 질문에 답합니다.
 * - 문제를 통해 확인해야 할 핵심: relation evidence가 model-visible input과 result에 남아야 합니다.
 *
 * Run:
 * node --env-file=.env --experimental-strip-types ./14-knowledge-retrieval-rag/openai-graphrag-synthesis.ts
 */

export type KnowledgeNode = {
  id: string;
  label: string;
  text: string;
};

export type KnowledgeEdge = {
  from: string;
  to: string;
  relation: string;
};

export type GraphEvidence = {
  source: KnowledgeNode;
  target: KnowledgeNode;
  relation: string;
};

export type GraphRetriever = {
  retrieve: (input: {
    question: string;
    startNodeId: string;
  }) => Promise<Array<GraphEvidence>>;
};

export type GraphRagSynthesisResult = {
  question: string;
  startNodeId: string;
  evidence: Array<GraphEvidence>;
  answer: string;
  modelName: string;
};

export type RunGraphRagSynthesisOptions = {
  runtimeConfig?: CodexOAuthRuntimeConfig;
  runner?: AgentRunner;
  graphRetriever?: GraphRetriever;
  question?: string;
  startNodeId?: string;
};

const DEFAULT_QUESTION: string =
  "How do Product Alpha features and pricing compare with Competitor X?";
const DEFAULT_START_NODE_ID: string = "product-alpha";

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

export function createInMemoryGraphRetriever(input: {
  nodes: Array<KnowledgeNode>;
  edges: Array<KnowledgeEdge>;
}): GraphRetriever {
  return {
    async retrieve(request: {
      question: string;
      startNodeId: string;
    }): Promise<Array<GraphEvidence>> {
      const nodeById: Map<string, KnowledgeNode> = new Map(
        input.nodes.map((node: KnowledgeNode): [string, KnowledgeNode] => [
          node.id,
          node,
        ]),
      );
      const source: KnowledgeNode | undefined = nodeById.get(request.startNodeId);
      if (!source) {
        return [];
      }

      return input.edges
        .filter(
          (edge: KnowledgeEdge): boolean => edge.from === request.startNodeId,
        )
        .map((edge: KnowledgeEdge): GraphEvidence | undefined => {
          const target: KnowledgeNode | undefined = nodeById.get(edge.to);
          if (!target) {
            return undefined;
          }
          return {
            source,
            target,
            relation: edge.relation,
          };
        })
        .filter(
          (evidence: GraphEvidence | undefined): evidence is GraphEvidence =>
            evidence !== undefined,
        );
    },
  };
}

export const defaultGraphRetriever: GraphRetriever = createInMemoryGraphRetriever({
  nodes: [
    {
      id: "product-alpha",
      label: "Product Alpha",
      text: "Product Alpha includes analytics and workflow automation.",
    },
    {
      id: "alpha-price",
      label: "Product Alpha Price",
      text: "Product Alpha costs $20 per seat.",
    },
    {
      id: "competitor-x",
      label: "Competitor X",
      text: "Competitor X costs $25 per seat.",
    },
  ],
  edges: [
    { from: "product-alpha", to: "alpha-price", relation: "has_pricing" },
    { from: "product-alpha", to: "competitor-x", relation: "compared_with" },
  ],
});

export function createGraphRagSynthesisAgent(config: CodexOAuthRuntimeConfig): Agent {
  return new Agent({
    name: "GraphRagSynthesisAgent",
    model: config.backendModel,
    instructions:
      "Synthesize an answer using only the provided graph evidence. Explain relationships when they matter.",
  });
}

export function formatGraphEvidence(evidence: Array<GraphEvidence>): string {
  if (evidence.length === 0) {
    return "No graph evidence was found.";
  }

  return evidence
    .map(
      (item: GraphEvidence, index: number): string =>
        `[${index + 1}] ${item.source.label} --${item.relation}--> ${
          item.target.label
        }\nTarget evidence: ${item.target.text}`,
    )
    .join("\n\n");
}

export async function runOpenAiGraphRagSynthesis(
  options: RunGraphRagSynthesisOptions = {},
): Promise<GraphRagSynthesisResult> {
  const runtimeConfig: CodexOAuthRuntimeConfig = resolveCodexOAuthRuntimeConfig(options);
  const question: string = options.question ?? DEFAULT_QUESTION;
  const startNodeId: string = options.startNodeId ?? DEFAULT_START_NODE_ID;
  const graphRetriever: GraphRetriever =
    options.graphRetriever ?? defaultGraphRetriever;
  const runner: AgentRunner = resolveCodexOAuthRuntime({ runtimeConfig, runner: options.runner }).runner;

  const evidence: Array<GraphEvidence> = await graphRetriever.retrieve({
    question,
    startNodeId,
  });
  const agent: Agent = createGraphRagSynthesisAgent(runtimeConfig);
  const input: string = `Graph evidence:\n${formatGraphEvidence(
    evidence,
  )}\n\nQuestion:\n${question}`;
  const runResult: AgentRunResult = await runner.run(agent, input, {
    maxTurns: 1,
  });
  const answer: string = toTextOutput(runResult.finalOutput).trim();
  if (!answer) {
    throw new Error(`${agent.name} returned empty output.`);
  }

  return {
    question,
    startNodeId,
    evidence,
    answer,
    modelName: runtimeConfig.backendModel,
  };
}

if (isDirectModule(import.meta.url)) {
  runOpenAiGraphRagSynthesis()
    .then((result: GraphRagSynthesisResult): void => {
      console.log(JSON.stringify(result, null, 2));
    })
    .catch(reportCliError);
}

export type {
  AgentRunResult,
  AgentRunner,
  CodexOAuthRuntimeConfig,
};
