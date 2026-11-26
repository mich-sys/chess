// Core chess constants, precomputed lookup tables, bit-packed moves, and Zobrist keys.

export const EMPTY = 0;
export const PAWN = 1;
export const KNIGHT = 2;
export const BISHOP = 3;
export const ROOK = 4;
export const QUEEN = 5;
export const KING = 6;

export const WHITE = 1;
export const BLACK = -1;

export const CASTLE_WK = 1;
export const CASTLE_WQ = 2;
export const CASTLE_BK = 4;
export const CASTLE_BQ = 8;

export const FLAG_NORMAL = 0;
export const FLAG_DOUBLE_PAWN = 1;
export const FLAG_KING_CASTLE = 2;
export const FLAG_QUEEN_CASTLE = 3;
export const FLAG_EP_CAPTURE = 4;

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
export const RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'];

export const PIECE_CHARS = {
  [PAWN]: 'P',
  [KNIGHT]: 'N',
  [BISHOP]: 'B',
  [ROOK]: 'R',
  [QUEEN]: 'Q',
  [KING]: 'K',
};

export const CHAR_TO_PIECE = {
  P: PAWN, N: KNIGHT, B: BISHOP, R: ROOK, Q: QUEEN, K: KING,
  p: -PAWN, n: -KNIGHT, b: -BISHOP, r: -ROOK, q: -QUEEN, k: -KING,
};

export const PIECE_VALUES = [0, 100, 320, 330, 500, 900, 20000];

export function fileOf(sq) {
  return sq & 7;
}

export function rankOf(sq) {
  return sq >> 3;
}

export function sqOf(rank, file) {
  return (rank << 3) | file;
}

export function sqToAlgebraic(sq) {
  if (sq < 0 || sq > 63) return '-';
  return FILES[sq & 7] + RANKS[sq >> 3];
}

export function algebraicToSq(str) {
  if (!str || str.length !== 2 || str === '-') return -1;
  const f = str.charCodeAt(0) - 97;
  const r = 56 - str.charCodeAt(1); // '8' (56) -> 0, '1' (49) -> 7
  if (f < 0 || f > 7 || r < 0 || r > 7) return -1;
  return (r << 3) | f;
}

// Bit-packed move encoding (fits in 25 unsigned bits):
// bits 0..5:   from (0..63)
// bits 6..11:  to (0..63)
// bits 12..14: abs piece (1..6)
// bits 15..17: abs captured (0..6)
// bits 18..20: abs promotion (0 or 2..5)
// bits 21..24: flags (0..4)
export function encodeMove(from, to, piece, captured = 0, promotion = 0, flags = 0) {
  return (
    from |
    (to << 6) |
    (piece << 12) |
    (captured << 15) |
    (promotion << 18) |
    (flags << 21)
  );
}

export function moveFrom(m) {
  return m & 0x3f;
}

export function moveTo(m) {
  return (m >> 6) & 0x3f;
}

export function movePiece(m) {
  return (m >> 12) & 0x7;
}

export function moveCaptured(m) {
  return (m >> 15) & 0x7;
}

export function movePromotion(m) {
  return (m >> 18) & 0x7;
}

export function moveFlags(m) {
  return (m >> 21) & 0xf;
}

export function moveToUci(m) {
  const promo = movePromotion(m);
  const promoSuffix = promo ? PIECE_CHARS[promo].toLowerCase() : '';
  return sqToAlgebraic(moveFrom(m)) + sqToAlgebraic(moveTo(m)) + promoSuffix;
}

// Castling rights mask updated on every move: castling &= CASTLE_MASK[from] & CASTLE_MASK[to]
export const CASTLE_MASK = new Uint8Array(64).fill(15);
CASTLE_MASK[0] = 15 ^ CASTLE_BQ;                     // a8
CASTLE_MASK[4] = 15 ^ (CASTLE_BK | CASTLE_BQ);       // e8
CASTLE_MASK[7] = 15 ^ CASTLE_BK;                     // h8
CASTLE_MASK[56] = 15 ^ CASTLE_WQ;                    // a1
CASTLE_MASK[60] = 15 ^ (CASTLE_WK | CASTLE_WQ);      // e1
CASTLE_MASK[63] = 15 ^ CASTLE_WK;                    // h1

// Precomputed attack tables
export const KNIGHT_ATTACKS = new Array(64);
export const KING_ATTACKS = new Array(64);
export const PAWN_ATTACKS_WHITE = new Array(64); // squares a White pawn ON sq attacks
export const PAWN_ATTACKS_BLACK = new Array(64); // squares a Black pawn ON sq attacks

// Ray directions: 0..3 orthogonal (N, S, W, E), 4..7 diagonal (NW, NE, SW, SE)
export const DIR_N = 0;
export const DIR_S = 1;
export const DIR_W = 2;
export const DIR_E = 3;
export const DIR_NW = 4;
export const DIR_NE = 5;
export const DIR_SW = 6;
export const DIR_SE = 7;

const RAY_DELTAS = [
  [-1, 0], [1, 0], [0, -1], [0, 1],
  [-1, -1], [-1, 1], [1, -1], [1, 1],
];

export const RAYS = new Array(64);

(function initAttackTables() {
  const knightDeltas = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  const kingDeltas = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  for (let sq = 0; sq < 64; sq++) {
    const r = sq >> 3;
    const f = sq & 7;

    const nArr = [];
    for (const [dr, df] of knightDeltas) {
      const nr = r + dr;
      const nf = f + df;
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) nArr.push((nr << 3) | nf);
    }
    KNIGHT_ATTACKS[sq] = new Uint8Array(nArr);

    const kArr = [];
    for (const [dr, df] of kingDeltas) {
      const nr = r + dr;
      const nf = f + df;
      if (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) kArr.push((nr << 3) | nf);
    }
    KING_ATTACKS[sq] = new Uint8Array(kArr);

    const pwArr = [];
    if (r > 0) {
      if (f > 0) pwArr.push(((r - 1) << 3) | (f - 1));
      if (f < 7) pwArr.push(((r - 1) << 3) | (f + 1));
    }
    PAWN_ATTACKS_WHITE[sq] = new Uint8Array(pwArr);

    const pbArr = [];
    if (r < 7) {
      if (f > 0) pbArr.push(((r + 1) << 3) | (f - 1));
      if (f < 7) pbArr.push(((r + 1) << 3) | (f + 1));
    }
    PAWN_ATTACKS_BLACK[sq] = new Uint8Array(pbArr);

    const sqRays = new Array(8);
    for (let d = 0; d < 8; d++) {
      const [dr, df] = RAY_DELTAS[d];
      const ray = [];
      let nr = r + dr;
      let nf = f + df;
      while (nr >= 0 && nr < 8 && nf >= 0 && nf < 8) {
        ray.push((nr << 3) | nf);
        nr += dr;
        nf += df;
      }
      sqRays[d] = new Uint8Array(ray);
    }
    RAYS[sq] = sqRays;
  }
})();

// Deterministic 64-bit Zobrist keys (stored as paired 32-bit ints for zero-allocation XOR)
export const ZOBRIST_PIECE_LO = Array.from({ length: 13 }, () => new Int32Array(64));
export const ZOBRIST_PIECE_HI = Array.from({ length: 13 }, () => new Int32Array(64));
export const ZOBRIST_CASTLE_LO = new Int32Array(16);
export const ZOBRIST_CASTLE_HI = new Int32Array(16);
export const ZOBRIST_EP_LO = new Int32Array(9); // file 0..7, 8 = none
export const ZOBRIST_EP_HI = new Int32Array(9);
export let ZOBRIST_SIDE_LO = 0;
export let ZOBRIST_SIDE_HI = 0;

(function initZobrist() {
  let seed = 0x9e3779b9;
  function next32() {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return seed | 0;
  }

  for (let p = 0; p < 13; p++) {
    for (let sq = 0; sq < 64; sq++) {
      ZOBRIST_PIECE_LO[p][sq] = next32();
      ZOBRIST_PIECE_HI[p][sq] = next32();
    }
  }
  for (let c = 0; c < 16; c++) {
    ZOBRIST_CASTLE_LO[c] = next32();
    ZOBRIST_CASTLE_HI[c] = next32();
  }
  for (let f = 0; f < 9; f++) {
    ZOBRIST_EP_LO[f] = next32();
    ZOBRIST_EP_HI[f] = next32();
  }
  ZOBRIST_SIDE_LO = next32();
  ZOBRIST_SIDE_HI = next32();
})();
