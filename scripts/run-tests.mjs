// Bundles tests/*.test.ts(x) with esbuild (already installed with Convex) and
// runs them with Node's built-in test runner. No extra test framework.
import { build } from "esbuild";
import { readdirSync, rmSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const outdir = path.join(root, ".test-build");
rmSync(outdir, { recursive: true, force: true });
mkdirSync(outdir, { recursive: true });

const entries = readdirSync(path.join(root, "tests"))
  .filter((f) => /\.test\.tsx?$/.test(f))
  .map((f) => path.join(root, "tests", f));

await build({
  entryPoints: entries,
  outdir,
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  jsx: "automatic",
  // next/link needs the Next runtime; the tests only need a plain anchor.
  alias: { "next/link": path.join(root, "scripts/intake-preview/link-shim.tsx") },
  outExtension: { ".js": ".mjs" },
  logLevel: "warning",
});

const files = readdirSync(outdir).map((f) => path.join(outdir, f));
const run = spawnSync(process.execPath, ["--test", ...files], {
  cwd: root,
  stdio: "inherit",
});
process.exit(run.status ?? 1);
