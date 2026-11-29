// Distances to <U,D,R2,L2,F2,B2>, indexed by flip/slice orbits under the
// 16 symmetries that preserve the U/D axis (Kociemba's phase-one coordinate).
import { BASIC } from './cube.mjs';

const corners = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
const edges = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
const middle = 0xf00;
const twists = 2187;

function permuteMask(mask, permutation) {
  let result = 0;
  for (let i = 0; i < permutation.length; i++) result |= ((mask >> i) & 1) << permutation[i];
  return result;
}

function parity(x) {
  x ^= x >> 8;
  x ^= x >> 4;
  return (0x6996 >> (x & 15)) & 1;
}

function decodeTwist(t) {
  const digits = [];
  let sum = 0;
  for (let i = 0; i < 7; i++) {
    digits.push(t % 3);
    sum += t % 3;
    t = Math.floor(t / 3);
  }
  digits.push((3 - (sum % 3)) % 3);
  return digits;
}

function encodeTwist(digits) {
  let value = 0;
  for (let i = 6; i >= 0; i--) value = value * 3 + digits[i];
  return value;
}

function orientCorners(digits, move) {
  return move.cp.map((from, i) => (digits[from] + move.co[i]) % 3);
}

function pieceSymmetry(names, sym) {
  const faces = 'RLUDFB';
  const remap = Array.from(faces, (_, index) => {
    let axis = index >> 1;
    if (sym & 8 && axis !== 1) axis = 2 - axis;
    return faces[axis * 2 + ((index & 1) ^ ((sym >> axis) & 1))];
  });
  const sorted = names.map((name) => [...name].sort().join(''));
  return names.map((name) =>
    sorted.indexOf(
      [...name]
        .map((f) => remap[faces.indexOf(f)])
        .sort()
        .join(''),
    ),
  );
}

export function buildSubgroup(maxDepth = 9) {
  const sliceMasks = [middle];
  for (let mask = 0; mask < 4096; mask++) {
    let v = mask;
    let count = 0;
    while (v) {
      v &= v - 1;
      count++;
    }
    if (count === 4 && mask !== middle) sliceMasks.push(mask);
  }
  const sliceIndex = new Uint16Array(4096);
  sliceMasks.forEach((mask, i) => {
    sliceIndex[mask] = i;
  });
  const twistMove = new Uint16Array(twists * 18);
  const flipMove = new Uint16Array(2048 * 18);
  const sliceMove = new Uint16Array(495 * 18);
  const twistSym = new Uint16Array(16 * twists);
  const symEdges = Array.from({ length: 16 }, (_, s) => pieceSymmetry(edges, s));
  const symCorners = Array.from({ length: 16 }, (_, s) => pieceSymmetry(corners, s));
  const symMasks = new Uint16Array(16 * 4096);
  const inverseSym = symEdges.map((p) => symEdges.findIndex((q) => p.every((x, i) => q[x] === i)));
  for (let s = 0; s < 16; s++) {
    for (let mask = 0; mask < 4096; mask++) symMasks[s * 4096 + mask] = permuteMask(mask, symEdges[s]);
  }
  for (let t = 0; t < twists; t++) {
    const digits = decodeTwist(t);
    for (let s = 0; s < 16; s++) {
      const rotated = new Array(8);
      for (let i = 0; i < 8; i++) rotated[symCorners[s][i]] = parity(s) ? (3 - digits[i]) % 3 : digits[i];
      twistSym[s * twists + t] = encodeTwist(rotated);
    }
    for (let face = 0; face < 6; face++) {
      let d = digits;
      for (let j = 0; j < 3; j++) {
        d = orientCorners(d, BASIC[face]);
        twistMove[t * 18 + face * 3 + j] = encodeTwist(d);
      }
    }
  }
  const edgeTurns = BASIC.map((move) => move.ep.map((_, i) => move.ep.indexOf(i)));
  for (let face = 0; face < 6; face++) {
    const flipMask = BASIC[face].eo.reduce((sum, x, i) => sum | (x << i), 0);
    for (let f = 0; f < 2048; f++) {
      let mask = f | (parity(f) << 11);
      for (let j = 0; j < 3; j++) {
        mask = permuteMask(mask, edgeTurns[face]) ^ flipMask;
        flipMove[f * 18 + face * 3 + j] = mask & 2047;
      }
    }
    for (let i = 0; i < 495; i++) {
      let mask = sliceMasks[i];
      for (let j = 0; j < 3; j++) {
        mask = permuteMask(mask, edgeTurns[face]);
        sliceMove[i * 18 + face * 3 + j] = sliceIndex[mask];
      }
    }
  }

  const normalize = new Uint32Array(495 * 2048).fill(0xffffffff);
  const representatives = [];
  const stabilizers = [];
  for (let raw = 0; raw < normalize.length; raw++) {
    if (normalize[raw] !== 0xffffffff) continue;
    const rep = representatives.length;
    representatives.push(raw);
    const mask = sliceMasks[raw >> 11];
    const flip = raw & 2047;
    const fullFlip = flip | (parity(flip) << 11);
    let stabilizer = 0;
    for (let s = 0; s < 16; s++) {
      const symOffset = s * 4096;
      const newSlice = sliceIndex[symMasks[symOffset + mask]];
      // Exchanging R/L with F/B swaps the primary sticker on slice edges.
      const corrected = s & 8 ? fullFlip ^ mask ^ middle : fullFlip;
      const newFlip = symMasks[symOffset + corrected] & 2047;
      const transformed = newSlice * 2048 + newFlip;
      normalize[transformed] = rep * 16 + inverseSym[s];
      if (transformed === raw) stabilizer |= 1 << s;
    }
    stabilizers.push(stabilizer & ~1);
  }
  const count = representatives.length;
  const neighborBase = new Uint32Array(count * 18);
  const neighborTwistSym = new Uint16Array(count * 18);
  for (let rep = 0; rep < count; rep++) {
    const raw = representatives[rep];
    for (let m = 0; m < 18; m++) {
      const slice = sliceMove[(raw >> 11) * 18 + m];
      const flip = flipMove[(raw & 2047) * 18 + m];
      const n = normalize[slice * 2048 + flip];
      neighborBase[rep * 18 + m] = (n >> 4) * twists;
      neighborTwistSym[rep * 18 + m] = (n & 15) * twists;
    }
  }
  const missing = maxDepth + 1;
  const distance = new Uint8Array(count * twists).fill(missing);
  distance[0] = 0;
  // Bitset tracks the previous BFS layer. No queue proportional to the number
  // of states in the largest layer is needed.
  let frontier = new Uint32Array(Math.ceil(distance.length / 32));
  let next = new Uint32Array(frontier.length);
  frontier[0] = 1;
  for (let depth = 1; depth <= maxDepth; depth++) {
    for (let word = 0; word < frontier.length; word++) {
      let bits = frontier[word];
      if (!bits) continue;
      frontier[word] = 0;
      while (bits) {
        const bit = bits & -bits;
        const i = word * 32 + 31 - Math.clz32(bit);
        bits ^= bit;
        const rep = Math.floor(i / twists);
        const twist = i - rep * twists;
        for (let m = 0; m < 18; m++) {
          const edge = rep * 18 + m;
          const base = neighborBase[edge];
          const t = twistSym[neighborTwistSym[edge] + twistMove[twist * 18 + m]];
          const dst = base + t;
          if (distance[dst] !== missing) continue;
          distance[dst] = depth;
          if (depth < maxDepth) next[dst >>> 5] |= 1 << (dst & 31);
          let syms = stabilizers[Math.floor(base / twists)];
          while (syms) {
            const symBit = syms & -syms;
            syms ^= symBit;
            const alt = base + twistSym[(31 - Math.clz32(symBit)) * twists + t];
            distance[alt] = depth;
            if (depth < maxDepth) next[alt >>> 5] |= 1 << (alt & 31);
          }
        }
      }
    }
    [frontier, next] = [next, frontier];
  }

  function coords(cube) {
    let f = 0,
      mask = 0;
    for (let i = 0; i < 12; i++) {
      f |= cube.eo[i] << i;
      if (cube.ep[i] >= 8) mask |= 1 << i;
    }
    return [encodeTwist(cube.co), f & 2047, sliceIndex[mask]];
  }
  function bound(t, f, slice) {
    const e = normalize[slice * 2048 + f];
    return distance[(e >> 4) * twists + twistSym[(e & 15) * twists + t]];
  }
  // Find a reduction without depending on the competitive search's node cap.
  function reduce(cube) {
    const [t, f, slice] = coords(cube);
    const path = [];
    function visit(t, f, s, left, previous) {
      if (bound(t, f, s) > left) return false;
      if (!left) return true;
      for (let move = 0; move < 18; move++) {
        const face = Math.floor(move / 3);
        if (face === previous || face === previous - 3) continue;
        path.push(move);
        if (
          visit(twistMove[t * 18 + move], flipMove[f * 18 + move], sliceMove[s * 18 + move], left - 1, face)
        )
          return true;
        path.pop();
      }
      return false;
    }
    for (let depth = bound(t, f, slice); depth <= 12; depth++) {
      if (visit(t, f, slice, depth, -1)) return path;
    }
    throw new Error('Invalid cube orientation');
  }
  return { coords, bound, twistMove, flipMove, sliceMove, reduce };
}
