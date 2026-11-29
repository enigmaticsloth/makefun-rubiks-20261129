import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { solve } from './twophase.mjs';
import { inverse, rotate, restoreMoves } from './views.mjs';

function shortestFound(cube) {
  // Keep the house policy's answer as an incumbent before spending extra nodes.
  let best = solve(cube, { maxLength: 22, first: true }).moves;
  for (const inverted of [false, true]) {
    let view = inverted ? inverse(cube) : cube;
    for (let rotation = 0; rotation < 3; rotation++) {
      if (best?.length === 0) return best;
      const maxLength = best ? best.length - 1 : 22;
      const { moves } = solve(view, { maxLength, nodes: 1_600_000 });
      if (moves) best = restoreMoves(moves, rotation, inverted);
      if (rotation < 2) view = rotate(view);
    }
  }
  return best;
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
