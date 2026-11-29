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
  return function solve(cube, budget, target, answer = null, rescue = false) {
    const levels = Array.from({ length: 4 }, () => new Map());
    let spent = 0,
      best = answer?.length ?? 24;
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
    const path = new Uint8Array(24);
    const done = () =>
      spent >= budget ||
      (answer &&
        (rescue || best < target || (best === target && spent >= 4000)));
    function visit(group, t, f, s, depth, left, last, wave) {
      if (!left) {
        for (const [initial, tail, rot, inv] of group.items) {
          let limit = rescue ? 7 : Math.min(10, best - wave - 1),
            mid;
          do {
            mid = finish(initial, path, depth, limit++);
          } while (rescue && !mid);
          if (mid) {
            answer = restore(
              [...path.subarray(0, depth), ...mid, ...tail],
              rot,
              inv,
            );
            best = answer.length;
            if (rescue) return;
          }
        }
        return;
      }
      if (left > 5) spent++;
      for (const m of legal[last]) {
        if (left === 1 && middle.includes(m)) continue;
        const x = moves[0][t * 18 + m],
          y = moves[1][f * 18 + m],
          z = moves[2][s * 18 + m];
        if (bound(x, y, z) >= left) continue;
        path[depth] = m;
        visit(group, x, y, z, depth + 1, left - 1, Math.floor(m / 3), wave);
        if (done() || best <= wave) return;
      }
    }
    for (let wave = 0; wave <= 16 && wave < best; wave++)
      for (const n of [2, 1, 3, 0])
        for (const group of levels[n].values()) {
          if (group.min <= wave - n)
            visit(group, ...group.coord, 0, wave - n, 6, wave);
          if (done()) return { answer, spent };
        }
    return { answer, spent };
  };
}
