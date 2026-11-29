// The 3x3x3 cube of rubiks-cube-solver-01: make.fun's cubie model, ported from cubejs 1.3.2's src/cube.coffee (MIT,
// "Copyright (c) 2013-2017 Petri Lehtinen <petri@digip.org>", "Copyright (c) 2018 Ludovic Fernandez"), the face turns
// only. Pure: it reads nothing but its arguments. The generator, the checker and the kit's solvers share it.
//
// The facelet string (cube.txt) is Kociemba's: 54 letters, the faces in the order U, R, F, D, L, B, nine facelets
// each, read row by row as the face is seen from outside the cube with U up for R, F, L and B, F at the bottom of U's
// picture and F at the top of D's. Each letter names the face whose centre colour the facelet has, so the solved cube
// is UUUUUUUUURRRRRRRRRFFFFFFFFFDDDDDDDDDLLLLLLLLLBBBBBBBBB. The net, facelet numbers 1 to 9 a face:
//
//              U1 U2 U3
//              U4 U5 U6
//              U7 U8 U9
//    L1 L2 L3  F1 F2 F3  R1 R2 R3  B1 B2 B3
//    L4 L5 L6  F4 F5 F6  R4 R5 R6  B4 B5 B6
//    L7 L8 L9  F7 F8 F9  R7 R8 R9  B7 B8 B9
//              D1 D2 D3
//              D4 D5 D6
//              D7 D8 D9
//
// A move is a face letter (U, R, F, D, L or B) for a clockwise quarter turn of that face as seen looking at it, the
// letter and 2 for a half turn, or the letter and ' for a counter-clockwise quarter turn: the half-turn metric, each
// counting as one move. The centres never move.

export const FACES = 'URFDLB';

// Corners URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB and edges UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR, numbered so.
const CORNER_FACELET = [
  [8, 9, 20],
  [6, 18, 38],
  [0, 36, 47],
  [2, 45, 11],
  [29, 26, 15],
  [27, 44, 24],
  [33, 53, 42],
  [35, 17, 51],
];
const EDGE_FACELET = [
  [5, 10],
  [7, 19],
  [3, 37],
  [1, 46],
  [32, 16],
  [28, 25],
  [30, 43],
  [34, 52],
  [23, 12],
  [21, 41],
  [50, 39],
  [48, 14],
];
export const CORNER_COLOR = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGE_COLOR = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];

const pieceSets = [
  { slots: CORNER_FACELET, colors: CORNER_COLOR, perm: 'cp', orientation: 'co' },
  { slots: EDGE_FACELET, colors: EDGE_COLOR, perm: 'ep', orientation: 'eo' },
];

/** A cube in cubie form: cp, co (8 corners), ep, eo (12 edges). */
export class Cube {
  constructor(o) {
    for (const { colors, perm, orientation } of pieceSets) {
      this[perm] = o ? o[perm].slice() : colors.map((_, i) => i);
      this[orientation] = o ? o[orientation].slice() : colors.map(() => 0);
    }
  }

  clone() {
    return new Cube(this);
  }

  /** This cube times `m` (a BASIC turn or any cube), restricted to the corners. */
  cornerMultiply(m) {
    const cp = new Array(8);
    const co = new Array(8);
    for (let to = 0; to < 8; to++) {
      const from = m.cp[to];
      cp[to] = this.cp[from];
      co[to] = (this.co[from] + m.co[to]) % 3;
    }
    this.cp = cp;
    this.co = co;
    return this;
  }

  /** This cube times `m`, restricted to the edges. */
  edgeMultiply(m) {
    const ep = new Array(12);
    const eo = new Array(12);
    for (let to = 0; to < 12; to++) {
      const from = m.ep[to];
      ep[to] = this.ep[from];
      eo[to] = (this.eo[from] + m.eo[to]) % 2;
    }
    this.ep = ep;
    this.eo = eo;
    return this;
  }

  /** Applies move number `m` (face x 3 + power: power 0 a quarter turn, 1 a half, 2 a counter-quarter). */
  turn(m) {
    const face = BASIC[(m / 3) | 0];
    for (let k = 0; k <= m % 3; k++) this.cornerMultiply(face).edgeMultiply(face);
    return this;
  }

  /** Applies a list of move numbers. */
  apply(moves) {
    for (const m of moves) this.turn(m);
    return this;
  }

  isSolved() {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  /** The facelet string (the header). */
  toFacelets() {
    const out = new Array(54);
    for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
    for (const { slots, colors, perm, orientation } of pieceSets) {
      for (const [index, facelets] of slots.entries()) {
        const color = colors[this[perm][index]];
        for (let n = 0; n < facelets.length; n++) {
          out[facelets[(n + this[orientation][index]) % facelets.length]] = color[n];
        }
      }
    }
    return out.join('');
  }

  /** The cube a facelet string names (the header), or null when it names none a cube can be in. */
  static fromFacelets(s) {
    if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
    for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
    const c = new Cube();
    for (const { slots, colors, perm, orientation } of pieceSets) {
      const seen = new Set();
      for (const [index, facelets] of slots.entries()) {
        const stickers = facelets.map((i) => s[i]).join('');
        let turn = 0,
          piece = -1;
        for (; turn < stickers.length; turn++) {
          piece = colors.indexOf(stickers.slice(turn) + stickers.slice(0, turn));
          if (piece >= 0) break;
        }
        if (piece < 0 || seen.has(piece)) return null;
        seen.add(piece);
        c[perm][index] = piece;
        c[orientation][index] = turn;
      }
    }
    return c;
  }
}

// Each clockwise turn cycles four corners and four edges. In side-face
// turns the corner list starts at a position with a positive twist.
const cycles = [
  [
    [0, 3, 2, 1],
    [0, 3, 2, 1],
  ],
  [
    [3, 0, 4, 7],
    [0, 8, 4, 11],
  ],
  [
    [0, 1, 5, 4],
    [1, 9, 5, 8],
  ],
  [
    [4, 5, 6, 7],
    [4, 5, 6, 7],
  ],
  [
    [1, 2, 6, 5],
    [2, 10, 6, 9],
  ],
  [
    [2, 3, 7, 6],
    [3, 11, 7, 10],
  ],
];
export const BASIC = cycles.map(([corners, edges], face) => {
  const move = new Cube();
  for (let i = 0; i < 4; i++) {
    move.cp[corners[i]] = corners[(i + 1) % 4];
    move.ep[edges[i]] = edges[(i + 1) % 4];
    if (face % 3 !== 0) move.co[corners[i]] = 1 + (i % 2);
    if (face % 3 === 2) move.eo[edges[i]] = 1;
  }
  return move;
});

/** The name of move number m: U, U2, U', R, ... */
export const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

/** A move string (moves separated by white space) as move numbers, or null when a token is no move. */
export function parseMoves(text) {
  const out = [];
  for (const tok of text.split(/\s+/)) {
    if (tok === '') continue;
    const m = /^([URFDLB])([2']?)$/.exec(tok);
    if (m === null) return null;
    out.push(FACES.indexOf(m[1]) * 3 + (m[2] === '' ? 0 : m[2] === '2' ? 1 : 2));
  }
  return out;
}
