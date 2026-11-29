import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { buildSubgroup } from './subgroup.mjs';
import { buildFinish } from './finish.mjs';
import { buildSearch } from './sandwich.mjs';

const tables = buildSubgroup();
const { finish, solveSubgroup } = buildFinish();
const search = buildSearch(tables, finish);

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const cases = readdirSync(input)
  .sort()
  .map((id) => {
    const stickers = readFileSync(join(input, id, 'cube.txt'), 'utf8').trim();
    const cube = Cube.fromFacelets(stickers);
    if (!cube) throw new Error(`Invalid cube in ${id}`);
    let answer = cube.isSolved() ? [] : search(cube, 200_000, 16).answer;
    if (!answer) {
      const prefix = tables.reduce(cube);
      answer = [...prefix, ...solveSubgroup(cube.clone().apply(prefix))];
    }
    return { id, cube, stickers, answer };
  });

// Each cube first receives a short search. Share the remaining work across
// the longer solutions, carrying forward whatever the preceding cube saved.
const harder = cases
  .filter((item) => item.answer.length >= 18)
  .sort(
    (a, b) =>
      b.answer.length - a.answer.length || (a.stickers < b.stickers ? -1 : a.stickers > b.stickers ? 1 : 0),
  );
let work = 4_500_000;
for (const [index, item] of harder.entries()) {
  const share = Math.min(3_000_000, Math.floor(work / (harder.length - index)));
  const result = search(item.cube, share, 17, item.answer);
  item.answer = result.answer;
  work -= result.spent;
}
// Try a different four-turn reduction only on the remaining longer answers.
for (const item of cases) {
  if (item.answer.length < 17) continue;
  item.answer = search(item.cube, 40_000, item.answer.length - 1, item.answer, true).answer;
}
for (const { id, cube, answer } of cases) {
  if (!cube.clone().apply(answer).isSolved()) throw new Error(`Invalid solution for ${id}`);
  mkdirSync(join(output, id), { recursive: true });
  writeFileSync(join(output, id, 'solution.txt'), answer.map(moveName).join(' ') + '\n');
}
