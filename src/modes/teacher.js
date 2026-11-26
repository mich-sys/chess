// Live Teacher Coach — Real-time move classification, principle commentary, and hanging-piece radar.

import {
  EMPTY, PAWN, KNIGHT, BISHOP, ROOK, QUEEN, KING, WHITE, PIECE_VALUES,
} from '../engine/constants.js';
import { PIECE_NAMES } from '../ui/pieces.js';

export function findThreatenedPlayerPieces(game, humanColor) {
  const threats = [];
  const enemyColor = -humanColor;
  const b = game.board;

  for (let sq = 0; sq < 64; sq++) {
    const p = b[sq];
    if (p === EMPTY || p * humanColor <= 0) continue;
    const absP = Math.abs(p);
    if (absP === KING) continue;

    if (!game.isSquareAttacked(sq, enemyColor)) continue;

    const defended = game.isSquareAttacked(sq, humanColor);
    const lowestAttackerVal = getLowestAttackerValue(game, sq, enemyColor);

    // Flag if completely undefended OR attacked by a strictly lower-value enemy piece
    if (!defended || lowestAttackerVal < PIECE_VALUES[absP] - 30) {
      threats.push({
        sq,
        piece: absP,
        pieceName: PIECE_NAMES[absP],
        undefended: !defended,
      });
    }
  }

  // Sort highest-value threatened piece first
  threats.sort((a, b) => PIECE_VALUES[b.piece] - PIECE_VALUES[a.piece]);
  return threats;
}

function getLowestAttackerValue(game, targetSq, bySide) {
  // Check pawn attack first (cheapest possible attacker)
  const b = game.board;
  const r = targetSq >> 3;
  const f = targetSq & 7;
  const pawnRank = bySide === WHITE ? r + 1 : r - 1;
  if (pawnRank >= 0 && pawnRank < 8) {
    if (f > 0 && b[(pawnRank << 3) | (f - 1)] === bySide * PAWN) return PIECE_VALUES[PAWN];
    if (f < 7 && b[(pawnRank << 3) | (f + 1)] === bySide * PAWN) return PIECE_VALUES[PAWN];
  }

  // Check minor pieces vs rooks vs queen via legal/pseudo captures or board scan
  let minVal = 99999;
  const savedTurn = game.turn;
  game.turn = bySide;
  const tac = game.generatePseudoMoves(true);
  game.turn = savedTurn;

  for (let i = 0; i < tac.length; i++) {
    const m = tac[i];
    if (((m >> 6) & 0x3f) === targetSq) {
      const attackerType = (m >> 12) & 0x7;
      if (PIECE_VALUES[attackerType] < minVal) {
        minVal = PIECE_VALUES[attackerType];
      }
    }
  }
  return minVal;
}

export function classifyPlayerMove({
  prevWhiteCp,
  nextWhiteCp,
  humanColor,
  moveVerbose,
  plyCount,
  gameAfter,
}) {
  const humanBefore = humanColor === WHITE ? prevWhiteCp : -prevWhiteCp;
  const humanAfter = humanColor === WHITE ? nextWhiteCp : -nextWhiteCp;
  const cpLoss = Math.max(0, humanBefore - humanAfter);

  if (moveVerbose.san.endsWith('#')) {
    return {
      grade: 'best',
      badge: '★ CHECKMATE',
      color: '#5ec691',
      allowRetry: false,
      comment: 'Clinical finish! You trapped the enemy King with zero escape squares.',
    };
  }

  let grade = 'best';
  let badge = '★ Best Move';
  let color = '#5ec691';
  let allowRetry = false;

  if (cpLoss <= 22) {
    grade = 'best';
    badge = '★ Strong Move';
    color = '#5ec691';
  } else if (cpLoss <= 60) {
    grade = 'good';
    badge = '✓ Good Move';
    color = '#7cc98a';
  } else if (cpLoss <= 125) {
    grade = 'inaccuracy';
    badge = '?! Inaccuracy';
    color = '#e0a952';
    allowRetry = true;
  } else if (cpLoss <= 250) {
    grade = 'mistake';
    badge = '? Mistake';
    color = '#e07a5f';
    allowRetry = true;
  } else {
    grade = 'blunder';
    badge = '?? Blunder';
    color = '#e05a68';
    allowRetry = true;
  }

  // Tailor educational explanation
  let comment = '';
  const newlyHanging = findThreatenedPlayerPieces(gameAfter, humanColor);

  if (grade === 'blunder' || grade === 'mistake') {
    if (newlyHanging.length > 0 && newlyHanging[0].piece >= KNIGHT) {
      comment = `Watch out—your ${newlyHanging[0].pieceName} is now exposed to capture! Consider taking this move back to defend or move it.`;
    } else {
      comment = `This move drops roughly ${(cpLoss / 100).toFixed(1)} pawns of value. Try clicking Takeback or Hint to spot the stronger continuation.`;
    }
  } else if (grade === 'inaccuracy') {
    if (moveVerbose.piece === QUEEN && plyCount <= 6 && !moveVerbose.isCapture) {
      comment = 'Bringing the Queen out very early lets enemy Knights and Bishops develop with tempo by attacking her.';
    } else {
      comment = 'Playable, though a slightly more active developing or centralizing move was available.';
    }
  } else {
    if (moveVerbose.isCastle) {
      comment = 'Excellent principle! Castling safeguards your King and brings your Rook toward the center.';
    } else if (
      (moveVerbose.piece === KNIGHT || moveVerbose.piece === BISHOP) &&
      plyCount <= 12
    ) {
      comment = `Great opening development—activating your ${PIECE_NAMES[moveVerbose.piece]} builds harmony.`;
    } else if (
      moveVerbose.piece === PAWN &&
      ['e4', 'd4', 'e5', 'd5'].includes(moveVerbose.toAlgebraic) &&
      plyCount <= 8
    ) {
      comment = 'Strong central control! Occupying the center restricts your opponent’s pieces.';
    } else if (moveVerbose.isCapture) {
      comment = 'Clean tactical exchange keeping the position in your favor.';
    } else {
      comment = 'Accurate, principled move that maintains piece coordination.';
    }
  }

  return { grade, badge, color, cpLoss, allowRetry, comment };
}
