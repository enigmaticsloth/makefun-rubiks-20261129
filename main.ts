// bench/agent-complementary-final/source/stickers.mjs
var faces = "URFDLB";
var range = (n) => Array.from({ length: n }, (_, i) => i);
var size = (i) => i < 8 ? 3 : 2;
var identity = range(20).map((i) => i * size(i));
function multiply(a, b) {
  return b.map((v, i) => {
    const n = size(i), w = a[Math.floor(v / n)];
    return w - w % n + (w + v) % n;
  });
}
function inverse(c) {
  const a = [];
  c.forEach((v, i) => {
    const n = size(i);
    a[Math.floor(v / n)] = i * n + (n - v % n) % n;
  });
  return a;
}
var slots = `89D6BV0T_2];MJ?K\\HQeZSAc5:7C3U1^P@LIN[RdG<EYbW\`>`;
function groups(s) {
  let j = 0;
  return identity.map((_, i) => Array.from(slots.slice(j, j += size(i)), (c) => s[c.charCodeAt(0) - 48]).join(""));
}
var pieces = groups([...faces].map((c) => c.repeat(9)).join(""));
function parse(s) {
  return groups(s).map((p, i) => {
    const j = pieces.findIndex((q) => p.length === q.length && [...p].every((c) => q.includes(c)));
    return size(i) * j + pieces[j].indexOf(p[0]);
  });
}
var [up, down, diagonal] = ["9036<?BEF@BDHJLNPRTV", "0369?BE<@BDFJLNHPRTV", "1;F>57D@QAWISEUMBFNJ"].map((s) => Array.from(s, (c) => c.charCodeAt(0) - 48));
var undo = inverse(diagonal);
var rotate = (c) => multiply(diagonal, multiply(c, undo));
var turns = [up, down].flatMap((p) => [p, rotate(p), rotate(rotate(p))].flatMap((q) => [q, multiply(q, q), inverse(q)]));
var middle = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16];
var legal = range(7).map((last) => range(18).filter((m) => last === 6 || Math.floor(m / 3) !== last && Math.floor(m / 3) !== last - 3));
function restore(path, r, inv) {
  const ans = path.map((m) => {
    const f = Math.floor(m / 3);
    return 9 * Math.floor(f / 3) + 3 * ((f + 3 - r) % 3) + (inv ? 2 - m % 3 : m % 3);
  });
  return inv ? ans.reverse() : ans;
}
var position = (c) => c.map((v, i) => Math.floor(v / size(i)));

// bench/agent-complementary-final/source/complement.mjs
function catalog(cube, coords, bound) {
  const groups2 = /* @__PURE__ */ new Map();
  const capacity = 18e4;
  const positions = new Uint8Array(capacity * 20);
  const metadata = new Uint32Array(capacity);
  const next = new Uint32Array(capacity);
  let size2 = 0;
  for (const inverted of [false, true]) {
    let view = inverted ? inverse(cube) : cube;
    for (let rotation = 0; rotation < 3; rotation++) {
      let seed = function(prefix, code, depth, previous) {
        if (depth < 4) {
          for (const move of legal[previous]) {
            if (!depth && middle.includes(move)) continue;
            seed(multiply(prefix, turns[move]), 18 * code + move, depth + 1, Math.floor(move / 3));
          }
          return;
        }
        const root = multiply(prefix, view);
        const coordinates = coords(root);
        const [t, f, s] = coordinates;
        const distance = bound(t, f, s, 9);
        if (distance > 8) return;
        const oldPrefix = code % 3 === 1;
        const key = 2 * ((t * 2048 + f) * 495 + s) + Number(oldPrefix);
        let group = groups2.get(key);
        if (!group) {
          group = { coordinates, min: distance, start: 0, end: 0, oldPrefix };
          groups2.set(key, group);
        }
        const index = ++size2;
        if (index >= capacity) throw Error("Four-premove catalog exceeded its bound");
        positions.set(position(root), 20 * index);
        metadata[index] = code * 6 + 2 * rotation + Number(inverted);
        if (group.end) next[group.end] = index;
        else group.start = index;
        group.end = index;
      };
      seed(identity, 0, 0, 6);
      view = rotate(view);
    }
  }
  return { groups: [...groups2.values()], positions, metadata, next };
}
function refine(cube, original, budget, tables2, finish2, shorten2) {
  const { walk, control } = tables2;
  const { groups: groups2, positions, metadata, next } = catalog(cube, tables2.coords, tables2.bound);
  let answer = original;
  control[0] = 0;
  control[1] = budget;
  for (let depth = 0; depth <= 10 && depth + 4 < answer.length; depth++) {
    for (const group of groups2) {
      if (group.min > depth || group.oldPrefix && depth <= 8) continue;
      walk(...group.coordinates, depth, (path, work) => {
        const limit = Math.min(10, answer.length - depth - 3);
        for (let i = group.start; i; i = next[i]) {
          const mid = finish2(positions.subarray(i * 20, i * 20 + 20), path, limit);
          if (!mid) continue;
          const encoded = metadata[i];
          const tail = Array(4);
          let code = Math.floor(encoded / 6);
          for (let j = 3; j >= 0; j--) {
            tail[j] = code % 18;
            code = Math.floor(code / 18);
          }
          const candidate = shorten2(restore([...path, ...mid, ...tail], encoded % 6 >> 1, encoded % 2));
          if (candidate.length < answer.length) answer = candidate;
        }
        return work >= budget || answer.length < original.length;
      });
      if (control[0] >= budget || answer.length < original.length) return answer;
    }
  }
  return answer;
}

// bench/agent-complementary-final/source/main.ts
var import_node_fs3 = require("node:fs");

// bench/agent-complementary-final/source/phase-one.mjs
var import_node_fs = require("node:fs");
var import_node_path = require("node:path");
function phaseOne() {
  const indexers = [];
  const moves = [
    (c) => {
      let a = 0;
      for (let i = 0; i < 7; i++) a = a * 3 + c[i] % 3;
      return a;
    },
    (c) => {
      let a = 0;
      for (let i = 8; i < 19; i++) a = a << 1 | c[i] & 1;
      return a;
    },
    (c) => {
      let a = 0;
      for (let i = 8; i < 20; i++) a = a << 1 | c[i] >= 32;
      return a;
    }
  ].map((encode) => {
    const ranks = /* @__PURE__ */ new Map(), queue2 = [], table = [];
    function index(c) {
      const v = encode(c);
      if (!ranks.has(v)) {
        ranks.set(v, queue2.length);
        queue2.push(c);
      }
      return ranks.get(v);
    }
    index(identity);
    for (const c of queue2) for (const q of turns) table.push(index(multiply(c, q)));
    indexers.push((c) => ranks.get(encode(c)));
    return Uint16Array.from(table);
  });
  const coords = (c) => [indexers[0](c), indexers[1](c), indexers[2](c)];
  const remap = [turns.map((_, m) => m)];
  for (const axes of ["042315", "312045", "015342"]) remap.push(...remap.map((row) => row.map((m) => 3 * axes[m / 3 | 0] + 2 - m % 3)));
  const [tw, fl, sl] = moves.map((table) => {
    const sym = new Uint16Array(table.length / 18 * 8);
    let next = 1;
    for (let i = 0; i < table.length; i++) if (table[i] === next) {
      for (let g = 0; g < 8; g++) sym[next * 8 + g] = table[sym[(i / 18 | 0) * 8 + g] * 18 + remap[g][i % 18]];
      next++;
    }
    return sym;
  });
  const classes = /* @__PURE__ */ new Map(), base = [], match = [];
  for (let t = 0; t < 2187; t++) {
    const row = tw.slice(8 * t, 8 * t + 8), min = Math.min(...row);
    if (!classes.has(min)) classes.set(min, classes.size);
    base[t] = classes.get(min) * 2048 * 495;
    match[t] = remap.flatMap((_, g) => row[g] === min ? [g] : []);
  }
  const offset = Int32Array.from(base);
  const preferred = Uint8Array.from(match, (row) => row[0]);
  const flipOffset = Int32Array.from(fl, (x) => x * 495);
  let callback;
  const module2 = new WebAssembly.Module((0, import_node_fs.readFileSync)((0, import_node_path.join)(__dirname, "w")));
  const { exports: kernel } = new WebAssembly.Instance(module2, { user: { terminal: (n, spent) => callback(path.subarray(0, n), spent) } });
  const bufferSize = classes.size * 1024 * 495;
  const masks = Uint16Array.from(match, (gs) => gs.reduce((v, g) => v | 1 << g, 0));
  const copies = [...moves, offset, masks, preferred, flipOffset, sl];
  let top = kernel.__heap_base.value;
  function allocate(size2) {
    top = top + 7 & ~7;
    const p = top;
    top += size2;
    return p;
  }
  const ptrs = copies.map((a) => allocate(a.byteLength));
  const db = allocate(bufferSize), counter = allocate(8), queue = allocate(4 * (1 << 23));
  kernel.memory.grow(Math.ceil(top / 65536) - (kernel.memory.buffer.byteLength >>> 16));
  const bytes = new Uint8Array(kernel.memory.buffer);
  copies.forEach((a, i) => bytes.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), ptrs[i]));
  kernel.configure(...ptrs, db, counter);
  const end = kernel.initialize(queue, 1 << 23);
  if (end < 0) throw Error("Frontier exceeds allocation");
  const path = new Uint8Array(kernel.memory.buffer, kernel.path_ptr(), 32);
  const control = new Int32Array(kernel.memory.buffer, counter, 2);
  function setupTwo(parts) {
    let p = queue;
    const args = parts.map((a) => {
      p = p + 7 & ~7;
      const pos = p;
      p += a.byteLength;
      if (p > queue + 4 * (1 << 23)) throw Error("Scratch space exceeded");
      bytes.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), pos);
      return pos;
    });
    kernel.configure_two(...args);
    const input2 = new Uint8Array(kernel.memory.buffer, kernel.initial_ptr(), 20);
    const result = new Uint8Array(kernel.memory.buffer, kernel.finish_path_ptr(), 32);
    return (initial, path2, limit) => {
      input2.set(initial);
      const size2 = kernel.finish(path2.length, limit);
      return size2 < 0 ? null : result.subarray(0, size2);
    };
  }
  return { coords, setupTwo, bound: (t, f, s, limit = 10) => kernel.bound(t, f, s, limit), control, walk(t, f, s, depth, fn) {
    callback = fn;
    kernel.walk(t, f, s, depth);
  } };
}

// bench/agent-complementary-final/source/phase-two.mjs
var import_node_fs2 = require("node:fs");
var import_node_path2 = require("node:path");
var import_node_zlib = require("node:zlib");

// bench/agent-complementary-final/source/permutations.mjs
function makeRanking(n) {
  const bits = n === 8 ? 3 : 2, mask = n - 1;
  const code = Function("p", "i", "return " + Array.from({ length: n - 1 }, (_, j) => "((p[i+" + j + "]&" + mask + ")<<" + j * bits + ")").join("|"));
  const rank = new Uint16Array(1 << (n - 1) * bits), list = [], path = [];
  function visit(used) {
    if (path.length === n) {
      rank[code(path, 0)] = list.length;
      list.push(path.slice());
      return;
    }
    for (let v = 0; v < n; v++) if (!(used & 1 << v)) {
      path.push(v);
      visit(used | 1 << v);
      path.pop();
    }
  }
  visit(0);
  return { code, rank, list };
}
function permutationCoordinates() {
  const big = makeRanking(8), small = makeRanking(4);
  const middleTurns = middle.map((m) => position(turns[m]));
  function transition(ranking, offset) {
    const { list, code, rank } = ranking;
    const table = new Uint16Array(list.length * 10);
    const encoders = middleTurns.map((t) => {
      const n = list[0].length, bits = n === 8 ? 3 : 2;
      return Function("p", "return " + Array.from({ length: n - 1 }, (_, j) => "(p[" + (t[offset + j] - offset) + "]<<" + bits * j + ")").join("|"));
    });
    for (let i = 0; i < list.length; i++) for (let m = 0; m < 10; m++) table[i * 10 + m] = rank[encoders[m](list[i])];
    return table;
  }
  return {
    rankBig: big.rank,
    rankSmall: small.rank,
    corner: transition(big, 0),
    edge: transition(big, 8),
    slice: transition(small, 16),
    rank(p) {
      return [big.rank[big.code(p, 0)], big.rank[big.code(p, 8)], small.rank[small.code(p, 16)]];
    }
  };
}

// bench/agent-complementary-final/source/phase-two.mjs
function phaseTwo(tables2) {
  const { corner, edge, slice, rankBig, rankSmall } = permutationCoordinates();
  const packed = (0, import_node_zlib.brotliDecompressSync)((0, import_node_fs2.readFileSync)((0, import_node_path2.join)(__dirname, "p")));
  const dist = new Uint8Array(2 * packed.length);
  for (let i = 0; i < dist.length; i++) dist[i] = packed[i >>> 1] >>> (i & 1) * 4 & 15;
  const archive = (0, import_node_zlib.brotliDecompressSync)((0, import_node_fs2.readFileSync)((0, import_node_path2.join)(__dirname, "x")));
  const full = new Uint8Array(40320 * 70 * 2);
  for (let i = 0; i < full.length; i++) full[i] = archive[i >>> 1] >>> (i & 1) * 4 & 15;
  const combo = archive.subarray(full.length / 2);
  return tables2.setupTwo([corner, edge, slice, rankBig, rankSmall, dist, Uint8Array.from(turns.flatMap(position)), full, combo]);
}

// bench/agent-complementary-final/source/search.mjs
function buildSearch({ coords, bound, walk, control }, finish2) {
  const patterns = [];
  function collect(p, tail, last) {
    patterns.push([p, tail]);
    if (tail.length < 4) for (const m of legal[last]) {
      if (!tail.length && middle.includes(m)) continue;
      if (tail.length === 3 && m % 3 !== 1) continue;
      collect(multiply(p, turns[m]), [...tail, m], m / 3 | 0);
    }
  }
  collect(identity, [], 6);
  return function solve(cube, budget, incumbent) {
    const improving = Boolean(incumbent);
    let answer = incumbent;
    const levels = Array.from({ length: 5 }, () => /* @__PURE__ */ new Map());
    let spent = 0, best = incumbent?.length ?? 32;
    for (const inv of improving ? [true, false] : [false, true]) {
      let view = inv ? inverse(cube) : cube;
      for (let rot = 0; rot < 3; rot++) {
        const root = Array(20);
        for (const [p, tail] of patterns) {
          for (let i = 0; i < 8; i++) {
            const v = p[view[i] / 3 | 0];
            root[i] = v - v % 3 + (v + view[i]) % 3;
          }
          for (let i = 8; i < 20; i++) {
            const v = p[view[i] >>> 1];
            root[i] = v & ~1 | v + view[i] & 1;
          }
          const coord = coords(root), [t, f, s] = coord;
          const n = tail.length, h = bound(t, f, s, n === 4 ? 9 : 10);
          if (n === 4 && h > 8) continue;
          const key = (t * 2048 + f) * 495 + s, groups2 = levels[n];
          if (!groups2.has(key)) groups2.set(key, [coord, h]);
          groups2.get(key).push([position(root), tail, rot, inv]);
        }
        view = rotate(view);
      }
    }
    control[0] = 0;
    const maximum = () => Math.min(budget, best < 16 ? 0 : best === 16 ? 8e3 : best === 17 ? 42e4 : budget);
    function visit(group, left, wave) {
      control[1] = answer ? maximum() : 2147483647;
      walk(...group[0], left, (path, work) => {
        for (let i = 2; i < group.length; i++) {
          const [initial, tail, rot, inv] = group[i];
          let limit = Math.min(11, best - wave - 1), mid;
          do {
            mid = finish2(initial, path, limit++);
          } while (!answer && !mid && work >= 2e4);
          if (mid) {
            answer = restore([...path, ...mid, ...tail], rot, inv);
            best = answer.length;
            control[1] = maximum();
          }
        }
        return best <= wave || work >= control[1];
      });
      spent = control[0];
    }
    for (let wave = 0; wave <= 16 && wave < best; wave++)
      for (const n of improving ? [4, 3, 0, 1, 2] : [2, 1, 3, 0, 4])
        if (n < 4 || wave <= 12) for (const group of levels[n].values()) {
          if (group[1] <= wave - n) visit(group, wave - n, wave);
          if (answer && spent >= maximum()) return { answer, spent };
        }
    return { answer, spent };
  };
}

// bench/agent-complementary-final/source/main.ts
var tables = phaseOne();
var finish = phaseTwo(tables);
var search = buildSearch(tables, finish);
var moveName = (m) => faces[Math.floor(m / 3)] + ["", "2", "'"][m % 3];
var input = process.env.MAKEFUN_INPUT_DIR ?? "/input";
var output = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
var rows = (0, import_node_fs3.readdirSync)(input).sort().map((id) => ({
  id,
  cube: parse((0, import_node_fs3.readFileSync)(input + "/" + id + "/cube.txt", "utf8").trim())
}));
var remaining = 88e5;
for (const row of rows) {
  const result = search(row.cube, Math.max(32e4, Math.min(4e6, remaining)));
  remaining -= result.spent;
  row.answer = shorten(result.answer);
}
var weight = (row) => Math.max(0, row.answer.length - 16) ** 2;
var totalWeight = rows.reduce((sum, row) => sum + weight(row), 0);
for (const row of rows) {
  if (weight(row)) {
    const extra = Math.min(32e5, Math.floor(8e6 * weight(row) / totalWeight));
    const alternative = shorten(search(row.cube, extra, row.answer).answer);
    if (alternative.length < row.answer.length) row.answer = alternative;
  }
  publish(row);
}
function publish(row) {
  const dir = output + "/" + row.id;
  (0, import_node_fs3.mkdirSync)(dir, { recursive: true });
  (0, import_node_fs3.writeFileSync)(dir + "/solution.txt", row.answer.map(moveName).join(" ") + "\n");
}
function shorten(path) {
  const result = [];
  for (const move of path) {
    const face = move / 3 | 0;
    let i = result.length - 1;
    while (i >= 0 && (result[i] / 3 | 0) !== face && (result[i] / 3 | 0) % 3 === face % 3) i--;
    let power = move % 3 + 1;
    if (i >= 0 && (result[i] / 3 | 0) === face) {
      power = (power + result.splice(i, 1)[0] % 3 + 1) % 4;
    }
    if (power) result.push(face * 3 + power - 1);
  }
  return result;
}
var candidates = rows.filter((row) => row.answer.length >= 17).sort((a, b) => b.answer.length - a.answer.length || a.cube.join(",").localeCompare(b.cube.join(","))).slice(0, 4);
var extraWeight = (row) => (row.answer.length - 15) ** 2;
var weightSum = candidates.reduce((sum, row) => sum + extraWeight(row), 0);
for (const row of candidates) {
  const budget = Math.min(
    row.answer.length === 17 ? 75e4 : 22e5,
    Math.floor(5e6 * extraWeight(row) / weightSum)
  );
  const improved = refine(row.cube, row.answer, budget, tables, finish, shorten);
  if (improved.length < row.answer.length) {
    row.answer = improved;
    publish(row);
  }
}
