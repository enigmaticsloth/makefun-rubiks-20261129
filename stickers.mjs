// Each of the 48 non-centre stickers is named by its cubie and its face.
// Face turns, frame changes and reflected frames all use the same permutation.
export const faces = "URFDLB";
const pieces =
  "URF UFL ULB UBR DFR DLF DBL DRB UR UF UL UB DR DF DL DB FR FL BL BR".split(
    " ",
  );
const offsets = pieces.map((_, i) => (i < 8 ? i * 3 : 24 + (i - 8) * 2));
const slots = [
  [8, 9, 20],
  [6, 18, 38],
  [0, 36, 47],
  [2, 45, 11],
  [29, 26, 15],
  [27, 44, 24],
  [33, 53, 42],
  [35, 17, 51],
  [5, 10],
  [7, 19],
  [3, 37],
  [1, 46],
  [32, 16],
  [28, 25],
  [30, 43],
  [34, 52],
  [23, 12],
  [21, 41],
  [50, 39],
  [48, 14],
];
function fromColors(groups) {
  return groups.flatMap((colors) => {
    const index = pieces.findIndex(
      (piece) =>
        piece.length === colors.length &&
        colors.every((c) => piece.includes(c)),
    );
    return colors.map((c) => offsets[index] + pieces[index].indexOf(c));
  });
}
export const parse = (text) =>
  fromColors(slots.map((slot) => slot.map((i) => text[i])));
export function frame(map, layer) {
  return fromColors(
    pieces.map((piece) =>
      [...piece].map((c) => (!layer || piece.includes(layer) ? map(c) : c)),
    ),
  );
}
export const identity = Array.from({ length: 48 }, (_, i) => i);
export const multiply = (a, b) => b.map((i) => a[i]);
export const inverse = (a) => identity.map((i) => a.indexOf(i));
export const turns = [...faces].flatMap((face, f) => {
  const ring = ["FRBL", "UFDB", "ULDR"][f % 3];
  const quarter = frame(
    (c) =>
      ring.includes(c) ? ring[(ring.indexOf(c) + (f < 3 ? 1 : 3)) % 4] : c,
    face,
  );
  return [quarter, multiply(quarter, quarter), inverse(quarter)];
});
export const rotation = [1, 2, 0, 4, 5, 3];
const diagonal = frame((c) => faces[rotation[faces.indexOf(c)]]);
const undoDiagonal = inverse(diagonal);
export const rotate = (cube) =>
  multiply(diagonal, multiply(cube, undoDiagonal));
export function restore(path, rotationCount, inverted) {
  const out = path.map((m) => {
    let f = Math.floor(m / 3);
    for (let i = 0; i < rotationCount; i++) f = rotation.indexOf(f);
    return 3 * f + (inverted ? 2 - (m % 3) : m % 3);
  });
  return inverted ? out.reverse() : out;
}
// For each target position, recover the cubie it contains.
export const corners = (cube) =>
  Array.from({ length: 8 }, (_, i) => Math.floor(cube[i * 3] / 3));
export const edges = (cube) =>
  Array.from({ length: 12 }, (_, i) => Math.floor((cube[24 + i * 2] - 24) / 2));
export const legal = Array.from({ length: 7 }, (_, last) =>
  turns
    .map((_, m) => m)
    .filter(
      (m) =>
        last === 6 ||
        (Math.floor(m / 3) !== last && Math.floor(m / 3) !== last - 3),
    ),
);
export const middle = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
