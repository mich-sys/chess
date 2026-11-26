import {
  EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING,
  WHITE, BLACK,
  CASTLE_WK, CASTLE_WQ, CASTLE_BK, CASTLE_BQ,
  FLAG_NORMAL, FLAG_DOUBLE_PAWN, FLAG_KING_CASTLE, FLAG_QUEEN_CASTLE, FLAG_EP_CAPTURE,
  START_FEN, FILES, RANKS, PIECE_CHARS, CHAR_TO_PIECE,
  KNIGHT_ATTACKS, KING_ATTACKS, PAWN_ATTACKS_WHITE, PAWN_ATTACKS_BLACK, RAYS,
  ZOBRIST_PIECE_LO, ZOBRIST_PIECE_HI,
  ZOBRIST_CASTLE_LO, ZOBRIST_CASTLE_HI,
  ZOBRIST_EP_LO, ZOBRIST_EP_HI,
  ZOBRIST_SIDE_LO, ZOBRIST_SIDE_HI,
  fileOf, rankOf, sqToAlgebraic, algebraicToSq,
  encodeMove, moveFrom, moveTo, movePiece, moveCaptured, movePromotion, moveFlags, moveToUci,
} from './constants.js';

const MAX_PLY = 1024;
const PROMO_PIECES = [QUEEN, ROOK, BISHOP, KNIGHT];

export class ChessGame {
  constructor(fen = START_FEN) {
    this.board = new Int8Array(64);
    this.turn = WHITE;
    this.castling = 0;
    this.epSquare = -1;
    this.epKey = 8;
    this.halfmoveClock = 0;
    this.fullmoveNumber = 1;
    this.wKingSq = 60;
    this.bKingSq = 4;
    this.hashLo = 0;
    this.hashHi = 0;

    // Generalized castling origins (supports both Standard Chess and all 960 Fischer Random setups)
    this.wKingOrigin = 60;
    this.wRookK = 63;
    this.wRookQ = 56;
    this.bKingOrigin = 4;
    this.bRookK = 7;
    this.bRookQ = 0;
    this.chess960 = false;
    this.castleMask = new Uint8Array(64).fill(15);

    // Fast preallocated undo stack for engine search + game moves
    this.ply = 0;
    this.stateCastles = new Uint8Array(MAX_PLY);
    this.stateEp = new Int8Array(MAX_PLY);
    this.stateEpKey = new Uint8Array(MAX_PLY);
    this.stateHalfmove = new Uint16Array(MAX_PLY);
    this.stateHashLo = new Int32Array(MAX_PLY);
    this.stateHashHi = new Int32Array(MAX_PLY);
    this.stateMove = new Int32Array(MAX_PLY);

    // Rich UI move timeline (supports stepping backward/forward & PGN export)
    this.initialFen = START_FEN;
    this.history = [];
    this.viewIndex = 0;

    this.loadFen(fen);
  }

  reset() {
    this.loadFen(START_FEN);
  }

  loadFen(fen) {
    const trimmed = (fen || START_FEN).trim();
    const parts = trimmed.split(/\s+/);
    if (parts.length < 4) {
      throw new Error(`Invalid FEN (expected at least 4 fields): ${fen}`);
    }

    const [placement, activeColor, castlingStr, epStr, halfStr = '0', fullStr = '1'] = parts;
    const rows = placement.split('/');
    if (rows.length !== 8) {
      throw new Error(`Invalid FEN board rows: ${fen}`);
    }

    const nextBoard = new Int8Array(64);
    let wKings = 0;
    let bKings = 0;
    let wKingSq = -1;
    let bKingSq = -1;

    for (let r = 0; r < 8; r++) {
      let f = 0;
      for (const ch of rows[r]) {
        if (ch >= '1' && ch <= '8') {
          f += ch.charCodeAt(0) - 48;
        } else {
          const piece = CHAR_TO_PIECE[ch];
          if (piece === undefined || f > 7) {
            throw new Error(`Invalid character '${ch}' in FEN: ${fen}`);
          }
          const sq = (r << 3) | f;
          nextBoard[sq] = piece;
          if (piece === KING) {
            wKings++;
            wKingSq = sq;
          } else if (piece === -KING) {
            bKings++;
            bKingSq = sq;
          }
          f++;
        }
      }
      if (f !== 8) {
        throw new Error(`Invalid row width in FEN row ${r + 1}: ${fen}`);
      }
    }

    if (wKings !== 1 || bKings !== 1) {
      throw new Error(`FEN must contain exactly one White king and one Black king: ${fen}`);
    }

    this.board.set(nextBoard);
    this.wKingSq = wKingSq;
    this.bKingSq = bKingSq;
    this.turn = activeColor === 'b' ? BLACK : WHITE;

    // Resolve castling origins & rights (supports KQkq and Shredder-FEN A-Ha-h for Chess960)
    this.wKingOrigin = wKingSq >= 56 && wKingSq <= 63 ? wKingSq : -1;
    this.bKingOrigin = bKingSq >= 0 && bKingSq <= 7 ? bKingSq : -1;
    this.wRookK = -1;
    this.wRookQ = -1;
    this.bRookK = -1;
    this.bRookQ = -1;

    let castling = 0;
    if (castlingStr !== '-') {
      for (const ch of castlingStr) {
        if (ch === 'K' && this.wKingOrigin >= 0) {
          for (let sq = 63; sq > this.wKingOrigin; sq--) {
            if (this.board[sq] === ROOK) {
              this.wRookK = sq;
              castling |= CASTLE_WK;
              break;
            }
          }
        } else if (ch === 'Q' && this.wKingOrigin >= 0) {
          for (let sq = 56; sq < this.wKingOrigin; sq++) {
            if (this.board[sq] === ROOK) {
              this.wRookQ = sq;
              castling |= CASTLE_WQ;
              break;
            }
          }
        } else if (ch === 'k' && this.bKingOrigin >= 0) {
          for (let sq = 7; sq > this.bKingOrigin; sq--) {
            if (this.board[sq] === -ROOK) {
              this.bRookK = sq;
              castling |= CASTLE_BK;
              break;
            }
          }
        } else if (ch === 'q' && this.bKingOrigin >= 0) {
          for (let sq = 0; sq < this.bKingOrigin; sq++) {
            if (this.board[sq] === -ROOK) {
              this.bRookQ = sq;
              castling |= CASTLE_BQ;
              break;
            }
          }
        } else if (ch >= 'A' && ch <= 'H' && this.wKingOrigin >= 0) {
          const sq = 56 + (ch.charCodeAt(0) - 65);
          if (this.board[sq] === ROOK) {
            if (sq > this.wKingOrigin) {
              this.wRookK = sq;
              castling |= CASTLE_WK;
            } else if (sq < this.wKingOrigin) {
              this.wRookQ = sq;
              castling |= CASTLE_WQ;
            }
          }
        } else if (ch >= 'a' && ch <= 'h' && this.bKingOrigin >= 0) {
          const sq = ch.charCodeAt(0) - 97;
          if (this.board[sq] === -ROOK) {
            if (sq > this.bKingOrigin) {
              this.bRookK = sq;
              castling |= CASTLE_BK;
            } else if (sq < this.bKingOrigin) {
              this.bRookQ = sq;
              castling |= CASTLE_BQ;
            }
          }
        }
      }
    }
    this.castling = castling;

    this.chess960 = Boolean(
      (castling & (CASTLE_WK | CASTLE_WQ)) && this.wKingOrigin !== 60 ||
      (castling & CASTLE_WK) && this.wRookK !== 63 ||
      (castling & CASTLE_WQ) && this.wRookQ !== 56 ||
      (castling & (CASTLE_BK | CASTLE_BQ)) && this.bKingOrigin !== 4 ||
      (castling & CASTLE_BK) && this.bRookK !== 7 ||
      (castling & CASTLE_BQ) && this.bRookQ !== 0
    );

    this.castleMask.fill(15);
    if (this.wKingOrigin >= 0) this.castleMask[this.wKingOrigin] &= ~(CASTLE_WK | CASTLE_WQ);
    if (this.wRookK >= 0) this.castleMask[this.wRookK] &= ~CASTLE_WK;
    if (this.wRookQ >= 0) this.castleMask[this.wRookQ] &= ~CASTLE_WQ;
    if (this.bKingOrigin >= 0) this.castleMask[this.bKingOrigin] &= ~(CASTLE_BK | CASTLE_BQ);
    if (this.bRookK >= 0) this.castleMask[this.bRookK] &= ~CASTLE_BK;
    if (this.bRookQ >= 0) this.castleMask[this.bRookQ] &= ~CASTLE_BQ;

    this.epSquare = epStr === '-' ? -1 : algebraicToSq(epStr);
    this.halfmoveClock = Math.max(0, parseInt(halfStr, 10) || 0);
    this.fullmoveNumber = Math.max(1, parseInt(fullStr, 10) || 1);
    this.ply = 0;

    this.epKey = this._computeEpKey();
    this._recomputeFullHash();

    // Validate that the side NOT to move cannot already have its king captured
    const nonMoverKingSq = this.turn === WHITE ? this.bKingSq : this.wKingSq;
    if (this.isSquareAttacked(nonMoverKingSq, this.turn)) {
      throw new Error('Illegal position: side not to move has its king in check.');
    }

    this.initialFen = this.toFen();
    this.history = [];
    this.viewIndex = 0;
    return true;
  }

  toFen() {
    let placement = '';
    for (let r = 0; r < 8; r++) {
      let emptyCount = 0;
      for (let f = 0; f < 8; f++) {
        const p = this.board[(r << 3) | f];
        if (p === EMPTY) {
          emptyCount++;
        } else {
          if (emptyCount > 0) {
            placement += emptyCount;
            emptyCount = 0;
          }
          const ch = PIECE_CHARS[Math.abs(p)];
          placement += p > 0 ? ch : ch.toLowerCase();
        }
      }
      if (emptyCount > 0) placement += emptyCount;
      if (r < 7) placement += '/';
    }

    const active = this.turn === WHITE ? 'w' : 'b';
    let castlingStr = '';
    if (this.castling & CASTLE_WK) castlingStr += 'K';
    if (this.castling & CASTLE_WQ) castlingStr += 'Q';
    if (this.castling & CASTLE_BK) castlingStr += 'k';
    if (this.castling & CASTLE_BQ) castlingStr += 'q';
    if (!castlingStr) castlingStr = '-';

    const epStr = this.epSquare >= 0 ? sqToAlgebraic(this.epSquare) : '-';
    return `${placement} ${active} ${castlingStr} ${epStr} ${this.halfmoveClock} ${this.fullmoveNumber}`;
  }

  clone() {
    const copy = new ChessGame(this.initialFen);
    for (const rec of this.history) {
      copy.playMove(rec.raw);
    }
    return copy;
  }

  _computeEpKey() {
    if (this.epSquare < 0) return 8;
    const f = this.epSquare & 7;
    const pushedSq = this.turn === WHITE ? this.epSquare + 8 : this.epSquare - 8;
    const attackerPawn = this.turn * PAWN;
    if (f > 0 && this.board[pushedSq - 1] === attackerPawn) return f;
    if (f < 7 && this.board[pushedSq + 1] === attackerPawn) return f;
    return 8;
  }

  _recomputeFullHash() {
    let lo = 0;
    let hi = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (p !== EMPTY) {
        const idx = p + 6;
        lo ^= ZOBRIST_PIECE_LO[idx][sq];
        hi ^= ZOBRIST_PIECE_HI[idx][sq];
      }
    }
    lo ^= ZOBRIST_CASTLE_LO[this.castling];
    hi ^= ZOBRIST_CASTLE_HI[this.castling];
    lo ^= ZOBRIST_EP_LO[this.epKey];
    hi ^= ZOBRIST_EP_HI[this.epKey];
    if (this.turn === BLACK) {
      lo ^= ZOBRIST_SIDE_LO;
      hi ^= ZOBRIST_SIDE_HI;
    }
    this.hashLo = lo | 0;
    this.hashHi = hi | 0;
  }

  isSquareAttacked(sq, bySide) {
    const b = this.board;

    // 1. Pawns
    const pawnSqList = bySide === WHITE ? PAWN_ATTACKS_BLACK[sq] : PAWN_ATTACKS_WHITE[sq];
    const targetPawn = bySide * PAWN;
    for (let i = 0; i < pawnSqList.length; i++) {
      if (b[pawnSqList[i]] === targetPawn) return true;
    }

    // 2. Knights
    const knightSqList = KNIGHT_ATTACKS[sq];
    const targetKnight = bySide * KNIGHT;
    for (let i = 0; i < knightSqList.length; i++) {
      if (b[knightSqList[i]] === targetKnight) return true;
    }

    // 3. Sliding Orthogonal (Rook / Queen)
    const targetRook = bySide * ROOK;
    const targetQueen = bySide * QUEEN;
    const sqRays = RAYS[sq];
    for (let d = 0; d < 4; d++) {
      const ray = sqRays[d];
      for (let i = 0; i < ray.length; i++) {
        const p = b[ray[i]];
        if (p !== EMPTY) {
          if (p === targetRook || p === targetQueen) return true;
          break;
        }
      }
    }

    // 4. Sliding Diagonal (Bishop / Queen)
    const targetBishop = bySide * BISHOP;
    for (let d = 4; d < 8; d++) {
      const ray = sqRays[d];
      for (let i = 0; i < ray.length; i++) {
        const p = b[ray[i]];
        if (p !== EMPTY) {
          if (p === targetBishop || p === targetQueen) return true;
          break;
        }
      }
    }

    // 5. King
    const kingSqList = KING_ATTACKS[sq];
    const targetKing = bySide * KING;
    for (let i = 0; i < kingSqList.length; i++) {
      if (b[kingSqList[i]] === targetKing) return true;
    }

    return false;
  }

  inCheck(side = this.turn) {
    const kingSq = side === WHITE ? this.wKingSq : this.bKingSq;
    return this.isSquareAttacked(kingSq, -side);
  }

  _canCastle(side, isKingSide) {
    const b = this.board;
    const kFrom = side === WHITE ? this.wKingOrigin : this.bKingOrigin;
    const rFrom = isKingSide
      ? (side === WHITE ? this.wRookK : this.bRookK)
      : (side === WHITE ? this.wRookQ : this.bRookQ);

    if (kFrom < 0 || rFrom < 0) return false;
    if (b[kFrom] !== side * KING || b[rFrom] !== side * ROOK) return false;

    const kTo = isKingSide ? (side === WHITE ? 62 : 6) : (side === WHITE ? 58 : 2);
    const rTo = isKingSide ? (side === WHITE ? 61 : 5) : (side === WHITE ? 59 : 3);

    // 1. King's travel span must be empty (ignoring starting King & Rook) and unattacked
    const kMin = kFrom < kTo ? kFrom : kTo;
    const kMax = kFrom > kTo ? kFrom : kTo;
    for (let s = kMin; s <= kMax; s++) {
      if (s !== kFrom && s !== rFrom && b[s] !== EMPTY) return false;
      if (this.isSquareAttacked(s, -side)) return false;
    }

    // 2. Rook's travel span must be empty (ignoring starting King & Rook)
    const rMin = rFrom < rTo ? rFrom : rTo;
    const rMax = rFrom > rTo ? rFrom : rTo;
    for (let s = rMin; s <= rMax; s++) {
      if (s !== kFrom && s !== rFrom && b[s] !== EMPTY) return false;
    }

    return true;
  }

  generatePseudoMoves(onlyTactical = false) {
    const moves = [];
    const b = this.board;
    const side = this.turn;
    const ep = this.epSquare;

    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p === EMPTY || (side === WHITE ? p < 0 : p > 0)) continue;
      const absP = side === WHITE ? p : -p;

      if (absP === PAWN) {
        const r = sq >> 3;
        if (side === WHITE) {
          const isPromo = r === 1;
          const up1 = sq - 8;
          if (b[up1] === EMPTY) {
            if (isPromo) {
              if (onlyTactical) {
                moves.push(encodeMove(sq, up1, PAWN, 0, QUEEN, FLAG_NORMAL));
              } else {
                for (let k = 0; k < 4; k++) {
                  moves.push(encodeMove(sq, up1, PAWN, 0, PROMO_PIECES[k], FLAG_NORMAL));
                }
              }
            } else if (!onlyTactical) {
              moves.push(encodeMove(sq, up1, PAWN, 0, 0, FLAG_NORMAL));
              if (r === 6 && b[sq - 16] === EMPTY) {
                moves.push(encodeMove(sq, sq - 16, PAWN, 0, 0, FLAG_DOUBLE_PAWN));
              }
            }
          }
          const caps = PAWN_ATTACKS_WHITE[sq];
          for (let i = 0; i < caps.length; i++) {
            const to = caps[i];
            const target = b[to];
            if (target < 0) {
              const capType = -target;
              if (isPromo) {
                for (let k = 0; k < 4; k++) {
                  moves.push(encodeMove(sq, to, PAWN, capType, PROMO_PIECES[k], FLAG_NORMAL));
                }
              } else {
                moves.push(encodeMove(sq, to, PAWN, capType, 0, FLAG_NORMAL));
              }
            } else if (to === ep) {
              moves.push(encodeMove(sq, to, PAWN, PAWN, 0, FLAG_EP_CAPTURE));
            }
          }
        } else {
          const isPromo = r === 6;
          const dn1 = sq + 8;
          if (b[dn1] === EMPTY) {
            if (isPromo) {
              if (onlyTactical) {
                moves.push(encodeMove(sq, dn1, PAWN, 0, QUEEN, FLAG_NORMAL));
              } else {
                for (let k = 0; k < 4; k++) {
                  moves.push(encodeMove(sq, dn1, PAWN, 0, PROMO_PIECES[k], FLAG_NORMAL));
                }
              }
            } else if (!onlyTactical) {
              moves.push(encodeMove(sq, dn1, PAWN, 0, 0, FLAG_NORMAL));
              if (r === 1 && b[sq + 16] === EMPTY) {
                moves.push(encodeMove(sq, sq + 16, PAWN, 0, 0, FLAG_DOUBLE_PAWN));
              }
            }
          }
          const caps = PAWN_ATTACKS_BLACK[sq];
          for (let i = 0; i < caps.length; i++) {
            const to = caps[i];
            const target = b[to];
            if (target > 0) {
              const capType = target;
              if (isPromo) {
                for (let k = 0; k < 4; k++) {
                  moves.push(encodeMove(sq, to, PAWN, capType, PROMO_PIECES[k], FLAG_NORMAL));
                }
              } else {
                moves.push(encodeMove(sq, to, PAWN, capType, 0, FLAG_NORMAL));
              }
            } else if (to === ep) {
              moves.push(encodeMove(sq, to, PAWN, PAWN, 0, FLAG_EP_CAPTURE));
            }
          }
        }
      } else if (absP === KNIGHT) {
        const targets = KNIGHT_ATTACKS[sq];
        for (let i = 0; i < targets.length; i++) {
          const to = targets[i];
          const target = b[to];
          if (target === EMPTY) {
            if (!onlyTactical) moves.push(encodeMove(sq, to, KNIGHT, 0, 0, FLAG_NORMAL));
          } else if (side === WHITE ? target < 0 : target > 0) {
            moves.push(encodeMove(sq, to, KNIGHT, Math.abs(target), 0, FLAG_NORMAL));
          }
        }
      } else if (absP === KING) {
        const targets = KING_ATTACKS[sq];
        for (let i = 0; i < targets.length; i++) {
          const to = targets[i];
          const target = b[to];
          if (target === EMPTY) {
            if (!onlyTactical) moves.push(encodeMove(sq, to, KING, 0, 0, FLAG_NORMAL));
          } else if (side === WHITE ? target < 0 : target > 0) {
            moves.push(encodeMove(sq, to, KING, Math.abs(target), 0, FLAG_NORMAL));
          }
        }

        if (!onlyTactical) {
          if (side === WHITE && sq === this.wKingOrigin) {
            if ((this.castling & CASTLE_WK) && this._canCastle(WHITE, true)) {
              moves.push(encodeMove(sq, 62, KING, 0, 0, FLAG_KING_CASTLE));
            }
            if ((this.castling & CASTLE_WQ) && this._canCastle(WHITE, false)) {
              moves.push(encodeMove(sq, 58, KING, 0, 0, FLAG_QUEEN_CASTLE));
            }
          } else if (side === BLACK && sq === this.bKingOrigin) {
            if ((this.castling & CASTLE_BK) && this._canCastle(BLACK, true)) {
              moves.push(encodeMove(sq, 6, KING, 0, 0, FLAG_KING_CASTLE));
            }
            if ((this.castling & CASTLE_BQ) && this._canCastle(BLACK, false)) {
              moves.push(encodeMove(sq, 2, KING, 0, 0, FLAG_QUEEN_CASTLE));
            }
          }
        }
      } else {
        // Sliding pieces: BISHOP (4..7), ROOK (0..3), QUEEN (0..7)
        const startDir = absP === BISHOP ? 4 : 0;
        const endDir = absP === ROOK ? 4 : 8;
        const sqRays = RAYS[sq];
        for (let d = startDir; d < endDir; d++) {
          const ray = sqRays[d];
          for (let i = 0; i < ray.length; i++) {
            const to = ray[i];
            const target = b[to];
            if (target === EMPTY) {
              if (!onlyTactical) moves.push(encodeMove(sq, to, absP, 0, 0, FLAG_NORMAL));
            } else {
              if (side === WHITE ? target < 0 : target > 0) {
                moves.push(encodeMove(sq, to, absP, Math.abs(target), 0, FLAG_NORMAL));
              }
              break;
            }
          }
        }
      }
    }

    return moves;
  }

  makeMove(m) {
    const ply = this.ply;
    this.stateCastles[ply] = this.castling;
    this.stateEp[ply] = this.epSquare;
    this.stateEpKey[ply] = this.epKey;
    this.stateHalfmove[ply] = this.halfmoveClock;
    this.stateHashLo[ply] = this.hashLo;
    this.stateHashHi[ply] = this.hashHi;
    this.stateMove[ply] = m;
    this.ply = ply + 1;

    const from = m & 0x3f;
    const to = (m >> 6) & 0x3f;
    const piece = (m >> 12) & 0x7;
    const captured = (m >> 15) & 0x7;
    const promo = (m >> 18) & 0x7;
    const flags = (m >> 21) & 0xf;
    const side = this.turn;
    const b = this.board;

    let lo = this.hashLo ^ ZOBRIST_CASTLE_LO[this.castling] ^ ZOBRIST_EP_LO[this.epKey];
    let hi = this.hashHi ^ ZOBRIST_CASTLE_HI[this.castling] ^ ZOBRIST_EP_HI[this.epKey];

    if (flags === FLAG_KING_CASTLE || flags === FLAG_QUEEN_CASTLE) {
      const isKingSide = flags === FLAG_KING_CASTLE;
      const rFrom = isKingSide
        ? (side === WHITE ? this.wRookK : this.bRookK)
        : (side === WHITE ? this.wRookQ : this.bRookQ);
      const kTo = isKingSide ? (side === WHITE ? 62 : 6) : (side === WHITE ? 58 : 2);
      const rTo = isKingSide ? (side === WHITE ? 61 : 5) : (side === WHITE ? 59 : 3);

      const kIdx = side * KING + 6;
      const rIdx = side * ROOK + 6;

      // Clear both origin squares first (handles overlapping Chess960 squares cleanly)
      b[from] = EMPTY;
      b[rFrom] = EMPTY;
      lo ^= ZOBRIST_PIECE_LO[kIdx][from] ^ ZOBRIST_PIECE_LO[rIdx][rFrom];
      hi ^= ZOBRIST_PIECE_HI[kIdx][from] ^ ZOBRIST_PIECE_HI[rIdx][rFrom];

      // Write both destination squares
      b[kTo] = side * KING;
      b[rTo] = side * ROOK;
      lo ^= ZOBRIST_PIECE_LO[kIdx][kTo] ^ ZOBRIST_PIECE_LO[rIdx][rTo];
      hi ^= ZOBRIST_PIECE_HI[kIdx][kTo] ^ ZOBRIST_PIECE_HI[rIdx][rTo];

      if (side === WHITE) this.wKingSq = kTo;
      else this.bKingSq = kTo;

      this.castling &= this.castleMask[from] & this.castleMask[rFrom];
      this.epSquare = -1;
      this.halfmoveClock++;
    } else {
      const movingSigned = side * piece;
      const movingIdx = movingSigned + 6;
      b[from] = EMPTY;
      lo ^= ZOBRIST_PIECE_LO[movingIdx][from];
      hi ^= ZOBRIST_PIECE_HI[movingIdx][from];

      if (flags === FLAG_EP_CAPTURE) {
        const capSq = to + (side === WHITE ? 8 : -8);
        const capIdx = -side * PAWN + 6;
        b[capSq] = EMPTY;
        lo ^= ZOBRIST_PIECE_LO[capIdx][capSq];
        hi ^= ZOBRIST_PIECE_HI[capIdx][capSq];
      } else if (captured !== 0) {
        const capIdx = -side * captured + 6;
        lo ^= ZOBRIST_PIECE_LO[capIdx][to];
        hi ^= ZOBRIST_PIECE_HI[capIdx][to];
      }

      const placedSigned = promo ? side * promo : movingSigned;
      const placedIdx = placedSigned + 6;
      b[to] = placedSigned;
      lo ^= ZOBRIST_PIECE_LO[placedIdx][to];
      hi ^= ZOBRIST_PIECE_HI[placedIdx][to];

      if (piece === KING) {
        if (side === WHITE) this.wKingSq = to;
        else this.bKingSq = to;
      }

      this.castling &= this.castleMask[from] & this.castleMask[to];
      this.epSquare = flags === FLAG_DOUBLE_PAWN ? (side === WHITE ? from - 8 : from + 8) : -1;

      if (piece === PAWN || captured !== 0) {
        this.halfmoveClock = 0;
      } else {
        this.halfmoveClock++;
      }
    }

    if (side === BLACK) {
      this.fullmoveNumber++;
    }

    this.turn = -side;
    this.epKey = this._computeEpKey();

    lo ^= ZOBRIST_CASTLE_LO[this.castling] ^ ZOBRIST_EP_LO[this.epKey] ^ ZOBRIST_SIDE_LO;
    hi ^= ZOBRIST_CASTLE_HI[this.castling] ^ ZOBRIST_EP_HI[this.epKey] ^ ZOBRIST_SIDE_HI;

    this.hashLo = lo | 0;
    this.hashHi = hi | 0;
  }

  unmakeMove(m) {
    const ply = this.ply - 1;
    this.ply = ply;

    const side = -this.turn;
    this.turn = side;
    if (side === BLACK) {
      this.fullmoveNumber--;
    }

    this.castling = this.stateCastles[ply];
    this.epSquare = this.stateEp[ply];
    this.epKey = this.stateEpKey[ply];
    this.halfmoveClock = this.stateHalfmove[ply];
    this.hashLo = this.stateHashLo[ply];
    this.hashHi = this.stateHashHi[ply];

    const from = m & 0x3f;
    const to = (m >> 6) & 0x3f;
    const piece = (m >> 12) & 0x7;
    const captured = (m >> 15) & 0x7;
    const flags = (m >> 21) & 0xf;
    const b = this.board;

    if (flags === FLAG_KING_CASTLE || flags === FLAG_QUEEN_CASTLE) {
      const isKingSide = flags === FLAG_KING_CASTLE;
      const rFrom = isKingSide
        ? (side === WHITE ? this.wRookK : this.bRookK)
        : (side === WHITE ? this.wRookQ : this.bRookQ);
      const kTo = isKingSide ? (side === WHITE ? 62 : 6) : (side === WHITE ? 58 : 2);
      const rTo = isKingSide ? (side === WHITE ? 61 : 5) : (side === WHITE ? 59 : 3);

      b[kTo] = EMPTY;
      b[rTo] = EMPTY;
      b[from] = side * KING;
      b[rFrom] = side * ROOK;

      if (side === WHITE) this.wKingSq = from;
      else this.bKingSq = from;
      return;
    }

    b[from] = side * piece;

    if (flags === FLAG_EP_CAPTURE) {
      b[to] = EMPTY;
      const capSq = to + (side === WHITE ? 8 : -8);
      b[capSq] = -side * PAWN;
    } else {
      b[to] = captured ? -side * captured : EMPTY;
    }

    if (piece === KING) {
      if (side === WHITE) this.wKingSq = from;
      else this.bKingSq = from;
    }
  }

  generateLegalMoves() {
    const pseudo = this.generatePseudoMoves(false);
    const legal = [];
    const mover = this.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      this.makeMove(m);
      const kingSq = mover === WHITE ? this.wKingSq : this.bKingSq;
      if (!this.isSquareAttacked(kingSq, -mover)) {
        legal.push(m);
      }
      this.unmakeMove(m);
    }
    return legal;
  }

  generateLegalTacticalMoves() {
    const pseudo = this.generatePseudoMoves(true);
    const legal = [];
    const mover = this.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      this.makeMove(m);
      const kingSq = mover === WHITE ? this.wKingSq : this.bKingSq;
      if (!this.isSquareAttacked(kingSq, -mover)) {
        legal.push(m);
      }
      this.unmakeMove(m);
    }
    return legal;
  }

  hasAnyLegalMove() {
    const pseudo = this.generatePseudoMoves(false);
    const mover = this.turn;
    for (let i = 0; i < pseudo.length; i++) {
      const m = pseudo[i];
      this.makeMove(m);
      const kingSq = mover === WHITE ? this.wKingSq : this.bKingSq;
      const safe = !this.isSquareAttacked(kingSq, -mover);
      this.unmakeMove(m);
      if (safe) return true;
    }
    return false;
  }

  countRepetitions() {
    let count = 1;
    const limit = Math.min(this.ply, this.halfmoveClock);
    const targetLo = this.hashLo;
    const targetHi = this.hashHi;
    for (let back = 2; back <= limit; back += 2) {
      const idx = this.ply - back;
      if (this.stateHashLo[idx] === targetLo && this.stateHashHi[idx] === targetHi) {
        count++;
      }
    }
    return count;
  }

  isSearchRepetition() {
    const limit = Math.min(this.ply, this.halfmoveClock);
    const targetLo = this.hashLo;
    const targetHi = this.hashHi;
    for (let back = 2; back <= limit; back += 2) {
      const idx = this.ply - back;
      if (this.stateHashLo[idx] === targetLo && this.stateHashHi[idx] === targetHi) {
        return true;
      }
    }
    return false;
  }

  isInsufficientMaterial() {
    const b = this.board;
    let wKnights = 0;
    let bKnights = 0;
    let wBishopsLight = 0;
    let wBishopsDark = 0;
    let bBishopsLight = 0;
    let bBishopsDark = 0;

    for (let sq = 0; sq < 64; sq++) {
      const p = b[sq];
      if (p === EMPTY) continue;
      const absP = Math.abs(p);
      if (absP === KING) continue;
      if (absP === PAWN || absP === ROOK || absP === QUEEN) return false;

      const isLight = (((sq >> 3) + (sq & 7)) & 1) === 0;
      if (absP === KNIGHT) {
        if (p > 0) wKnights++;
        else bKnights++;
      } else if (absP === BISHOP) {
        if (p > 0) {
          if (isLight) wBishopsLight++;
          else wBishopsDark++;
        } else {
          if (isLight) bBishopsLight++;
          else bBishopsDark++;
        }
      }
    }

    const wMinors = wKnights + wBishopsLight + wBishopsDark;
    const bMinors = bKnights + bBishopsLight + bBishopsDark;
    const totalMinors = wMinors + bMinors;

    if (totalMinors === 0) return true;
    if (totalMinors === 1) return true;
    if (wKnights === 0 && bKnights === 0) {
      const totalLight = wBishopsLight + bBishopsLight;
      const totalDark = wBishopsDark + bBishopsDark;
      if (totalLight === 0 || totalDark === 0) return true;
    }
    return false;
  }

  formatMoveSan(m, legalMovesList = null) {
    const flags = moveFlags(m);
    if (flags === FLAG_KING_CASTLE) {
      return this._appendCheckSuffix(m, 'O-O');
    }
    if (flags === FLAG_QUEEN_CASTLE) {
      return this._appendCheckSuffix(m, 'O-O-O');
    }

    const from = moveFrom(m);
    const to = moveTo(m);
    const piece = movePiece(m);
    const captured = moveCaptured(m);
    const promo = movePromotion(m);

    let san = '';
    if (piece === PAWN) {
      if (captured !== 0) {
        san += FILES[fileOf(from)] + 'x';
      }
      san += sqToAlgebraic(to);
      if (promo) {
        san += '=' + PIECE_CHARS[promo];
      }
    } else {
      san += PIECE_CHARS[piece];
      const legals = legalMovesList || this.generateLegalMoves();
      const ambiguous = [];
      for (let i = 0; i < legals.length; i++) {
        const other = legals[i];
        if (other !== m && movePiece(other) === piece && moveTo(other) === to && moveFrom(other) !== from) {
          ambiguous.push(other);
        }
      }
      if (ambiguous.length > 0) {
        const fromF = fileOf(from);
        const fromR = rankOf(from);
        const sameFile = ambiguous.some((o) => fileOf(moveFrom(o)) === fromF);
        const sameRank = ambiguous.some((o) => rankOf(moveFrom(o)) === fromR);
        if (!sameFile) {
          san += FILES[fromF];
        } else if (!sameRank) {
          san += RANKS[fromR];
        } else {
          san += FILES[fromF] + RANKS[fromR];
        }
      }
      if (captured !== 0) san += 'x';
      san += sqToAlgebraic(to);
    }

    return this._appendCheckSuffix(m, san);
  }

  _appendCheckSuffix(m, baseSan) {
    this.makeMove(m);
    const checked = this.inCheck(this.turn);
    let suffix = '';
    if (checked) {
      suffix = this.hasAnyLegalMove() ? '+' : '#';
    }
    this.unmakeMove(m);
    return baseSan + suffix;
  }

  formatMoveUci(m) {
    const flags = moveFlags(m);
    if (this.chess960 && (flags === FLAG_KING_CASTLE || flags === FLAG_QUEEN_CASTLE)) {
      const rFrom = flags === FLAG_KING_CASTLE
        ? (this.turn === WHITE ? this.wRookK : this.bRookK)
        : (this.turn === WHITE ? this.wRookQ : this.bRookQ);
      return sqToAlgebraic(moveFrom(m)) + sqToAlgebraic(rFrom);
    }
    return moveToUci(m);
  }

  moveToVerbose(m, legalMovesList = null) {
    const legals = legalMovesList || this.generateLegalMoves();
    const from = moveFrom(m);
    const to = moveTo(m);
    const piece = movePiece(m);
    const captured = moveCaptured(m);
    const promotion = movePromotion(m);
    const flags = moveFlags(m);
    const san = this.formatMoveSan(m, legals);
    const isKingsideCastle = flags === FLAG_KING_CASTLE;
    const isQueensideCastle = flags === FLAG_QUEEN_CASTLE;
    const castleRookFrom = isKingsideCastle
      ? (this.turn === WHITE ? this.wRookK : this.bRookK)
      : isQueensideCastle
        ? (this.turn === WHITE ? this.wRookQ : this.bRookQ)
        : -1;
    const castleRookTo = isKingsideCastle
      ? (this.turn === WHITE ? 61 : 5)
      : isQueensideCastle
        ? (this.turn === WHITE ? 59 : 3)
        : -1;

    return {
      raw: m,
      from,
      to,
      fromAlgebraic: sqToAlgebraic(from),
      toAlgebraic: sqToAlgebraic(to),
      color: this.turn,
      piece,
      captured,
      promotion,
      flags,
      isCapture: captured !== 0,
      isEnPassant: flags === FLAG_EP_CAPTURE,
      isKingsideCastle,
      isQueensideCastle,
      isCastle: isKingsideCastle || isQueensideCastle,
      castleRookFrom,
      castleRookTo,
      isPromotion: promotion !== 0,
      uci: this.formatMoveUci(m),
      san,
    };
  }

  getAllLegalMovesVerbose() {
    const legals = this.generateLegalMoves();
    return legals.map((m) => this.moveToVerbose(m, legals));
  }

  getLegalMovesFrom(sq) {
    const legals = this.generateLegalMoves();
    const filtered = legals.filter((m) => moveFrom(m) === sq);
    return filtered.map((m) => this.moveToVerbose(m, legals));
  }

  resolveMove(input) {
    const legals = this.generateLegalMoves();
    if (typeof input === 'number') {
      return legals.includes(input) ? { raw: input, legals } : null;
    }

    if (typeof input === 'string') {
      const cleaned = input.trim();
      const lower = cleaned.toLowerCase();
      for (const m of legals) {
        if (this.formatMoveUci(m) === lower || moveToUci(m) === lower) {
          return { raw: m, legals };
        }
      }
      const stripSan = (s) => s.replace(/[+#!?]+$/g, '').replace(/0-0-0/g, 'O-O-O').replace(/0-0/g, 'O-O');
      const targetSan = stripSan(cleaned);
      for (const m of legals) {
        const mSan = stripSan(this.formatMoveSan(m, legals));
        if (mSan === targetSan) {
          return { raw: m, legals };
        }
      }
      return null;
    }

    if (input && typeof input === 'object') {
      const from = typeof input.from === 'string' ? algebraicToSq(input.from) : input.from;
      const to = typeof input.to === 'string' ? algebraicToSq(input.to) : input.to;
      let promo = input.promotion || 0;
      if (typeof promo === 'string') {
        const p = CHAR_TO_PIECE[promo.toUpperCase()];
        promo = p ? Math.abs(p) : 0;
      }
      for (const m of legals) {
        if (moveFrom(m) !== from) continue;
        const flags = moveFlags(m);
        if (flags === FLAG_KING_CASTLE || flags === FLAG_QUEEN_CASTLE) {
          const rFrom = flags === FLAG_KING_CASTLE
            ? (this.turn === WHITE ? this.wRookK : this.bRookK)
            : (this.turn === WHITE ? this.wRookQ : this.bRookQ);
          if (to === rFrom || (moveTo(m) === to && to !== from)) {
            return { raw: m, legals };
          }
          continue;
        }
        if (moveTo(m) === to) {
          const mPromo = movePromotion(m);
          if (mPromo === 0 || mPromo === (promo || QUEEN)) {
            return { raw: m, legals };
          }
        }
      }
    }

    return null;
  }

  playMove(input) {
    if (this.viewIndex < this.history.length) {
      while (this.history.length > this.viewIndex) {
        const popped = this.history.pop();
        this.unmakeMove(popped.raw);
      }
    }

    const resolved = this.resolveMove(input);
    if (!resolved) return null;

    const { raw, legals } = resolved;
    const verbose = this.moveToVerbose(raw, legals);
    verbose.fenBefore = this.toFen();
    verbose.moveNumber = this.fullmoveNumber;

    this.makeMove(raw);
    verbose.fenAfter = this.toFen();
    verbose.inCheckAfter = this.inCheck(this.turn);

    this.history.push(verbose);
    this.viewIndex = this.history.length;
    return verbose;
  }

  undo() {
    if (this.history.length === 0) return null;
    this.goToMove(this.history.length);
    const last = this.history.pop();
    this.unmakeMove(last.raw);
    this.viewIndex = this.history.length;
    return last;
  }

  goToMove(targetIndex) {
    const clamped = Math.max(0, Math.min(this.history.length, targetIndex));
    while (this.viewIndex > clamped) {
      this.viewIndex--;
      this.unmakeMove(this.history[this.viewIndex].raw);
    }
    while (this.viewIndex < clamped) {
      this.makeMove(this.history[this.viewIndex].raw);
      this.viewIndex++;
    }
    return this.viewIndex;
  }

  isViewingLatest() {
    return this.viewIndex === this.history.length;
  }

  getGameStatus() {
    const inCheck = this.inCheck(this.turn);
    const hasMoves = this.hasAnyLegalMove();

    if (!hasMoves) {
      if (inCheck) {
        const winner = this.turn === WHITE ? BLACK : WHITE;
        return {
          over: true,
          outcome: winner === WHITE ? 'white' : 'black',
          reason: 'checkmate',
          resultPgn: winner === WHITE ? '1-0' : '0-1',
          inCheck: true,
        };
      }
      return {
        over: true,
        outcome: 'draw',
        reason: 'stalemate',
        resultPgn: '1/2-1/2',
        inCheck: false,
      };
    }

    if (this.countRepetitions() >= 3) {
      return {
        over: true,
        outcome: 'draw',
        reason: 'threefold-repetition',
        resultPgn: '1/2-1/2',
        inCheck,
      };
    }

    if (this.halfmoveClock >= 100) {
      return {
        over: true,
        outcome: 'draw',
        reason: 'fifty-move-rule',
        resultPgn: '1/2-1/2',
        inCheck,
      };
    }

    if (this.isInsufficientMaterial()) {
      return {
        over: true,
        outcome: 'draw',
        reason: 'insufficient-material',
        resultPgn: '1/2-1/2',
        inCheck,
      };
    }

    return {
      over: false,
      outcome: 'ongoing',
      reason: null,
      resultPgn: '*',
      inCheck,
    };
  }

  getMaterialAndCaptures() {
    const capturedByWhite = [];
    const capturedByBlack = [];
    for (let i = 0; i < this.viewIndex; i++) {
      const rec = this.history[i];
      if (rec.captured) {
        if (rec.color === WHITE) capturedByWhite.push(rec.captured);
        else capturedByBlack.push(rec.captured);
      }
    }
    const order = { [QUEEN]: 5, [ROOK]: 4, [BISHOP]: 3, [KNIGHT]: 2, [PAWN]: 1 };
    capturedByWhite.sort((a, b) => order[b] - order[a]);
    capturedByBlack.sort((a, b) => order[b] - order[a]);

    const matWeights = [0, 1, 3, 3, 5, 9, 0];
    let whitePoints = 0;
    let blackPoints = 0;
    for (let sq = 0; sq < 64; sq++) {
      const p = this.board[sq];
      if (p > 0) whitePoints += matWeights[p];
      else if (p < 0) blackPoints += matWeights[-p];
    }

    return {
      capturedByWhite,
      capturedByBlack,
      whiteAdvantage: whitePoints - blackPoints,
    };
  }

  toPgn(headers = {}) {
    const savedIndex = this.viewIndex;
    this.goToMove(this.history.length);
    const status = this.getGameStatus();
    const result = headers.Result || status.resultPgn || '*';

    const defaultHeaders = {
      Event: 'Atelier Single-Player Match',
      Site: 'Atelier Chess',
      Date: new Date().toISOString().slice(0, 10).replace(/-/g, '.'),
      White: 'Player',
      Black: 'AI',
      Result: result,
      ...headers,
    };

    if (this.chess960) {
      defaultHeaders.Variant = 'Chess960';
    }
    if (this.initialFen !== START_FEN) {
      defaultHeaders.SetUp = '1';
      defaultHeaders.FEN = this.initialFen;
    }

    const headerLines = Object.entries(defaultHeaders).map(
      ([k, v]) => `[${k} "${String(v).replace(/"/g, '\\"')}"]`
    );

    const tokens = [];
    for (let i = 0; i < this.history.length; i++) {
      const rec = this.history[i];
      if (rec.color === WHITE) {
        tokens.push(`${rec.moveNumber}. ${rec.san}`);
      } else if (i === 0) {
        tokens.push(`${rec.moveNumber}... ${rec.san}`);
      } else {
        tokens.push(rec.san);
      }
    }
    tokens.push(result);

    this.goToMove(savedIndex);
    return `${headerLines.join('\n')}\n\n${tokens.join(' ')}\n`;
  }
}

export function perft(game, depth) {
  if (depth === 0) return 1;
  const moves = game.generateLegalMoves();
  if (depth === 1) return moves.length;
  let nodes = 0;
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    game.makeMove(m);
    nodes += perft(game, depth - 1);
    game.unmakeMove(m);
  }
  return nodes;
}
