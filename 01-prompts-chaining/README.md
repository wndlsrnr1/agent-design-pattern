# prompts-chaining workflows

## Setup

1. `.env.modules`에 다음을 채워주세요:
   - `API_KEY`
   - `BASE_URL`
   - `MODEL`

2. 종속성을 설치하세요:

```bash
npm install
```

## Verify

```bash
npm run typecheck
npm test
```

## Run each workflow directly

```bash
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/information-processing.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/complex-query-answering.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/data-extraction-transformation.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/content-generation.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/conversational-agent-state.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/code-generation-refinement.workflow.ts
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/multimodal-multistep-reasoning.workflow.ts
```

선택적 CLI input 예시:

```bash
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/information-processing.workflow.ts -- https://en.wikipedia.org/wiki/Artificial_intelligence
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/complex-query-answering.workflow.ts -- "What were the main causes of the stock market crash in 1929, and how did government policy respond?"
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/data-extraction-transformation.workflow.ts -- "Vendor: ACME, Amount Due: one thousand USD, Due Date: 2026-03-01"
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/content-generation.workflow.ts -- "agentic workflows for finance"
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/conversational-agent-state.workflow.ts -- "I need a meeting|With Mina and David|Tuesday 10AM"
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/code-generation-refinement.workflow.ts -- "Create a typed debounce function"
node --env-file=.env.modules --experimental-strip-types ./01-prompts-chaining/multimodal-multistep-reasoning.workflow.ts -- https://example.com/image.png
```
