// Builds a self-contained local page (intake-preview/index.html) with the
// new-case form, its checklist and a fictional draft. Open the file directly
// in a browser: no server, no account, no network.
import { build } from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";
import { mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "intake-preview");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const result = await build({
  entryPoints: [path.join(root, "scripts/intake-preview/main.tsx")],
  outfile: path.join(out, "preview.js"),
  bundle: true,
  platform: "browser",
  format: "iife",
  jsx: "automatic",
  alias: { "next/link": path.join(root, "scripts/intake-preview/link-shim.tsx") },
  define: { "process.env.NODE_ENV": '"production"' },
  metafile: true,
  logLevel: "warning",
});

// The sample must never be able to reach an account, a backend, a court
// system or a vendor.
const banned = Object.keys(result.metafile.inputs).filter(
  (f) =>
    /node_modules\/(convex|@clerk|posthog-js|stripe|resend|@anthropic-ai|pdf-lib|next)\//.test(f) ||
    /^(convex|src\/app)\//.test(f) ||
    /^src\/lib\/(anthropic|abcLegal|convexServer|email|lob|mifile|openaiShim|perplexity|posthog|posthogClient|stripe|pdf|docket)/.test(
      f,
    ),
);
if (banned.length) {
  console.error("Sample bundle pulled in backend code:\n" + banned.join("\n"));
  process.exit(1);
}
const js = readFileSync(path.join(out, "preview.js"), "utf8");
const reach = js.match(
  /\bfetch\s*\(|XMLHttpRequest|new WebSocket|sendBeacon|EventSource/g,
);
if (reach) {
  console.error(
    "Sample bundle contains network calls: " + [...new Set(reach)].join(", "),
  );
  process.exit(1);
}

const cssPath = path.join(root, "src/app/globals.css");
const css = await postcss([tailwind()]).process(readFileSync(cssPath, "utf8"), {
  from: cssPath,
  to: path.join(out, "preview.css"),
});
writeFileSync(path.join(out, "preview.css"), css.css);

writeFileSync(
  path.join(out, "index.html"),
  `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self' file:; style-src 'self' 'unsafe-inline' file:; img-src data:; connect-src 'none';">
<title>Filed: new-case checklist with a fictional draft (local preview)</title>
<link rel="stylesheet" href="preview.css">
</head>
<body class="antialiased">
<main class="min-h-screen bg-background text-foreground"><div id="root"></div></main>
<script src="preview.js"></script>
</body>
</html>
`,
);
console.log(
  `Built intake-preview/index.html (${Object.keys(result.metafile.inputs).length} modules, no backend or network code).`,
);
