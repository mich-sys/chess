// Tapered Middlegame/Endgame PeSTO Piece-Square Tables & Positional Heuristics
// Returns score in centipawns from the perspective of `game.turn` (Negamax convention).

import {
  EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE,
} from '../engine/constants.js';

// Middlegame & Endgame Material Values (PeSTO-calibrated)
const MG_VALUE = [0, 82, 337, 365, 477, 1025, 0];
const EG_VALUE = [0, 94, 281, 297, 512, 936, 0];
const PHASE_WEIGHT = [0, 0, 1, 1, 2, 4, 0];

// Piece-square tables from White's perspective (sq 0 = a8 top-left, sq 63 = h1 bottom-right)
const MG_PAWN = [
    0,   0,   0,   0,   0,   0,   0,   0,
   98, 134,  61,  95,  68, 126,  34, -11,
   -6,   7,  26,  31,  65,  56,  25, -20,
  -14,  13,   6,  21,  23,  12,  17, -23,
  -27,  -2,  -5,  12,  17,   6,  10, -25,
  -26,  -4,  -4, -10,   3,   3,  33, -12,
  -35,  -1, -20, -23, -15,  24,  38, -22,
    0,   0,   0,   0,   0,   0,   0,   0,
];

const EG_PAWN = [
    0,   0,   0,   0,   0,   0,   0,   0,
  178, 173, 158, 134, 147, 132, 165, 187,
   94, 100,  85,  67,  56,  53,  82,  84,
   32,  24,  13,   5,  -2,   4,  17,  17,
   13,   9,  -3,  -7,  -7,  -8,   3,  -1,
    4,   7,  -6,   1,   0,  -5,  -1,  -8,
   13,   8,   8,  10,  13,   0,   2,  -7,
    0,   0,   0,   0,   0,   0,   0,   0,
];

const MG_KNIGHT = [
 -167, -89, -34, -49,  61, -97, -15, -107,
  -73, -41,  72,  36,  23,  62,   7,  -17,
  -47,  60,  37,  65,  84, 129,  73,   44,
   -9,  17,  19,  53,  37,  69,  18,   22,
  -13,   4,  16,  13,  28,  19,  21,   -8,
  -23,  -9,  12,  10,  19,  17,  25,  -16,
  -29, -53, -12,  -3,  -1,  18, -14,  -19,
 -105, -21, -58, -33, -17, -28, -19,  -23,
];

const EG_KNIGHT = [
  -58, -38, -13, -28, -31, -27, -63, -99,
  -25,  -8, -25,  -2,  -9, -25, -24, -52,
  -24, -20,  10,   9,  -1,  -9, -19, -41,
  -17,   3,  22,  22,  22,  11,   8, -18,
  -18,  -6,  16,  25,  16,  17,   4, -18,
  -23,  -3,  -1,  15,  10,  -3, -20, -22,
  -42, -20, -10,  -5,  -2, -20, -23, -44,
  -29, -51, -23, -15, -22, -18, -50, -64,
];

const MG_BISHOP = [
  -29,   4, -82, -37, -25, -42,   7,  -8,
  -26,  16, -18, -13,  30,  59,  18, -47,
  -16,  37,  43,  40,  35,  50,  37,  -2,
   -4,   5,  19,  50,  37,  37,   7,  -2,
   -6,  13,  13,  26,  34,  12,  10,   4,
    0,  15,  15,  15,  14,  27,  18,  10,
    4,  15,  16,   0,   7,  21,  33,   1,
  -33,  -3, -14, -21, -13, -12, -39, -21,
];

const EG_BISHOP = [
  -14, -21, -11,  -8,  -7,  -9, -17, -24,
   -8,  -4,   7, -12,  -3, -13,  -4, -14,
    2,  -8,   0,  -1,  -2,   6,   0,   4,
   -3,   9,  12,   9,  14,  10,   3,   2,
   -6,   3,  13,  19,   7,  10,  -3,  -9,
  -12,  -3,   8,  10,  13,   3,  -7, -15,
  -14, -18,  -7,  -1,   4,  -9, -15, -27,
  -23,  -9, -23,  -5,  -9, -16,  -5, -17,
];

const MG_ROOK = [
   32,  42,  32,  51,  63,   9,  31,  43,
   27,  32,  58,  62,  80,  67,  26,  44,
   -5,  19,  26,  36,  17,  45,  61,  16,
  -24, -11,   7,  26,  24,  35,  -8, -20,
  -36, -26, -12,  -1,   9,  -7,   6, -23,
  -45, -25, -16, -17,   3,   0,  -5, -33,
  -44, -16, -20,  -9,  -1,  11,  -6, -71,
  -19, -13,   1,  17,  16,   7, -37, -26,
];

const EG_ROOK = [
   13,  10,  18,  15,  12,  12,   8,   5,
   11,  13,  13,  11,  -3,   3,   8,   3,
    7,   7,   7,   5,   4,  -3,  -5,  -3,
    4,   3,  13,   1,   2,   1,  -1,   2,
    3,   5,   8,   4,  -5,  -6,  -8, -11,
   -4,   0,  -5,  -1,  -7, -12,  -8, -16,
   -6,  -6,   0,   2,  -9,  -9, -11,  -3,
   -9,   2,   3,  -1,  -5, -13,   4, -20,
];

const MG_QUEEN = [
  -28,   0,  29,  12,  59,  44,  43,  45,
  -24, -39,  -5,   1, -16,  57,  28,  54,
  -13, -17,   7,   8,  29,  56,  47,  57,
  -27, -27, -16, -16,  -1,  17,  -2,   1,
   -9, -26,  -9, -10,  -2,  -4,   3,  -3,
  -14,   2, -11,  -2,  -5,   2,  14,   5,
  -35,  -8,  11,   2,   8,  15,  -3,   1,
   -1, -18,  -9,  10, -15, -25, -31, -50,
];

const EG_QUEEN = [
   -9,  22,  22,  27,  27,  19,  10,  20,
  -17,  20,  32,  41,  58,  25,  30,   0,
  -20,   6,   9,  49,  47,  35,  19,   9,
    3,  22,  24,  45,  57,  40,  57,  36,
  -18,  28,  19,  47,  31,  34,  39,  23,
  -16, -27,  15,   6,   9,  17,  10,   5,
  -22, -23, -30, -16, -16, -23, -36, -32,
  -33, -28, -22, -43,  -5, -32, -20, -41,
];

const MG_KING = [
  -65,  23,  16, -15, -56, -34,   2,  13,
   29,  -1, -20,  -7,  -8,  -4, -38, -29,
   -9,  24,   2, -16, -20,   6,  22, -22,
  -17, -20, -12, -27, -30, -25, -14, -36,
  -49,  -1, -27, -39, -46, -44, -33, -51,
  -14, -14, -22, -46, -44, -30, -15, -27,
    1,   7,  -8, -64, -43, -16,   9,   8,
  -15,  36,  12, -54,   8, -28,  24,  14,
];

const EG_KING = [
  -74, -35, -18, -18, -11,  15,   4, -17,
  -12,  17,  14,  17,  17,  38,  23,  11,
   10,  17,  23,  15,  20,  45,  44,  13,
   -8,  22,  24,  27,  26,  33,  26,   3,
  -18,  -4,  21,  24,  27,  23,   9, -11,
  -19,  -3,  11,  21,  23,  16,   7,  -9,
  -27, -11,   4,  13,  14,   4,  -5, -17,
  -53, -34, -21, -11, -28, -14, -24, -43,
];

const MG_PST = [null, MG_PAWN, MG_KNIGHT, MG_BISHOP, MG_ROOK, MG_QUEEN, MG_KING];
const EG_PST = [null, EG_PAWN, EG_KNIGHT, EG_BISHOP, EG_ROOK, EG_QUEEN, EG_KING];

// Prepack combined (material + PST) lookup tables for ultra-fast evaluation
const WHITE_MG = Array.from({ length: 7 }, () => new Int16Array(64));
const WHITE_EG = Array.from({ length: 7 }, () => new Int16Array(64));
const BLACK_MG = Array.from({ length: 7 }, () => new Int16Array(64));
const BLACK_EG = Array.from({ length: 7 }, () => new Int16Array(64));

const CENTER_DIST = new Uint8Array(64);
const PASSED_BONUS_EG = [0, 85, 52, 32, 18, 10, 5, 0];
const PASSED_BONUS_MG = [0, 45, 28, 16, 8, 4, 2, 0];

(function initEvalTables() {
  for (let p = 1; p <= 6; p++) {
    for (let sq = 0; sq < 64; sq++) {
      WHITE_MG[p][sq] = MG_VALUE[p] + MG_PST[p][sq];
      WHITE_EG[p][sq] = EG_VALUE[p] + EG_PST[p][sq];
      const flipped = sq ^ 56;
      BLACK_MG[p][sq] = MG_VALUE[p] + MG_PST[p][flipped];
      BLACK_EG[p][sq] = EG_VALUE[p] + EG_PST[p][flipped];
    }
  }

  for (let sq = 0; sq < 64; sq++) {
    const r = sq >> 3;
    const f = sq & 7;
    const dr = r < 4 ? 3 - r : r - 4;
    const df = f < 4 ? 3 - f : f - 4;
    CENTER_DIST[sq] = dr + df;
  }
})();

const wPawnCountByFile = new Uint8Array(8);
const bPawnCountByFile = new Uint8Array(8);
const wMinPawnRank = new Uint8Array(8); // closest to rank 8 (min r)
const bMaxPawnRank = new Uint8Array(8); // closest to rank 1 (max r)

export function evaluateBoard(game, richPositional = true) {
  const b = game.board;
  let mgWhite = 0;
  let egWhite = 0;
  let mgBlack = 0;
  let egBlack = 0;
  let phase = 0;

  let wBishops = 0;
  let bBishops = 0;

  if (richPositional) {
    wPawnCountByFile.fill(0);
    bPawnCountByFile.fill(0);
    wMinPawnRank.fill(7);
    bMaxPawnRank.fill(0);
  }

  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p === EMPTY) continue;
    if (p > 0) {
      mgWhite += WHITE_MG[p][sq];
      egWhite += WHITE_EG[p][sq];
      phase += PHASE_WEIGHT[p];
      if (p === BISHOP) wBishops++;
      else if (richPositional && p === PAWN) {
        const f = sq & 7;
        const r = sq >> 3;
        wPawnCountByFile[f]++;
        if (r < wMinPawnRank[f]) wMinPawnRank[f] = r;
      }
    } else {
      const absP = -p;
      mgBlack += BLACK_MG[absP][sq];
      egBlack += BLACK_EG[absP][sq];
      phase += PHASE_WEIGHT[absP];
      if (absP === BISHOP) bBishops++;
      else if (richPositional && absP === PAWN) {
        const f = sq & 7;
        const r = sq >> 3;
        bPawnCountByFile[f]++;
        if (r > bMaxPawnRank[f]) bMaxPawnRank[f] = r;
      }
    }
  }

  if (wBishops >= 2) {
    mgWhite += 32;
    egWhite += 48;
  }
  if (bBishops >= 2) {
    mgBlack += 32;
    egBlack += 48;
  }

  if (richPositional) {
    // Pawn structure: doubled & isolated pawns
    for (let f = 0; f < 8; f++) {
      const wc = wPawnCountByFile[f];
      if (wc > 0) {
        if (wc > 1) {
          mgWhite -= (wc - 1) * 14;
          egWhite -= (wc - 1) * 18;
        }
        const left = f > 0 ? wPawnCountByFile[f - 1] : 0;
        const right = f < 7 ? wPawnCountByFile[f + 1] : 0;
        if (left === 0 && right === 0) {
          mgWhite -= 14;
          egWhite -= 16;
        }
      }

      const bc = bPawnCountByFile[f];
      if (bc > 0) {
        if (bc > 1) {
          mgBlack -= (bc - 1) * 14;
          egBlack -= (bc - 1) * 18;
        }
        const left = f > 0 ? bPawnCountByFile[f - 1] : 0;
        const right = f < 7 ? bPawnCountByFile[f + 1] : 0;
        if (left === 0 && right === 0) {
          mgBlack -= 14;
          egBlack -= 16;
        }
      }
    }

    // Passed pawns + Rook open/semi-open file bonuses
    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p === EMPTY) continue;
      const f = sq & 7;
      const r = sq >> 3;

      if (p === PAWN) {
        // Passed if no Black pawn stands ahead (smaller r) on f-1, f, f+1
        let blocked = false;
        for (let nf = Math.max(0, f - 1); nf <= Math.min(7, f + 1); nf++) {
          if (bPawnCountByFile[nf] > 0) {
            // Check squares ahead of r on file nf
            for (let nr = r - 1; nr >= 1; nr--) {
              if (b[(nr << 3) | nf] === -PAWN) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;
          }
        }
        if (!blocked) {
          mgWhite += PASSED_BONUS_MG[r];
          egWhite += PASSED_BONUS_EG[r];
        }
      } else if (p === -PAWN) {
        let blocked = false;
        for (let nf = Math.max(0, f - 1); nf <= Math.min(7, f + 1); nf++) {
          if (wPawnCountByFile[nf] > 0) {
            for (let nr = r + 1; nr <= 6; nr++) {
              if (b[(nr << 3) | nf] === PAWN) {
                blocked = true;
                break;
              }
            }
            if (blocked) break;
          }
        }
        if (!blocked) {
          const mirroredRank = 7 - r;
          mgBlack += PASSED_BONUS_MG[mirroredRank];
          egBlack += PASSED_BONUS_EG[mirroredRank];
        }
      } else if (p === ROOK) {
        if (wPawnCountByFile[f] === 0) {
          if (bPawnCountByFile[f] === 0) {
            mgWhite += 22;
            egWhite += 16;
          } else {
            mgWhite += 11;
            egWhite += 8;
          }
        }
        if (r === 1) {
          mgWhite += 20;
          egWhite += 24;
        }
      } else if (p === -ROOK) {
        if (bPawnCountByFile[f] === 0) {
          if (wPawnCountByFile[f] === 0) {
            mgBlack += 22;
            egBlack += 16;
          } else {
            mgBlack += 11;
            egBlack += 8;
          }
        }
        if (r === 6) {
          mgBlack += 20;
          egBlack += 24;
        }
      }
    }
  }

  const clampedPhase = phase > 24 ? 24 : phase;
  const mgDiff = mgWhite - mgBlack;
  const egDiff = egWhite - egBlack;
  let whiteScore = ((mgDiff * clampedPhase + egDiff * (24 - clampedPhase)) / 24) | 0;

  // Endgame mop-up evaluation: help convert K+Q / K+R / K+minor mates briskly
  if (richPositional && clampedPhase <= 6) {
    const wk = game.wKingSq;
    const bk = game.bKingSq;
    const kingDist = Math.abs((wk >> 3) - (bk >> 3)) + Math.abs((wk & 7) - (bk & 7));
    if (whiteScore >= 280) {
      whiteScore += CENTER_DIST[bk] * 16 + (14 - kingDist) * 6;
    } else if (whiteScore <= -280) {
      whiteScore -= CENTER_DIST[wk] * 16 + (14 - kingDist) * 6;
    }
  }

  // Tempo bonus (+10cp for side to move)
  const perspective = game.turn === WHITE ? whiteScore : -whiteScore;
  return perspective + 10;
}
