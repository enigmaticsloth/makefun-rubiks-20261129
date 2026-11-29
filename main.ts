import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { identity, multiply, turns, parse, faces } from "./stickers.mjs";
import { phaseOne } from "./phase-one.mjs";
import { phaseTwo } from "./phase-two.mjs";
import { buildSearch } from "./search.mjs";
const tables = phaseOne(),
  finish = phaseTwo(),
  search = buildSearch(tables, finish);
const apply = (c, path) => path.reduce((p, m) => multiply(p, turns[m]), c);
const solved = (c) => c.every((n, i) => n === i);
const moveName = (m) => faces[Math.floor(m / 3)] + ["", "2", "'"][m % 3];
const input = process.env.MAKEFUN_INPUT_DIR ?? "/input",
  output = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
const cases = readdirSync(input)
  .sort()
  .map((id) => {
    const cube = parse(
      readFileSync(join(input, id, "cube.txt"), "utf8").trim(),
    );
    let answer = solved(cube) ? [] : search(cube, 200_000, 16).answer;
    if (!answer) answer = search(cube, Infinity, 0, null, true).answer;
    return { id, cube, answer };
  });
let work = 4_500_000;
const hard = cases
  .filter((x) => x.answer.length >= 18)
  .sort((a, b) => b.answer.length - a.answer.length);
hard.forEach((x, i) => {
  const trial = search(
    x.cube,
    Math.min(3_000_000, Math.floor(work / (hard.length - i))),
    17,
    x.answer,
  );
  x.answer = trial.answer;
  work -= trial.spent;
});
for (const { id, cube, answer } of cases) {
  if (!solved(apply(cube, answer))) throw Error("Invalid solution");
  mkdirSync(join(output, id), { recursive: true });
  writeFileSync(
    join(output, id, "solution.txt"),
    answer.map(moveName).join(" ") + "\n",
  );
}
