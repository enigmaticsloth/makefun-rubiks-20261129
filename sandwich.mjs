import { Cube } from './cube.mjs';
import { finishCoords, inMiddle } from './finish.mjs';
import { rotate, inverse, restoreMoves } from './views.mjs';

const next = Array.from({ length: 7 }, (_, last) =>
  Array.from({ length: 18 }, (_, m) => m).filter(
    (m) => last === 6 || (Math.floor(m / 3) !== last && Math.floor(m / 3) !== last - 3),
  ),
);

function makeTails(maxDepth) {
  const levels = Array.from({ length: maxDepth + 1 }, () => []);
  function grow(cube, moves, last) {
    levels[moves.length].push({ cube, moves });
    if (moves.length === maxDepth) return;
    for (const m of next[last]) {
      if (!moves.length && inMiddle.has(m)) continue;
      grow(cube.clone().turn(m), [...moves, m], Math.floor(m / 3));
    }
  }
  grow(new Cube(), [], 6);
  return levels;
}

// Cache all legal five-turn approaches to the subgroup. Reversing paths
// generated from the identity gives suffixes shared by the whole left coset.
function buildApproaches(tables, length) {
  const { twistMove, flipMove, sliceMove } = tables;
  const map = new Map();
  function grow(t, f, s, depth, last, code) {
    if (depth === length) {
      const key = (t * 2048 + f) * 495 + s;
      const choices = map.get(key);
      if (choices) choices.push(code);
      else map.set(key, [code]);
      return;
    }
    for (let m = 0; m < 18; m++) {
      const face = Math.floor(m / 3);
      if (face === last || (last >= 0 && face === last + 3) || (!depth && inMiddle.has(m))) continue;
      const undo = m - (m % 3) + 2 - (m % 3);
      grow(
        twistMove[t * 18 + m],
        flipMove[f * 18 + m],
        sliceMove[s * 18 + m],
        depth + 1,
        face,
        code * 32 + undo + 1,
      );
    }
  }
  grow(0, 0, 0, 0, -1, 0);
  return map;
}

// If P * cube * Q is in the subgroup and M solves that position, then
// Q M P solves the original cube. All prefixes with the same orientation
// and slice placement share the same reductions Q.
export function buildSearch(tables, finish) {
  const tails = makeTails(4);
  // Equivalent premoves remain in the same left coset after multiplying
  // by any input cube. Group them once and expand their members lazily.
  const longTails = new Map();
  for (const tail of tails[4]) {
    const [t, f, s] = tables.coords(tail.cube);
    const key = (t * 2048 + f) * 495 + s;
    if (!longTails.has(key)) longTails.set(key, []);
    longTails.get(key).push(tail);
  }
  const approachLength = 5,
    approaches = buildApproaches(tables, approachLength);
  const { coords, bound, twistMove, flipMove, sliceMove } = tables;
  return function solveSandwich(cube, budget, targetLength, incumbent = null, extended = false) {
    let answer = incumbent,
      bestLength = incumbent?.length ?? 24,
      spent = 0;
    const path = new Uint8Array(24);
    const levels = tails.map(() => []);
    for (const inverted of [false, true]) {
      let view = inverted ? inverse(cube) : cube;
      for (let rotation = 0; rotation < 3; rotation++) {
        if (extended) {
          for (const variants of longTails.values()) {
            const root = variants[0].cube.clone().cornerMultiply(view).edgeMultiply(view);
            const [t, f, s] = coords(root);
            levels[4].push({ t, f, s, lower: bound(t, f, s), rotation, inverted, view, variants });
          }
        }
        for (let n = 0; !extended && n < 4; n++) {
          const groups = new Map();
          for (const tail of tails[n]) {
            const root = tail.cube.clone().cornerMultiply(view).edgeMultiply(view);
            const [t, f, s] = coords(root);
            const key = (t * 2048 + f) * 495 + s;
            let group = groups.get(key);
            if (!group) {
              group = { t, f, s, lower: bound(t, f, s), rotation, inverted, entries: [] };
              groups.set(key, group);
              levels[n].push(group);
            }
            group.entries.push({ initial: finishCoords(root), tail: tail.moves });
          }
        }
        if (rotation < 2) view = rotate(view);
      }
    }
    function complete(group, depth, wave) {
      group.entries ??= group.variants.map((tail) => ({
        initial: finishCoords(tail.cube.clone().cornerMultiply(group.view).edgeMultiply(group.view)),
        tail: tail.moves,
      }));
      for (const { initial, tail } of group.entries) {
        const middle = finish(initial, path, depth, bestLength - wave - 1);
        if (middle) {
          answer = restoreMoves(
            [...path.subarray(0, depth), ...middle, ...tail],
            group.rotation,
            group.inverted,
          );
          bestLength = answer.length;
        }
      }
    }
    function visit(group, t, f, s, depth, left, last, wave) {
      if (!left) {
        complete(group, depth, wave);
        return;
      }
      if (left === approachLength) {
        const choices = approaches.get((t * 2048 + f) * 495 + s);
        if (!choices) return;
        for (let code of choices) {
          const face = Math.floor(((code & 31) - 1) / 3);
          if (last !== 6 && (face === last || face === last - 3)) continue;
          for (let i = depth; i < depth + left; i++) {
            path[i] = (code & 31) - 1;
            code >>>= 5;
          }
          complete(group, depth + left, wave);
        }
        return;
      }
      spent++;
      const remaining = left - 1;
      for (const m of next[last]) {
        if (!remaining && inMiddle.has(m)) continue;
        const nt = twistMove[t * 18 + m],
          nf = flipMove[f * 18 + m],
          ns = sliceMove[s * 18 + m];
        if (bound(nt, nf, ns) > remaining) continue;
        path[depth] = m;
        visit(group, nt, nf, ns, depth + 1, remaining, Math.floor(m / 3), wave);
        if (spent >= budget || bestLength <= targetLength || bestLength <= wave) return;
      }
    }
    for (let wave = 0; wave <= 16 && wave < bestLength; wave++) {
      for (const n of extended ? [4] : [2, 1, 3, 0]) {
        if (n >= levels.length || n > wave) continue;
        const left = wave - n;
        for (const group of levels[n]) {
          if (group.lower <= left) visit(group, group.t, group.f, group.s, 0, left, 6, wave);
          if (spent >= budget || bestLength <= targetLength) return { answer, spent };
        }
      }
    }
    return { answer, spent };
  };
}
