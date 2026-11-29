import { identity, multiply, faces, turns, edges } from "./stickers.mjs";

export function phaseOne() {
  function orientation(c, offset, length, base) {
    let value = 0;
    for (let i = length - 2; i >= 0; i--)
      value = value * base + (c[offset + i * base] % base);
    return value;
  }
  const masks = new Map();
  function slice(c) {
    const mask = edges(c).reduce((a, b, i) => a | ((b >= 8) << i), 0);
    if (!masks.has(mask)) masks.set(mask, masks.size);
    return masks.get(mask);
  }
  const encode = [
    (c) => orientation(c, 0, 8, 3),
    (c) => orientation(c, 24, 12, 2),
    slice,
  ];
  const coords = (c) => encode.map((f) => f(c));
  const moves = encode.map((coordinate, j) => {
    const table = new Uint16Array([2187, 2048, 495][j] * 18);
    const seen = new Set([coordinate(identity)]),
      queue = [identity];
    for (const p of queue) {
      const row = coordinate(p) * 18;
      turns.forEach((turn, m) => {
        const q = multiply(p, turn),
          n = coordinate(q);
        table[row + m] = n;
        if (!seen.has(n)) {
          seen.add(n);
          queue.push(q);
        }
      });
    }
    return table;
  });
  // A symmetry preserves the solved state. Walk a parent edge under each
  // transformed move to obtain all symmetry images of its child.
  const remap = Array.from({ length: 16 }, (_, sym) =>
    turns.map((_, m) => {
      const names = "RLUDFB",
        i = names.indexOf(faces[Math.floor(m / 3)]),
        axis = i >> 1;
      const a = sym & 8 && axis !== 1 ? 2 - axis : axis;
      const face = faces.indexOf(
        names[2 * a + ((i & 1) ^ ((sym >> axis) & 1))],
      );
      const odd = (sym ^ (sym >> 1) ^ (sym >> 2) ^ (sym >> 3)) & 1;
      return 3 * face + (odd ? 2 - (m % 3) : m % 3);
    }),
  );
  const undo = remap.map((p) =>
    remap.findIndex((q) => q.every((n, i) => p[n] === i)),
  );
  const tw = new Uint16Array(2187 * 16),
    normalize = new Int32Array(495 * 2048).fill(-1),
    stays = [],
    adjacent = [];
  function build(step, fold) {
    const rows = [Array(16).fill(0)],
      seen = new Set([0]);
    normalize[0] = 0;
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r],
        head = row[0];
      if (!fold) tw.set(row, head * 16);
      if (fold)
        stays.push(
          row.reduce((mask, v, k) => mask | ((v === head && k !== 0) << k), 0),
        );
      for (let m = 0; m < 18; m++) {
        const key = step(head, m);
        if (fold ? normalize[key] < 0 : !seen.has(key)) {
          const id = rows.length,
            orbit = row.map((x, k) => step(x, remap[k][m]));
          if (fold)
            orbit.forEach((n, k) => {
              normalize[n] = id * 16 + undo[k];
            });
          else seen.add(key);
          rows.push(orbit);
        }
        if (fold) adjacent.push(normalize[key]);
      }
    }
  }
  build((t, m) => moves[0][18 * t + m], false);
  build(
    (e, m) =>
      moves[2][(e >> 11) * 18 + m] * 2048 + moves[1][(e & 2047) * 18 + m],
    true,
  );
  const distance = new Uint8Array(stays.length * 2187).fill(10);
  distance[0] = 0;
  const queue = new Uint32Array(1 << 24);
  let head = 0,
    tail = 1;
  for (let d = 1; d <= 9; d++) {
    const end = tail;
    while (head < end) {
      const pos = queue[head++];
      const r = Math.floor(pos / 2187),
        t = pos % 2187;
      for (let m = 0; m < 18; m++) {
        const e = adjacent[r * 18 + m],
          rep = e >> 4,
          base = rep * 2187;
        const twist = tw[moves[0][t * 18 + m] * 16 + (e & 15)];
        if (distance[base + twist] !== 10) continue;
        distance[base + twist] = d;
        if (d < 9) queue[tail++] = base + twist;
        let bits = stays[rep];
        while (bits) {
          const low = bits & -bits;
          bits ^= low;
          const dest = base + tw[twist * 16 + 31 - Math.clz32(low)];
          if (distance[dest] === 10) {
            distance[dest] = d;
            if (d < 9) queue[tail++] = dest;
          }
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
