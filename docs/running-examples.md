# Running Examples

The repository has two execution modes.

## Deterministic verification

Use this mode for portfolio review, CI, and local checks. It does not require live model access.

```bash
npm ci
npm run typecheck
npm test
python3 -m compileall -q 01-prompts-chaining 02-routing-patterns 03-paralleization 04-reflection 05-tool
```

The TypeScript specs inject fake runners, in-memory stores, search providers, vector stores, graph retrievers, and A2A clients. That keeps the workflow contract visible without depending on model quality, network timing, or paid credentials.

## Optional live execution

Copy `.env.example` to `.env` and fill only the variables needed for the example you are running.

```bash
cp .env.example .env
node --env-file=.env --experimental-strip-types ./13-human-in-the-loop/openai-human-review-escalation.ts
```

Live execution is intentionally secondary. The portfolio value comes from the pattern boundaries and tests, while live calls are a local experiment.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Optional provider key for examples that use a direct OpenAI-compatible API. |
| `GEMINI_API_KEY` | Optional Google model key for Google ADK experiments. |
| `GOOGLE_API_KEY` | Optional Google API key for examples that need Google services. |
| `CODEX_BIN` | Optional path to a local Codex executable for experimental live runner use. |
| `CODEX_AUTH_FILE` | Optional path to a local Codex auth file. Do not commit this file. |
| `CODEX_BACKEND_BASE_URL` | Optional backend URL for experimental Codex runner use. |
| `CODEX_BACKEND_MODEL` | Optional model name for experimental Codex runner use. |
| `CODEX_REQUEST_TIMEOUT_MS` | Optional request timeout override. |

Keep `.env` local. Only `.env.example` belongs in the public repository.
