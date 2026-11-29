import { turns, position, identity, middle, legal } from "./stickers.mjs";
export { position };
export function phaseTwo() {
  // Generate fixed, local permutation kernels once from the six face turns.
  const move = turns.map((t) =>
      Function("p", "return [" + position(t).map((i) => "p[" + i + "]") + "]"),
    ),
    advance = (p, m) => move[m](p);
  const solutions = new Map();
  // Seven corners, seven outer edges and three slice edges determine a subgroup state.
  // The resulting 48-bit integer is exact in a JavaScript Number.
  let expr = "0";
  for (let i = 0; i < 19; i++)
    if ((i & 7) !== 7) {
      const base = i < 16 ? 8 : 4;
      expr = "(" + expr + "*" + base + "+(p[" + i + "]&" + (base - 1) + "))";
    }
  const signature = Function("p", "return " + expr);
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
  function finish(p, path, limit) {
    return search(path.reduce(advance, p), limit, 6);
  }
  return finish;
}
