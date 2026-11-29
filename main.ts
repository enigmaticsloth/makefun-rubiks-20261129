import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse, faces } from "./stickers.mjs";
import { phaseOne } from "./phase-one.mjs";
import { phaseTwo } from "./phase-two.mjs";
import { buildSearch } from "./search.mjs";
const tables = phaseOne(),
  finish = phaseTwo(),
  search = buildSearch(tables, finish);
const moveName = (m) => faces[Math.floor(m / 3)] + ["", "2", "'"][m % 3];
const input = process.env.MAKEFUN_INPUT_DIR ?? "/input",
  output = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
let remaining = 6_500_000;
for (const id of readdirSync(input).sort()) {
  const cube = parse(
    readFileSync(input + "/" + id + "/cube.txt", "utf8").trim(),
  );
  const { answer, spent } = search(
    cube,
    Math.max(200_000, Math.min(3_200_000, remaining)),
  );
  remaining -= spent;
  const dir = output + "/" + id;
  mkdirSync(dir, { recursive: true });
  writeFileSync(dir + "/solution.txt", answer.map(moveName).join(" ") + "\n");
}
