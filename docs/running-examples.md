# Running Examples

이 repository는 두 가지 실행 모드를 가지고 있습니다.

## Deterministic verification

이 모드는 portfolio 리뷰, CI, 그리고 로컬 확인을 위해 사용하세요. 라이브 model 접근이 필요하지 않습니다.

```bash
npm ci
npm run typecheck
npm test
python3 -m compileall -q 01-prompts-chaining 02-routing-patterns 03-paralleization 04-reflection 05-tool
```

TypeScript specs는 fake runners, in-memory 저장소, search providers, vector stores, graph retrievers, 그리고 A2A clients를 주입합니다. 이를 통해 모델 품질, 네트워크 타이밍, 유료 자격 증명에 의존하지 않고도 workflow contract를 명확하게 유지할 수 있습니다.

## Optional live execution

`.env.example`을 `.env`로 복사하고, 실행하려는 예제에 필요한 변수만 채우세요.

```bash
cp .env.example .env
node --env-file=.env --experimental-strip-types ./13-human-in-the-loop/openai-human-review-escalation.ts
```

라이브 실행은 의도적으로 부차적입니다. Portfolio의 가치는 pattern boundaries와 테스트에서 오며, 라이브 호출은 로컬 실험일 뿐입니다.

## Environment variables

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | OpenAI 호환 API를 직접 사용하는 예제를 위한 선택적 provider 키입니다. |
| `GEMINI_API_KEY` | Google ADK 실험을 위한 선택적 Google 모델 키입니다. |
| `GOOGLE_API_KEY` | Google 서비스가 필요한 예제를 위한 선택적 Google API 키입니다. |
| `CODEX_BIN` | 실험적인 라이브 runner 사용을 위한 로컬 Codex 실행 파일의 선택적 경로입니다. |
| `CODEX_AUTH_FILE` | 로컬 Codex 인증 파일의 선택적 경로입니다. 이 파일을 커밋하지 마세요. |
| `CODEX_BACKEND_BASE_URL` | 실험적인 Codex runner 사용을 위한 선택적 backend URL입니다. |
| `CODEX_BACKEND_MODEL` | 실험적인 Codex runner 사용을 위한 선택적 모델 이름입니다. |
| `CODEX_REQUEST_TIMEOUT_MS` | 선택적 요청 timeout 오버라이드입니다. |

`.env`는 로컬에 유지하세요. `.env.example`만 공개 repository에 포함되어야 합니다.
