import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { buildSubgroup } from './subgroup.mjs';
import { buildFinish } from './finish.mjs';
import { buildSearch } from './sandwich.mjs';

const tables = buildSubgroup();
const { finish, solveSubgroup } = buildFinish();
const search = buildSearch(tables, finish);
function shortestFound(cube) {
  if (cube.isSolved()) return [];
  // Work limits are per instance so the output is independent of CPU speed.
  const short = search(cube, 16, 3_000_000);
  if (short) return short;
  const prefix = tables.reduce(cube);
  return [...prefix, ...solveSubgroup(cube.clone().apply(prefix))];
}

const input = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
for (const id of readdirSync(input).sort()) {
  const cube = Cube.fromFacelets(readFileSync(join(input, id, 'cube.txt'), 'utf8').trim());
  if (!cube) throw new Error(`Invalid cube in ${id}`);
  const answer = shortestFound(cube);
  if (!answer || !cube.clone().apply(answer).isSolved()) throw new Error(`No verified solution for ${id}`);
  mkdirSync(join(output, id), { recursive: true });
  writeFileSync(join(output, id, 'solution.txt'), answer.map(moveName).join(' ') + '\n');
}
