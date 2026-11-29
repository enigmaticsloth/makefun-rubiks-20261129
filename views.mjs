import { Cube, FACES } from './cube.mjs';

// Rotate the frame about the URF/DBL diagonal: U -> R -> F and D -> L -> B.
// Each face is also turned in its own plane to keep its row/column convention.
const nextFace = [1, 2, 0, 4, 5, 3];
const clockwiseTurns = [2, 1, 1, 0, 3, 1];
const stickerMap = Array.from({ length: 54 }, (_, index) => {
  const face = Math.floor(index / 9);
  let row = Math.floor((index % 9) / 3);
  let col = index % 3;
  for (let i = 0; i < clockwiseTurns[face]; i++) [row, col] = [col, 2 - row];
  return 9 * nextFace[face] + row * 3 + col;
});

export function rotate(cube) {
  const stickers = cube.toFacelets();
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[stickerMap[i]] = FACES[nextFace[FACES.indexOf(stickers[i])]];
  return Cube.fromFacelets(out.join(''));
}

export function inverse(cube) {
  const out = new Cube();
  for (let i = 0; i < 8; i++) {
    const piece = cube.cp[i];
    out.cp[piece] = i;
    out.co[piece] = (3 - cube.co[i]) % 3;
  }
  for (let i = 0; i < 12; i++) {
    const piece = cube.ep[i];
    out.ep[piece] = i;
    out.eo[piece] = cube.eo[i];
  }
  return out;
}

export function restoreMoves(moves, rotations, inverted) {
  const restored = moves.map(move => {
    let face = Math.floor(move / 3);
    for (let i = 0; i < rotations; i++) face = nextFace.indexOf(face);
    const power = move % 3;
    return 3 * face + (inverted ? 2 - power : power);
  });
  return inverted ? restored.reverse() : restored;
}
