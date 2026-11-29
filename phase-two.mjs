import {
  turns,
  corners,
  edges,
  identity,
  middle,
  legal,
  multiply,
} from "./stickers.mjs";
export const position = (cube) =>
  corners(cube).concat(edges(cube).map((p) => 8 + p));
export function phaseTwo() {
  const move = turns.map(position),
    advance = (p, m) => multiply(p, move[m]);
  const solutions = new Map();
  function signature(p) {
    let result = 0;
    for (let i = 0; i < 7; i++) result = result * 8 + (p[i] & 7);
    for (let i = 8; i < 15; i++) result = result * 8 + (p[i] & 7);
    for (let i = 16; i < 19; i++) result = result * 4 + (p[i] & 3);
    return result;
  }
  const choices = legal.map((moves) => middle.filter((m) => moves.includes(m)));
  function enumerate(p, depth, last, code) {
    if (!depth) {
      const k = signature(p);
      if (!solutions.has(k)) solutions.set(k, code);
    } else
      for (const m of choices[last])
        enumerate(
          advance(p, m),
          depth - 1,
          Math.floor(m / 3),
          code * 16 + middle.indexOf(m + 2 - 2 * (m % 3)) + 1,
        );
  }
  for (let i = 0; i <= 7; i++) enumerate(position(identity), i, 6, 0);
  function search(p, limit, last) {
    const code = solutions.get(signature(p));
    if (code !== undefined) {
      if (32 - Math.clz32(code) > limit * 4) return null;
      const tail = [];
      for (let n = code; n; n >>>= 4) tail.push(middle[(n & 15) - 1]);
      return tail;
    }
    if (limit <= 7) return null;
    let best = null;
    for (const m of choices[last]) {
      const left = best ? best.length - 2 : limit - 1;
      if (left < 7) break;
      const tail = search(advance(p, m), left, Math.floor(m / 3));
      if (tail) best = [m, ...tail];
    }
    return best;
  }
  function finish(p, path, n, limit) {
    for (let i = 0; i < n; i++) p = advance(p, path[i]);
    return search(p, limit, 6);
  }
  return finish;
}
