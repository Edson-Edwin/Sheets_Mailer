import { build } from "esbuild";
await build({
  entryPoints: ["src/workers/spreadsheet.worker.ts"],
  outfile: "public/spreadsheet-worker.js",
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2020",
  minify: true,
  legalComments: "eof",
});
console.log("Spreadsheet worker bundled.");
