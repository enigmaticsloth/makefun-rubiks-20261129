import {
  identity,
  multiply,
  turns,
  legal,
  rotate,
  inverse,
  restore,
  middle,
} from "./stickers.mjs";
import { position } from "./phase-two.mjs";

export function buildSearch({ coords, bound, moves }, finish) {
  // Cache every canonical five-turn suffix leading into the middle-slice subgroup.
  // Each stored integer holds the inverse moves in traversal order.
  const keyOf = (t, f, s) => (t * 2048 + f) * 495 + s,
    endings = new Map();
  function generate(t, f, s, last, path, depth) {
    if (depth === 5) {
      const key = keyOf(t, f, s);
      if (!endings.has(key)) endings.set(key, []);
      endings.get(key).push(path);
      return;
    }
    for (let m = 0; m < 18; m++) {
      const face = Math.floor(m / 3);
      if (face === last || face === last + 3 || (!depth && middle.includes(m)))
        continue;
      generate(
        moves[0][t * 18 + m],
        moves[1][f * 18 + m],
        moves[2][s * 18 + m],
        face,
        path * 32 + m + 2 - 2 * (m % 3),
        depth + 1,
      );
    }
  }
  generate(0, 0, 0, 6, 0, 0);
  return function solve(cube, budget) {
    let answer;
    const levels = Array.from({ length: 4 }, () => new Map());
    let spent = 0,
      best = 32;
    for (const inv of [false, true]) {
      let view = inv ? inverse(cube) : cube;
      for (let rot = 0; rot < 3; rot++) {
        function seed(p, tail, last) {
          const root = multiply(p, view),
            coord = coords(root),
            [t, f, s] = coord;
          const key = (t * 2048 + f) * 495 + s,
            groups = levels[tail.length];
          if (!groups.has(key))
            groups.set(key, { coord, min: bound(t, f, s), items: [] });
          groups.get(key).items.push([position(root), tail, rot, inv]);
          if (tail.length < 3)
            for (const m of legal[last]) {
              if (tail.length || !middle.includes(m))
                seed(multiply(p, turns[m]), [...tail, m], Math.floor(m / 3));
            }
        }
        seed(identity, [], 6);
        view = rotate(view);
      }
    }
    const path = [];
    const done = () =>
      answer &&
      (spent >= budget ||
        best < 16 ||
        (best === 16 && spent >= 4000) ||
        (best === 17 && spent >= 200_000));
    function visit(group, t, f, s, left, last, wave) {
      if (!left) {
        for (const [initial, tail, rot, inv] of group.items) {
          // Prefer a short finish on another reduction before deepening for a first solution.
          let limit = Math.min(10, best - wave - 1),
            mid;
          do {
            mid = finish(initial, path, limit++);
          } while (!answer && !mid && spent >= 20000);
          if (mid) {
            answer = restore([...path, ...mid, ...tail], rot, inv);
            best = answer.length;
          }
        }
        return;
      }
      if (left === 5) {
        const codes = endings.get(keyOf(t, f, s));
        if (codes)
          for (let n of codes) {
            if (!legal[last].includes(n & 31)) continue;
            const depth = path.length;
            for (let i = 0; i < 5; i++) {
              path.push(n & 31);
              n >>>= 5;
            }
            visit(group, 0, 0, 0, 0, 6, wave);
            path.length = depth;
          }
        return;
      }
      if (left > 5) spent++;
      for (const m of legal[last]) {
        if (left === 1 && middle.includes(m)) continue;
        const x = moves[0][t * 18 + m],
          y = moves[1][f * 18 + m],
          z = moves[2][s * 18 + m];
        if (bound(x, y, z, left) >= left) continue;
        path.push(m);
        visit(group, x, y, z, left - 1, Math.floor(m / 3), wave);
        path.pop();
        if (done() || best <= wave) return;
      }
    }
    for (let wave = 0; wave <= 16 && wave < best; wave++)
      for (const n of [2, 1, 3, 0])
        for (const group of levels[n].values()) {
          if (group.min <= wave - n)
            visit(group, ...group.coord, wave - n, 6, wave);
          if (done()) return { answer, spent };
        }
    return { answer, spent };
  };
}
