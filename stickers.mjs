export const faces = "URFDLB",
  range = (n) => Array.from({ length: n }, (_, i) => i);
// The first eight slots hold corners; the last twelve hold edges. The
// quotient identifies the piece, the remainder its twist or flip.
const size = (i) => (i < 8 ? 3 : 2);
export const identity = range(20).map((i) => i * size(i));
export function multiply(a, b) {
  return b.map((v, i) => {
    const n = size(i),
      w = a[Math.floor(v / n)];
    return w - (w % n) + ((w + v) % n);
  });
}
export function inverse(c) {
  const a = [];
  c.forEach((v, i) => {
    const n = size(i);
    a[Math.floor(v / n)] = i * n + ((n - (v % n)) % n);
  });
  return a;
}
// Facelet indices in URFDLB order, grouped by cubie; each character stores
// one index plus 48. Centers are fixed and take no part in permutations.
const slots = `89D6BV0T_2];MJ?K\\HQeZSAc5:7C3U1^P@LIN[RdG<EYbW\`>`;
function groups(s) {
  let j = 0;
  return identity.map((_, i) =>
    Array.from(
      slots.slice(j, (j += size(i))),
      (c) => s[c.charCodeAt(0) - 48],
    ).join(""),
  );
}
const pieces = groups([...faces].map((c) => c.repeat(9)).join(""));
export function parse(s) {
  return groups(s).map((p, i) => {
    const j = pieces.findIndex(
      (q) => p.length === q.length && [...p].every((c) => q.includes(c)),
    );
    return size(i) * j + pieces[j].indexOf(p[0]);
  });
}
// U, D and a 120-degree whole-cube rotation, in the same twenty-slot
// representation. Conjugating the first two generates all six faces.
const [up, down, diagonal] = [
  "9036<?BEF@BDHJLNPRTV",
  "0369?BE<@BDFJLNHPRTV",
  "1;F>57D@QAWISEUMBFNJ",
].map((s) => Array.from(s, (c) => c.charCodeAt(0) - 48));
const undo = inverse(diagonal);
export const rotate = (c) => multiply(diagonal, multiply(c, undo));
export const turns = [up, down].flatMap((p) =>
  [p, rotate(p), rotate(rotate(p))].flatMap((q) => [
    q,
    multiply(q, q),
    inverse(q),
  ]),
);
export const middle = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
export const legal = range(7).map((last) =>
  range(18).filter(
    (m) =>
      last === 6 ||
      (Math.floor(m / 3) !== last && Math.floor(m / 3) !== last - 3),
  ),
);
export function restore(path, r, inv) {
  const ans = path.map((m) => {
    const f = Math.floor(m / 3);
    return (
      9 * Math.floor(f / 3) +
      3 * ((f + 3 - r) % 3) +
      (inv ? 2 - (m % 3) : m % 3)
    );
  });
  return inv ? ans.reverse() : ans;
}
export const position = (c) => c.map((v, i) => Math.floor(v / size(i)));
