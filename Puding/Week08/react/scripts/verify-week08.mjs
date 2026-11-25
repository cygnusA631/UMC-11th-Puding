import { build } from "vite";
import { mkdir, writeFile, rm } from "node:fs/promises";
const storage = new Map();
globalThis.localStorage = {
  getItem: (key) => storage.get(key) ?? null,
  setItem: (key, value) => storage.set(key, value),
  removeItem: (key) => storage.delete(key),
};
const out = new URL("../.test-output/", import.meta.url);
try {
  const result = await build({ configFile: false, logLevel: "error", build: {
    ssr: "scripts/test-suite.ts", write: false, minify: false,
  } });
  const chunk = result.output.find((item) => item.type === "chunk" && item.isEntry);
  await mkdir(out, { recursive: true });
  await writeFile(new URL("suite.mjs", out), chunk.code);
  const { runTests } = await import(new URL("suite.mjs", out));
  const report = await runTests();
  await writeFile(new URL("../../results/automated-checks.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
  console.log(`${report.checks.length} checks passed (in-process mocked HTTP, not live-server/browser verification).`);
} finally { await rm(out, { recursive: true, force: true }); }
