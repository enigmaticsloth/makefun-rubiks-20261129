// Store the shortest undo sequence for each subgroup state within seven moves.
// Each coordinate tracks the positions of four named pieces, four bits apiece.
import { BASIC } from './cube.mjs';

export const middleMoves = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
export const inMiddle = new Set(middleMoves);
const span = 18;
const pack = (a, b, c, d) => a | (b << 4) | (c << 8) | (d << 12);

function buildMoves(n, name) {
  const turns = BASIC.map((c) => c[name].map((_, i) => c[name].indexOf(i)));
  const table = new Uint16Array(65536 * span);
  for (let a = 0; a < n; a++)
    for (let b = 0; b < n; b++)
      for (let c = 0; c < n; c++)
        for (let d = 0; d < n; d++) {
          if (a === b || a === c || a === d || b === c || b === d || c === d) continue;
          const base = pack(a, b, c, d) * span;
          for (let face = 0; face < 6; face++) {
            const turn = turns[face];
            let w = a,
              x = b,
              y = c,
              z = d;
            for (let p = 0; p < 3; p++) {
              w = turn[w];
              x = turn[x];
              y = turn[y];
              z = turn[z];
              table[base + face * 3 + p] = pack(w, x, y, z);
            }
          }
        }
  return table;
}

function orderedPositions(perm, start) {
  return pack(perm.indexOf(start), perm.indexOf(start + 1), perm.indexOf(start + 2), perm.indexOf(start + 3));
}

export function finishCoords(cube) {
  return [
    orderedPositions(cube.cp, 0),
    orderedPositions(cube.cp, 4),
    orderedPositions(cube.ep, 0),
    orderedPositions(cube.ep, 4),
    orderedPositions(cube.ep, 8),
  ];
}

export function buildFinish() {
  const corners = buildMoves(8, 'cp'),
    edges = buildMoves(12, 'ep');
  const subset = new Uint16Array(65536),
    order = new Uint8Array(65536);
  let group = 0;
  for (let a = 0; a < 12; a++)
    for (let b = 0; b < a; b++)
      for (let c = 0; c < b; c++)
        for (let d = 0; d < c; d++) {
          const pieces = [d, c, b, a];
          let k = 0;
          for (const i of pieces)
            for (const j of pieces)
              for (const l of pieces) {
                if (i === j || i === l || j === l) continue;
                const other = a + b + c + d - i - j - l;
                const pos = pack(i, j, l, other);
                subset[pos] = group * 24 + k;
                order[pos] = k++;
              }
          group++;
        }
  // Counts for depth seven fit comfortably below half the hash table capacity.
  const capacity = 1 << 21;
  const low = new Uint32Array(capacity),
    high = new Uint8Array(capacity);
  const undo = new Uint32Array(capacity);
  function index(c0, c1, e0, e1, e2, insert) {
    const key = ((subset[c0] * 24 + order[c1]) * 40320 + subset[e0] * 24 + order[e1]) * 24 + order[e2];
    const lo = key >>> 0,
      hi = Math.floor(key / 4294967296) + 1;
    let hash = lo ^ Math.imul(hi, 0x85ebca6b);
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
    let slot = (hash ^ (hash >>> 15)) & (capacity - 1);
    while (high[slot] && (high[slot] !== hi || low[slot] !== lo)) slot = (slot + 1) & (capacity - 1);
    if (!high[slot]) {
      if (!insert) return -1;
      low[slot] = lo;
      high[slot] = hi;
    }
    return slot;
  }
  function fill(c0, c1, e0, e1, e2, left, last, code) {
    if (!left) {
      const slot = index(c0, c1, e0, e1, e2, true);
      if (!undo[slot]) undo[slot] = code;
      return;
    }
    for (let k = 0; k < 10; k++) {
      const m = middleMoves[k],
        face = Math.floor(m / 3);
      if (face === last || face === last - 3) continue;
      const inv = m - (m % 3) + 2 - (m % 3);
      fill(
        corners[c0 * span + m],
        corners[c1 * span + m],
        edges[e0 * span + m],
        edges[e1 * span + m],
        edges[e2 * span + m],
        left - 1,
        face,
        code * 16 + middleMoves.indexOf(inv) + 1,
      );
    }
  }
  const start = [pack(0, 1, 2, 3), pack(4, 5, 6, 7), pack(0, 1, 2, 3), pack(4, 5, 6, 7), pack(8, 9, 10, 11)];
  for (let d = 0; d <= 7; d++) fill(...start, d, -1, 0);
  // Identity can also be reached by a nonempty sequence.
  undo[index(...start, false)] = 0;

  function lookup(c0, c1, e0, e1, e2, remaining) {
    const slot = index(c0, c1, e0, e1, e2, false);
    if (slot < 0) return null;
    let code = undo[slot];
    const length = Math.ceil((32 - Math.clz32(code)) / 4);
    if (length > remaining) return null;
    const moves = [];
    while (code) {
      moves.push(middleMoves[(code & 15) - 1]);
      code >>>= 4;
    }
    return moves;
  }
  // The full permutation bounds are needed only if the bounded search fails.
  function permutationDistances(moves) {
    const distance = new Uint8Array(40320).fill(255);
    const queue = [start[0] | (start[1] << 16)];
    const rank = (a, b) => subset[a] * 24 + order[b];
    distance[rank(start[0], start[1])] = 0;
    for (let i = 0; i < queue.length; i++) {
      const a = queue[i] & 65535,
        b = queue[i] >>> 16;
      const nextDepth = distance[rank(a, b)] + 1;
      for (const move of middleMoves) {
        const x = moves[a * span + move],
          y = moves[b * span + move];
        const dest = rank(x, y);
        if (distance[dest] !== 255) continue;
        distance[dest] = nextDepth;
        queue.push(x | (y << 16));
      }
    }
    return distance;
  }

  let cornerDistance, edgeDistance;
  function search(c0, c1, e0, e1, e2, remaining, last, full = false) {
    if (
      full &&
      (cornerDistance[subset[c0] * 24 + order[c1]] > remaining ||
        edgeDistance[subset[e0] * 24 + order[e1]] > remaining)
    )
      return null;
    const exact = lookup(c0, c1, e0, e1, e2, remaining);
    if (exact || remaining <= 7) return exact;
    let best = null;
    for (const m of middleMoves) {
      const face = Math.floor(m / 3);
      if (face === last || face === last - 3) continue;
      const limit = best ? best.length - 2 : remaining - 1;
      if (limit < 7) break;
      const tail = search(
        corners[c0 * span + m],
        corners[c1 * span + m],
        edges[e0 * span + m],
        edges[e1 * span + m],
        edges[e2 * span + m],
        limit,
        face,
        full,
      );
      if (tail) {
        best = [m, ...tail];
        if (full) return best;
      }
    }
    return best;
  }
  function finish(start, path, length, remaining) {
    let [c0, c1, e0, e1, e2] = start;
    for (let i = 0; i < length; i++) {
      const m = path[i];
      c0 = corners[c0 * span + m];
      c1 = corners[c1 * span + m];
      e0 = edges[e0 * span + m];
      e1 = edges[e1 * span + m];
      e2 = edges[e2 * span + m];
    }
    return search(c0, c1, e0, e1, e2, Math.min(remaining, 10), -1);
  }

  function solveSubgroup(cube) {
    cornerDistance ??= permutationDistances(corners);
    edgeDistance ??= permutationDistances(edges);
    const position = finishCoords(cube);
    for (let depth = 7; depth <= 18; depth++) {
      const solution = search(...position, depth, -1, true);
      if (solution) return solution;
    }
    throw new Error('Invalid subgroup position');
  }
  return { finish, solveSubgroup };
}
