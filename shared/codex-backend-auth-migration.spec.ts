import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { test } from "node:test";

const PUBLIC_DOCS: Array<string> = [
  "README.md",
  "docs/pattern-map.md",
  "docs/running-examples.md",
  "docs/publication-notes.md",
];

const SECRET_VALUE_PATTERNS: Array<RegExp> = [
  /sk-[A-Za-z0-9]/,
  /(?:TOKEN|SECRET|PASSWORD)=\S+/,
];

test("public portfolio docs describe reproducible checks and publication boundaries", async (): Promise<void> => {
  const combinedDocs: Array<string> = [];

  for (const filePath of PUBLIC_DOCS) {
    const source: string = await readFile(filePath, "utf8");
    combinedDocs.push(source);

    assert.doesNotMatch(source, /rsync/);
  }

  const combinedSource: string = combinedDocs.join("\n");
  assert.match(combinedSource, /npm run typecheck/);
  assert.match(combinedSource, /npm test/);
  assert.match(combinedSource, /original copyrighted book PDF/);
});

test("environment example keeps credentials placeholder-only", async (): Promise<void> => {
  const source: string = await readFile(".env.example", "utf8");

  for (const pattern of SECRET_VALUE_PATTERNS) {
    assert.doesNotMatch(source, pattern);
  }

  const envLines: Map<string, string> = new Map<string, string>(
    source
      .split("\n")
      .filter((line: string): boolean => line.includes("="))
      .map((line: string): [string, string] => {
        const [key = "", value = ""] = line.split("=", 2);
        return [key, value];
      }),
  );

  assert.equal(envLines.get("OPENAI_API_KEY"), "");
  assert.equal(envLines.get("GEMINI_API_KEY"), "");
  assert.equal(envLines.get("GOOGLE_API_KEY"), "");
});

test("repository root does not keep local source PDFs", async (): Promise<void> => {
  const rootEntries: Array<string> = await readdir(".");
  const pdfEntries: Array<string> = rootEntries.filter((entry: string): boolean =>
    entry.toLowerCase().endsWith(".pdf"),
  );

  assert.deepEqual(pdfEntries, []);
});

test("chapter 13 exposes a complete public human review example", async (): Promise<void> => {
  const files: Array<string> = await readdir("13-human-in-the-loop");
  const docs: Array<string> = await readdir(
    join("13-human-in-the-loop", "docs"),
  );

  assert.equal(files.includes("README.md"), true);
  assert.equal(files.includes("openai-human-review-escalation.ts"), true);
  assert.equal(files.includes("openai-human-review-escalation.spec.ts"), true);
  assert.equal(docs.includes("openai-human-review-escalation-explanation.md"), true);
});
