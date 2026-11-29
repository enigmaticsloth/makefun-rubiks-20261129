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
  "--minify-syntax",
]);
const minified = execFileSync(
  process.env.TERSER || "terser",
  [
    "--module",
    "--compress",
    "passes=3",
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
    [constants.BROTLI_PARAM_LGWIN]: 14,
  },
});
const reserved = [0, 10, 13, 39, 92];
const alphabet = Array.from({ length: 128 }, (_, i) => i).filter(
  (i) => !reserved.includes(i),
);
// The leading hexadecimal digit preserves leading zero bytes. Base 123
// omits characters that would terminate or escape a JS single-quoted string.
let number = BigInt("0x1" + compressed.toString("hex"));
const digits = [];
while (number) {
  digits.push(String.fromCharCode(alphabet[Number(number % 123n)]));
  number /= 123n;
}
const literal = digits.reverse().join("");
const decoder =
  "let n=0n;for(let c of '" +
  literal +
  "'){let x=c.charCodeAt(0);n=123n*n+BigInt(x-1-(x>10)-(x>13)-(x>39)-(x>92))}";
const bytes = "Buffer.from(n.toString(16).slice(1),'hex')";
const check = Function(decoder + "return " + bytes)();
if (!check.equals(compressed)) throw Error("Invalid JS literal encoding");
const entry =
  decoder +
  "Function('require',require('node:zlib').brotliDecompressSync(" +
  bytes +
  "))(require)\n";
mkdirSync(output, { recursive: true });
writeFileSync(join(output, "main.ts"), entry);
copyFileSync(join(sourceDir, "LICENSE"), join(output, "LICENSE"));
