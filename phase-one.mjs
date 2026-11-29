import { identity, multiply, faces, turns } from "./stickers.mjs";

export function phaseOne() {
  // Discover ranks and transition tables for corner twists, edge flips, and
  // the four middle-slice edge positions from single face turns.
  const indexers = [];
  const moves = [
    (c) => c.slice(0, 7).reduce((a, v) => a * 3 + (v % 3), 0),
    (c) => c.slice(8, 19).reduce((a, v) => a * 2 + (v % 2), 0),
    (c) => c.slice(8).reduce((a, v) => 2 * a + (v >= 32), 0),
  ].map((encode) => {
    const ranks = new Map(),
      queue = [],
      table = [];
    function index(c) {
      const v = encode(c);
      if (!ranks.has(v)) {
        ranks.set(v, queue.length);
        queue.push(c);
      }
      return ranks.get(v);
    }
    index(identity);
    for (const c of queue)
      for (const q of turns) table.push(index(multiply(c, q)));
    indexers.push((c) => ranks.get(encode(c)));
    return Uint16Array.from(table);
  });
  const coords = (c) => indexers.map((f) => f(c));
  // A plane reflection permutes faces and reverses the sense of a turn.
  const remap = [turns.map((_, m) => m)];
  for (const axes of ["042315", "312045", "015342", "021354"])
    remap.push(
      ...remap.map((row) =>
        row.map((m) => 3 * axes[Math.floor(m / 3)] + 2 - (m % 3)),
      ),
    );
  const undo = remap.map((p) =>
    remap.findIndex((q) => q.every((n, i) => p[n] === i)),
  );
  const tw = new Uint16Array(2187 * 16),
    stays = [],
    adjacent = [];
  // An edge orbit has one representative. Track every symmetry that fixes
  // it so equivalent twists receive the same distance in the BFS below.
  function build(size, step, fold) {
    const normalize = new Int32Array(size).fill(-1);
    const rows = [Array(16).fill(0)];
    normalize[0] = 0;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r],
        head = row[0];
      if (!fold) tw.set(row, head * 16);
      if (fold) stays.push(row.flatMap((v, k) => (v === head ? [k] : [])));
      for (let m = 0; m < 18; m++) {
        const key = step(head, m);
        if (normalize[key] < 0) {
          const id = rows.length,
            orbit = row.map((x, k) => step(x, remap[k][m]));
          if (fold)
            orbit.forEach((n, k) => {
              normalize[n] = id * 16 + undo[k];
            });
          else normalize[key] = id;
          rows.push(orbit);
        }
        if (fold) adjacent.push(normalize[key]);
      }
    }
    return normalize;
  }
  build(2187, (t, m) => moves[0][18 * t + m], false);
  const normalize = build(
    495 * 2048,
    (e, m) =>
      moves[2][(e >> 11) * 18 + m] * 2048 + moves[1][(e & 2047) * 18 + m],
    true,
  );
  const distance = new Uint8Array(stays.length * 2187).fill(10);
  distance[0] = 0;
  // Queue only depths zero through eight. Depth nine is recorded directly.
  const queue = new Uint32Array(1 << 24);
  let head = 0,
    tail = 1;
  while (head < tail) {
    const pos = queue[head++],
      d = distance[pos] + 1;
    const r = Math.floor(pos / 2187),
      t = pos % 2187;
    for (let m = 0; m < 18; m++) {
      const e = adjacent[r * 18 + m],
        rep = e >> 4,
        base = rep * 2187;
      const twist = tw[moves[0][t * 18 + m] * 16 + (e & 15)];
      if (distance[base + twist] !== 10) continue;
      for (const g of stays[rep]) {
        const dest = base + tw[twist * 16 + g];
        if (distance[dest] > d) {
          distance[dest] = d;
          if (d < 9) queue[tail++] = dest;
        }
      }
    }
  }
  function bound(t, f, s) {
    const e = normalize[s * 2048 + f];
    return distance[(e >> 4) * 2187 + tw[t * 16 + (e & 15)]];
  }

  return { moves, coords, bound };
}
