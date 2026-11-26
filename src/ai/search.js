// Negamax / Principal Variation Search with Iterative Deepening, Quiescence Search,
// Zobrist Transposition Table, Killer Moves, History Heuristic, and Late Move Reductions.

import {
  PAWN, KNIGHT, BISHOP, QUEEN, WHITE, START_FEN, PIECE_VALUES,
  moveFrom, moveTo, movePiece, moveCaptured, movePromotion, moveFlags, moveToUci,
  FLAG_KING_CASTLE, FLAG_QUEEN_CASTLE,
} from '../engine/constants.js';
import { ChessGame } from '../engine/board.js';
import { evaluateBoard } from './evaluate.js';
import { pickBookMove } from './openings.js';
import { getLevelById } from './levels.js';

export const INF = 30000;
export const MATE_SCORE = 29000;
export const MATE_THRESHOLD = 28000;

const TT_FLAG_NONE = 0;
const TT_FLAG_EXACT = 1;
const TT_FLAG_LOWER = 2;
const TT_FLAG_UPPER = 3;

const TT_BITS = 18;
const TT_SIZE = 1 << TT_BITS; // 262,144 entries
const TT_MASK = TT_SIZE - 1;

const ttHashHi = new Int32Array(TT_SIZE);
const ttMove = new Int32Array(TT_SIZE);
const ttScore = new Int16Array(TT_SIZE);
const ttDepth = new Int8Array(TT_SIZE);
const ttFlag = new Uint8Array(TT_SIZE);

const MAX_SEARCH_PLY = 64;
const killer1 = new Int32Array(MAX_SEARCH_PLY);
const killer2 = new Int32Array(MAX_SEARCH_PLY);
const historyTable = [
  new Int32Array(64 * 64),
  new Int32Array(64 * 64),
];

export function clearSearchTables() {
  ttFlag.fill(TT_FLAG_NONE);
  killer1.fill(0);
  killer2.fill(0);
  historyTable[0].fill(0);
  historyTable[1].fill(0);
}

function decayHistoryAndKillers() {
  killer1.fill(0);
  killer2.fill(0);
  for (let s = 0; s < 2; s++) {
    const arr = historyTable[s];
    for (let i = 0; i < arr.length; i++) {
      arr[i] >>= 2;
    }
  }
}

function scoreToTT(score, ply) {
  if (score > MATE_THRESHOLD) return score + ply;
  if (score < -MATE_THRESHOLD) return score - ply;
  return score;
}

function scoreFromTT(score, ply) {
  if (score > MATE_THRESHOLD) return score - ply;
  if (score < -MATE_THRESHOLD) return score + ply;
  return score;
}

function scoreMoveForOrdering(m, hashMove, ply, sideIdx) {
  if (m === hashMove) return 2000000;
  const captured = moveCaptured(m);
  const promo = movePromotion(m);
  if (captured !== 0 || promo !== 0) {
    const attacker = movePiece(m);
    const mvvLva = captured ? PIECE_VALUES[captured] * 10 - PIECE_VALUES[attacker] : 0;
    const promoBonus = promo ? PIECE_VALUES[promo] * 8 : 0;
    return 1000000 + mvvLva + promoBonus;
  }
  if (ply < MAX_SEARCH_PLY) {
    if (m === killer1[ply]) return 900000;
    if (m === killer2[ply]) return 850000;
  }
  const idx = (moveFrom(m) << 6) | moveTo(m);
  return historyTable[sideIdx][idx];
}

function sortMovesInPlace(moves, scores, fromIdx) {
  // Selection-pick best move at `fromIdx` (avoids sorting moves pruned by beta cutoff!)
  let bestIdx = fromIdx;
  let bestScore = scores[fromIdx];
  for (let j = fromIdx + 1; j < moves.length; j++) {
    if (scores[j] > bestScore) {
      bestScore = scores[j];
      bestIdx = j;
    }
  }
  if (bestIdx !== fromIdx) {
    const tmpM = moves[fromIdx];
    moves[fromIdx] = moves[bestIdx];
    moves[bestIdx] = tmpM;

    const tmpS = scores[fromIdx];
    scores[fromIdx] = scores[bestIdx];
    scores[bestIdx] = tmpS;
  }
}

export function buildGameFromMoves(initialFen, uciMoves = []) {
  const game = new ChessGame(initialFen || START_FEN);
  for (const uci of uciMoves) {
    const resolved = game.resolveMove(uci);
    if (resolved) {
      game.makeMove(resolved.raw);
    }
  }
  return game;
}

export function searchBestMove(game, levelConfig, options = {}) {
  const config = typeof levelConfig === 'number' ? getLevelById(levelConfig) : levelConfig;
  const uciMoves = options.uciMoves || [];
  const effectiveInitialFen = options.initialFen || game.initialFen || START_FEN;
  const isStandardStart = effectiveInitialFen === START_FEN && uciMoves.length === game.ply;
  const onProgress = options.onProgress || null;

  const startTime = performance.now();
  const rootTurn = game.turn;

  // 1. Check Opening Book if standard startpos and within level's book depth
  if (isStandardStart && config.bookDepth > 0 && uciMoves.length < config.bookDepth) {
    const bookPick = pickBookMove(game, uciMoves, config.bookDepth);
    if (bookPick) {
      // Quick static/shallow eval so UI eval bar stays accurate during book play
      game.makeMove(bookPick.raw);
      const afterEval = -evaluateBoard(game, true);
      game.unmakeMove(bookPick.raw);
      const whiteScoreCp = rootTurn === WHITE ? afterEval : -afterEval;
      return {
        bestMove: bookPick.raw,
        bestMoveUci: bookPick.uci,
        scoreCp: afterEval,
        whiteScoreCp,
        mateIn: null,
        depth: 0,
        nodes: 1,
        elapsedMs: Math.round(performance.now() - startTime),
        bookMove: true,
        pvUci: [bookPick.uci],
      };
    }
  }

  const rootMoves = game.generateLegalMoves();
  if (rootMoves.length === 0) {
    return {
      bestMove: 0,
      bestMoveUci: null,
      scoreCp: 0,
      whiteScoreCp: 0,
      mateIn: null,
      depth: 0,
      nodes: 0,
      elapsedMs: 0,
      bookMove: false,
      pvUci: [],
    };
  }

  // Only 1 legal forced move: quick evaluation and return
  if (rootMoves.length === 1 && !options.forceFullSearch) {
    const onlyMove = rootMoves[0];
    game.makeMove(onlyMove);
    const evalAfter = -evaluateBoard(game, config.richPositional);
    game.unmakeMove(onlyMove);
    return {
      bestMove: onlyMove,
      bestMoveUci: game.formatMoveUci(onlyMove),
      scoreCp: evalAfter,
      whiteScoreCp: rootTurn === WHITE ? evalAfter : -evalAfter,
      mateIn: null,
      depth: 1,
      nodes: 1,
      elapsedMs: Math.round(performance.now() - startTime),
      bookMove: false,
      pvUci: [game.formatMoveUci(onlyMove)],
    };
  }

  decayHistoryAndKillers();

  let nodes = 0;
  let aborted = false;
  const deadline = startTime + (options.timeBudgetMs ?? config.timeBudgetMs);
  const maxQDepth = config.quiescenceDepth ?? 6;
  const richPos = config.richPositional !== false;
  const useTT = config.useTT !== false;
  const useLMR = Boolean(config.useLMR);

  function checkTime() {
    if ((nodes & 1023) === 0 && performance.now() >= deadline) {
      aborted = true;
    }
  }

  function quiesce(alpha, beta, qPly) {
    nodes++;
    checkTime();
    if (aborted) return 0;

    const inCheck = game.inCheck(game.turn);
    if (!inCheck) {
      const standPat = evaluateBoard(game, richPos);
      if (standPat >= beta) return beta;
      if (standPat > alpha) alpha = standPat;
      if (qPly >= maxQDepth) return standPat;

      const tacMoves = game.generateLegalTacticalMoves();
      const scores = new Int32Array(tacMoves.length);
      for (let i = 0; i < tacMoves.length; i++) {
        scores[i] = scoreMoveForOrdering(tacMoves[i], 0, MAX_SEARCH_PLY, 0);
      }

      for (let i = 0; i < tacMoves.length; i++) {
        sortMovesInPlace(tacMoves, scores, i);
        const m = tacMoves[i];

        // Delta pruning: skip hopelessly losing captures unless promotion
        const cap = moveCaptured(m);
        const promo = movePromotion(m);
        if (!promo && standPat + PIECE_VALUES[cap] + 220 < alpha) {
          continue;
        }

        game.makeMove(m);
        const score = -quiesce(-beta, -alpha, qPly + 1);
        game.unmakeMove(m);
        if (aborted) return 0;

        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    } else {
      // When in check at horizon, search legal check evasions
      if (qPly >= maxQDepth + 2) {
        return evaluateBoard(game, richPos);
      }
      const evasions = game.generateLegalMoves();
      if (evasions.length === 0) {
        return -(MATE_SCORE - (MAX_SEARCH_PLY + qPly));
      }
      for (let i = 0; i < evasions.length; i++) {
        const m = evasions[i];
        game.makeMove(m);
        const score = -quiesce(-beta, -alpha, qPly + 1);
        game.unmakeMove(m);
        if (aborted) return 0;
        if (score >= beta) return beta;
        if (score > alpha) alpha = score;
      }
      return alpha;
    }
  }

  function negamax(depth, alpha, beta, ply) {
    nodes++;
    checkTime();
    if (aborted) return 0;

    // Draw checks inside search tree
    if (ply > 0) {
      if (game.halfmoveClock >= 100 || game.isSearchRepetition() || game.isInsufficientMaterial()) {
        return 0;
      }
    }

    const inCheck = game.inCheck(game.turn);
    let extDepth = depth;
    if (inCheck && ply < MAX_SEARCH_PLY - 4) {
      extDepth++;
    }

    if (extDepth <= 0) {
      if (maxQDepth <= 0) return evaluateBoard(game, richPos);
      return quiesce(alpha, beta, 0);
    }

    const origAlpha = alpha;
    const ttIdx = (game.hashLo >>> 0) & TT_MASK;
    let hashMove = 0;

    if (useTT && ttFlag[ttIdx] !== TT_FLAG_NONE && ttHashHi[ttIdx] === game.hashHi) {
      hashMove = ttMove[ttIdx];
      if (ttDepth[ttIdx] >= extDepth && ply > 0) {
        const cachedScore = scoreFromTT(ttScore[ttIdx], ply);
        const flag = ttFlag[ttIdx];
        if (flag === TT_FLAG_EXACT) return cachedScore;
        if (flag === TT_FLAG_LOWER && cachedScore >= beta) return cachedScore;
        if (flag === TT_FLAG_UPPER && cachedScore <= alpha) return cachedScore;
      }
    }

    const moves = game.generateLegalMoves();
    if (moves.length === 0) {
      return inCheck ? -(MATE_SCORE - ply) : 0;
    }

    const sideIdx = game.turn === WHITE ? 0 : 1;
    const moveScores = new Int32Array(moves.length);
    for (let i = 0; i < moves.length; i++) {
      moveScores[i] = scoreMoveForOrdering(moves[i], hashMove, ply, sideIdx);
    }

    let bestMove = moves[0];
    let bestScore = -INF;

    for (let i = 0; i < moves.length; i++) {
      sortMovesInPlace(moves, moveScores, i);
      const m = moves[i];
      const isQuiet = moveCaptured(m) === 0 && movePromotion(m) === 0;

      game.makeMove(m);
      let score;

      if (i === 0) {
        score = -negamax(extDepth - 1, -beta, -alpha, ply + 1);
      } else {
        // Late Move Reductions (LMR) for quiet late moves when not in check
        let reduction = 0;
        if (
          useLMR &&
          extDepth >= 3 &&
          i >= 3 &&
          isQuiet &&
          !inCheck &&
          !game.inCheck(game.turn)
        ) {
          reduction = i >= 8 && extDepth >= 5 ? 2 : 1;
        }

        // Principal Variation zero-window scout
        score = -negamax(extDepth - 1 - reduction, -alpha - 1, -alpha, ply + 1);

        // Re-search at full depth if reduced search beat alpha
        if (!aborted && reduction > 0 && score > alpha) {
          score = -negamax(extDepth - 1, -alpha - 1, -alpha, ply + 1);
        }
        // Full-window re-search if scout beat alpha within (alpha, beta)
        if (!aborted && score > alpha && score < beta) {
          score = -negamax(extDepth - 1, -beta, -alpha, ply + 1);
        }
      }

      game.unmakeMove(m);
      if (aborted) return 0;

      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }

      if (score > alpha) {
        alpha = score;
        if (alpha >= beta) {
          if (isQuiet && ply < MAX_SEARCH_PLY) {
            if (killer1[ply] !== m) {
              killer2[ply] = killer1[ply];
              killer1[ply] = m;
            }
            const hIdx = (moveFrom(m) << 6) | moveTo(m);
            const nextHist = historyTable[sideIdx][hIdx] + extDepth * extDepth;
            historyTable[sideIdx][hIdx] = nextHist > 500000 ? 500000 : nextHist;
          }
          break;
        }
      }
    }

    if (useTT && !aborted) {
      let flag = TT_FLAG_EXACT;
      if (bestScore <= origAlpha) flag = TT_FLAG_UPPER;
      else if (bestScore >= beta) flag = TT_FLAG_LOWER;

      ttHashHi[ttIdx] = game.hashHi;
      ttMove[ttIdx] = bestMove;
      ttScore[ttIdx] = scoreToTT(bestScore, ply);
      ttDepth[ttIdx] = extDepth;
      ttFlag[ttIdx] = flag;
    }

    return bestScore;
  }

  // Iterative Deepening at Root
  let completedDepth = 0;
  let bestRootMove = rootMoves[0];
  let bestRootScore = -INF;
  const rootMoveScores = new Int32Array(rootMoves.length);

  // Seed ordering with MVV-LVA
  const rootSideIdx = rootTurn === WHITE ? 0 : 1;
  for (let i = 0; i < rootMoves.length; i++) {
    rootMoveScores[i] = scoreMoveForOrdering(rootMoves[i], 0, 0, rootSideIdx);
  }

  const maxDepth = options.maxDepth ?? config.maxDepth;

  for (let depth = 1; depth <= maxDepth; depth++) {
    aborted = false;
    let iterBestMove = rootMoves[0];
    let iterBestScore = -INF;
    let alpha = -INF;
    const beta = INF;
    const currentDepthScores = new Int32Array(rootMoves.length);

    // Order root moves by previous iteration's scores, keeping the previous PV move first
    const orderIndices = Array.from({ length: rootMoves.length }, (_, idx) => idx);
    orderIndices.sort((a, b) => {
      if (completedDepth > 0) {
        if (rootMoves[a] === bestRootMove) return -1;
        if (rootMoves[b] === bestRootMove) return 1;
      }
      return rootMoveScores[b] - rootMoveScores[a];
    });

    let finishedIteration = true;
    for (let rank = 0; rank < orderIndices.length; rank++) {
      const idx = orderIndices[rank];
      const m = rootMoves[idx];
      game.makeMove(m);

      let score;
      if (rank === 0 || config.noiseCp > 0) {
        // When noiseCp > 0 (Levels 1-4), evaluate every root move with a full window for accurate multi-choice scoring
        score = -negamax(depth - 1, -beta, -alpha, 1);
      } else {
        score = -negamax(depth - 1, -alpha - 1, -alpha, 1);
        if (!aborted && score > alpha) {
          score = -negamax(depth - 1, -beta, -alpha, 1);
        }
      }

      game.unmakeMove(m);

      if (aborted && depth > 1) {
        finishedIteration = false;
        break;
      }
      aborted = false; // Never abort depth 1

      currentDepthScores[idx] = score;
      if (score > iterBestScore) {
        iterBestScore = score;
        iterBestMove = m;
      }
      if (config.noiseCp === 0 && score > alpha) {
        alpha = score;
      }
    }

    if (finishedIteration) {
      completedDepth = depth;
      bestRootMove = iterBestMove;
      bestRootScore = iterBestScore;
      for (let i = 0; i < rootMoves.length; i++) {
        rootMoveScores[i] = currentDepthScores[i];
      }

      if (useTT) {
        const ttIdx = (game.hashLo >>> 0) & TT_MASK;
        ttHashHi[ttIdx] = game.hashHi;
        ttMove[ttIdx] = bestRootMove;
        ttScore[ttIdx] = scoreToTT(bestRootScore, 0);
        ttDepth[ttIdx] = depth;
        ttFlag[ttIdx] = TT_FLAG_EXACT;
      }

      if (onProgress) {
        onProgress({
          depth,
          nodes,
          bestMoveUci: game.formatMoveUci(bestRootMove),
          scoreCp: bestRootScore,
          whiteScoreCp: rootTurn === WHITE ? bestRootScore : -bestRootScore,
          mateIn: computeMateIn(bestRootScore),
          elapsedMs: Math.round(performance.now() - startTime),
        });
      }

      // Stop early if forced checkmate is already proven
      if (Math.abs(bestRootScore) > MATE_THRESHOLD) {
        break;
      }
    } else {
      break;
    }

    if (performance.now() >= deadline) {
      break;
    }
  }

  // Apply controlled human-like imperfection on lower levels (Levels 1-4)
  if (config.noiseCp > 0 && rootMoves.length > 1) {
    // Level 2+ always takes direct mate-in-1 if spotted
    const isDirectMate = config.id >= 2 && bestRootScore >= MATE_SCORE - 2;
    if (!isDirectMate) {
      let noisyBestIdx = 0;
      let noisyBestVal = -Infinity;
      for (let i = 0; i < rootMoves.length; i++) {
        // Triangular noise centered at 0 with amplitude `config.noiseCp`
        const jitter = (Math.random() - Math.random()) * config.noiseCp;
        const val = rootMoveScores[i] + jitter;
        if (val > noisyBestVal) {
          noisyBestVal = val;
          noisyBestIdx = i;
        }
      }
      bestRootMove = rootMoves[noisyBestIdx];
      bestRootScore = rootMoveScores[noisyBestIdx];
    }
  }

  const pvUci = useTT ? extractPvUci(game, bestRootMove, completedDepth) : [game.formatMoveUci(bestRootMove)];
  const whiteScoreCp = rootTurn === WHITE ? bestRootScore : -bestRootScore;

  return {
    bestMove: bestRootMove,
    bestMoveUci: game.formatMoveUci(bestRootMove),
    scoreCp: bestRootScore,
    whiteScoreCp,
    mateIn: computeMateIn(bestRootScore),
    depth: completedDepth,
    nodes,
    elapsedMs: Math.round(performance.now() - startTime),
    bookMove: false,
    pvUci,
  };
}

export function computeMateIn(score) {
  if (score > MATE_THRESHOLD) {
    const plies = MATE_SCORE - score;
    return Math.max(1, Math.ceil(plies / 2));
  }
  if (score < -MATE_THRESHOLD) {
    const plies = MATE_SCORE + score;
    return -Math.max(1, Math.ceil(plies / 2));
  }
  return null;
}

function extractPvUci(game, firstMove, maxLen) {
  const pv = [moveToUci(firstMove)];
  const applied = [firstMove];
  game.makeMove(firstMove);

  const seenHashes = new Set([`${game.hashLo}:${game.hashHi}`]);
  for (let step = 1; step < Math.max(1, maxLen); step++) {
    const ttIdx = (game.hashLo >>> 0) & TT_MASK;
    if (ttFlag[ttIdx] === TT_FLAG_NONE || ttHashHi[ttIdx] !== game.hashHi) break;
    const nextMove = ttMove[ttIdx];
    if (!nextMove) break;
    const legals = game.generateLegalMoves();
    if (!legals.includes(nextMove)) break;

    pv.push(moveToUci(nextMove));
    applied.push(nextMove);
    game.makeMove(nextMove);
    const key = `${game.hashLo}:${game.hashHi}`;
    if (seenHashes.has(key)) break;
    seenHashes.add(key);
  }

  for (let i = applied.length - 1; i >= 0; i--) {
    game.unmakeMove(applied[i]);
  }
  return pv;
}

export function computeHint(game, uciMoves = [], initialFen = START_FEN) {
  const wasInCheck = game.inCheck(game.turn);
  const result = searchBestMove(
    game,
    {
      id: 5,
      maxDepth: 5,
      quiescenceDepth: 6,
      timeBudgetMs: 450,
      bookDepth: 12,
      richPositional: true,
      useTT: true,
      useLMR: true,
      noiseCp: 0,
    },
    { uciMoves, initialFen, forceFullSearch: true }
  );

  if (!result.bestMove) return null;
  const verbose = game.moveToVerbose(result.bestMove);

  let reason = 'Improves piece coordination and board control';
  if (verbose.san.endsWith('#')) {
    reason = 'Delivers immediate checkmate!';
  } else if (result.mateIn && result.mateIn > 0) {
    reason = `Starts a forced checkmate in ${result.mateIn}!`;
  } else if (wasInCheck) {
    reason = 'Safest defense to escape check';
  } else if (verbose.isPromotion) {
    reason = 'Promotes pawn to a powerful piece';
  } else if (moveFlags(result.bestMove) === FLAG_KING_CASTLE || moveFlags(result.bestMove) === FLAG_QUEEN_CASTLE) {
    reason = 'Castles the king to safety and activates the rook';
  } else if (verbose.isCapture) {
    if (verbose.san.endsWith('+')) {
      reason = 'Captures with check, seizing the initiative';
    } else {
      reason = 'Wins material or makes a favorable exchange';
    }
  } else if (verbose.san.endsWith('+')) {
    reason = 'Gives check and pressures the enemy king';
  } else if (result.bookMove) {
    reason = 'Principled opening book continuation';
  } else if (
    (verbose.piece === KNIGHT || verbose.piece === BISHOP) &&
    (verbose.fromAlgebraic.endsWith('1') || verbose.fromAlgebraic.endsWith('8'))
  ) {
    reason = 'Develops minor piece into active play';
  } else if (
    verbose.piece === PAWN &&
    ['d4', 'e4', 'd5', 'e5', 'c4', 'c5'].includes(verbose.toAlgebraic)
  ) {
    reason = 'Claims vital central space';
  }

  return {
    uci: verbose.uci,
    san: verbose.san,
    from: verbose.from,
    to: verbose.to,
    fromAlgebraic: verbose.fromAlgebraic,
    toAlgebraic: verbose.toAlgebraic,
    scoreCp: result.scoreCp,
    whiteScoreCp: result.whiteScoreCp,
    mateIn: result.mateIn,
    reason,
  };
}
