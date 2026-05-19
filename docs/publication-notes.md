# Publication Notes

This repository is prepared as a clean public portfolio snapshot.

## Included

- Chapter folders `01` through `21`.
- Representative TypeScript/Python examples.
- Pattern explanations, study questions, and deterministic tests.
- Shared runtime seams that let tests replace live model calls.
- `.env.example` with placeholder-only configuration.

## Excluded

- Previous Git history and remotes.
- Local secret files and API keys.
- Dependency directories and build artifacts.
- Local agent workspace directories and editor state.
- Generated images and temporary experiment outputs.
- The original copyrighted book PDF.

The study source is referenced by link rather than copied into the repository: [Agentic Design Patterns, Springer](https://link.springer.com/book/10.1007/978-3-032-01402-3).

## Secret handling

If a real API key was ever pushed to a remote repository, cleaning the working tree is not enough. Revoke or rotate that key, then remove sensitive data from the remote history following the hosting provider’s guidance.

Useful references:

- [GitHub ignoring files](https://docs.github.com/en/get-started/git-basics/ignoring-files)
- [GitHub removing sensitive data](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository)

## Verification before publishing

```bash
npm ci
npm run typecheck
npm test
python3 -m compileall -q 01-prompts-chaining 02-routing-patterns 03-paralleization 04-reflection 05-tool
```

After those checks, run a final scan for secret-looking values and local-only artifacts before creating the clean initial commit.
