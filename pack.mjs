import { execFileSync } from "node:child_process";
import { mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

// esbuild 0.28.0 and terser 5.47.1. The entry ships the complete solver.
// It builds all search tables from the cube's moves when it starts.
const sourceDir = dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) throw Error("Usage: node pack.mjs <output directory>");
const output = resolve(process.argv[2]);
if (output === sourceDir) throw Error("Choose a separate output directory");
const bundle = execFileSync(process.env.ESBUILD || "esbuild", [
  join(sourceDir, "main.ts"),
  "--bundle",
  "--format=cjs",
  "--platform=node",
  "--target=node22",
  "--minify",
]);
const minified = execFileSync(
  process.env.TERSER || "terser",
  [
    "--module",
    "--compress",
    "passes=3,sequences=false",
    "--mangle",
    "--mangle-props",
    "regex=/^(moves|coords|bound|items|min|coord|answer|spent)$/",
  ],
  { input: bundle },
);
const notice =
  "/* Copyright (c) 2013-2017 Petri Lehtinen <petri@digip.org>\nCopyright (c) 2018 Ludovic Fernandez. MIT, see LICENSE. */\n";
const compressed = brotliCompressSync(notice + minified, {
  params: {
    [constants.BROTLI_PARAM_QUALITY]: 11,
    [constants.BROTLI_PARAM_MODE]: 0,
    [constants.BROTLI_PARAM_LGWIN]: 22,
  },
});
// Both loader and archive live in the submitted Git tree and count toward its size.
const loader =
  "const code = require('zlib').brotliDecompressSync(require('fs').readFileSync(__dirname + '/solver.br'));\nFunction('require', code)(require);\n";
mkdirSync(output, { recursive: true });
writeFileSync(join(output, "solver.br"), compressed);
writeFileSync(join(output, "main.ts"), loader);
copyFileSync(join(sourceDir, "LICENSE"), join(output, "LICENSE"));
