import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { brotliCompressSync, constants } from "node:zlib";

// Build with esbuild 0.28.0 and terser 5.47.1. All executable bytes,
// including the decoder, go in main.ts; only the MIT license sits beside it.
const directory = dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) throw Error("Usage: node pack.mjs <output-directory>");
const destination = resolve(process.argv[2]);
if (destination === directory)
  throw Error("Select a separate output directory");
const bundle = execFileSync(process.env.ESBUILD || "esbuild", [
  join(directory, "main.ts"),
  "--bundle",
  "--platform=node",
  "--target=node22",
  "--format=cjs",
]);
const minified = execFileSync(
  process.env.TERSER || "terser",
  [
    "--module",
    "--compress",
    "passes=3",
    "--mangle",
    "--mangle-props",
    "regex=/^(moves|coords|bound|reduce|finish|fallback|encode|decode|size|t|f|s|lower|rotation|inverted|entries|initial|tail|answer|spent|stickers|cube|id)$/",
  ],
  { input: bundle },
);
const notice =
  "/* Copyright (c) 2013-2017 Petri Lehtinen <petri@digip.org>\nCopyright (c) 2018 Ludovic Fernandez. MIT, see LICENSE. */\n";
const source = notice + minified;
const candidates = [0, 1].map((mode) =>
  brotliCompressSync(source, {
    params: {
      [constants.BROTLI_PARAM_QUALITY]: 11,
      [constants.BROTLI_PARAM_MODE]: mode,
    },
  }),
);
const compressed = candidates.reduce((a, b) => (a.length <= b.length ? a : b));

// Encode seven bits per ASCII character. For a reserved character followed
// by another digit, a single two-byte UTF-8 character represents both digits.
const reserved = [0, 10, 13, 39, 92];
const digits = [];
let value = 0;
let width = 0;
for (const byte of compressed) {
  value = (value << 8) | byte;
  width += 8;
  while (width >= 7) digits.push((value >> (width -= 7)) & 127);
}
if (width) digits.push((value << (7 - width)) & 127);
let literal = "";
for (let i = 0; i < digits.length; i++) {
  const digit = digits[i];
  const index = reserved.indexOf(digit);
  if (index < 0) literal += String.fromCharCode(digit);
  else if (i + 1 === digits.length)
    literal += "\\x" + digit.toString(16).padStart(2, "0");
  else literal += String.fromCharCode((index + 2) * 128 + digits[++i]);
}
const decoder =
  "let a=[],v=0,n=0;function p(x){v=v<<7|x;n+=7;if(n>=8)a.push(v>>(n-=8)&255)}for(let c of '" +
  literal +
  "'){let x=c.charCodeAt(0);if(x>127){p([0,10,13,39,92][(x>>7)-2]);x&=127}p(x)}";
const unpacked = Function(decoder + "return Buffer.from(a)")();
if (!unpacked.equals(compressed))
  throw Error("Packed source failed its round trip");
const entry =
  decoder +
  "Function('require',require('node:zlib').brotliDecompressSync(Buffer.from(a)))(require)\n";
mkdirSync(destination, { recursive: true });
writeFileSync(join(destination, "main.ts"), entry);
copyFileSync(join(directory, "LICENSE"), join(destination, "LICENSE"));
