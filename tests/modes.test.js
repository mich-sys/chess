import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessGame } from '../src/engine/board.js';
import { START_FEN, WHITE } from '../src/engine/constants.js';
import { generateChess960Fen, STANDARD_960_ID } from '../src/engine/chess960.js';
import { ACADEMY_LESSONS } from '../src/modes/academy.js';
import { findThreatenedPlayerPieces, classifyPlayerMove } from '../src/modes/teacher.js';
import { PUZZLE_BANK } from '../src/modes/puzzles.js';
import { computeMatchAccuracy, renderEvalGraphSvg } from '../src/ui/accuracy.js';

test('Chess960 generator produces 960 unique valid Fischer Random setups and ID 518 equals Standard Chess', () => {
  const seen = new Set();
  for (let id = 0; id < 960; id++) {
    const { fen, whiteRank } = generateChess960Fen(id);
    seen.add(whiteRank);

    // Opposite-color bishops
    const firstB = whiteRank.indexOf('B');
    const secondB = whiteRank.lastIndexOf('B');
    assert.notEqual(firstB % 2, secondB % 2, `Bishops on same color in 960 #${id}: ${whiteRank}`);

    // King strictly between Rooks
    const firstR = whiteRank.indexOf('R');
    const lastR = whiteRank.lastIndexOf('R');
    const kingPos = whiteRank.indexOf('K');
    assert.ok(firstR < kingPos && kingPos < lastR, `King not between Rooks in 960 #${id}: ${whiteRank}`);

    // Loads cleanly into ChessGame (18..21 legal opening moves depending on corner knights / adjacent K-R 960 castle!)
    const g = new ChessGame(fen);
    const nMoves = g.generateLegalMoves().length;
    assert.ok(nMoves >= 18 && nMoves <= 21, `Unexpected initial move count ${nMoves} in 960 #${id}`);
  }
  assert.equal(seen.size, 960);
  assert.equal(generateChess960Fen(STANDARD_960_ID).fen, START_FEN);
});

test('Chess960 castling works when King starts on g1 or f1 and preserves Zobrist hashes', () => {
  // King on g1 (62), Rook on h1 (63) and a1 (56)
  const fen = 'r5kr/pppppppp/8/8/8/8/PPPPPPPP/R5KR w KQkq - 0 1';
  const g = new ChessGame(fen);
  assert.equal(g.chess960, true);

  // Kingside castle O-O: King stays on g1, Rook hops h1 -> f1!
  const ks = g.playMove('O-O');
  assert.ok(ks, 'Expected O-O to be legal from g1/h1 in Chess960');
  assert.equal(ks.san, 'O-O');
  assert.equal(g.toFen().split(' ')[0].endsWith('/R4RK1'), true);

  const fresh = new ChessGame(g.toFen());
  assert.equal(g.hashLo, fresh.hashLo);
  assert.equal(g.hashHi, fresh.hashHi);

  // Undo restores exact starting FEN
  g.undo();
  assert.equal(g.toFen(), fen);

  // Queenside castle O-O-O: King glides g1 -> c1, Rook glides a1 -> d1!
  const qs = g.playMove('O-O-O');
  assert.ok(qs, 'Expected O-O-O to be legal from g1/a1 in Chess960');
  assert.equal(g.toFen().split(' ')[0].endsWith('/2KR3R'), true);
});

test('All 14 Teacher Academy lessons and steps have legal FENs, pre-moves, and accepted moves', () => {
  assert.equal(ACADEMY_LESSONS.length, 14);
  for (const lesson of ACADEMY_LESSONS) {
    for (let s = 0; s < lesson.steps.length; s++) {
      const step = lesson.steps[s];
      const g = new ChessGame(step.fen);
      if (step.preMoveUci) {
        const pre = g.playMove(step.preMoveUci);
        assert.ok(pre, `Illegal preMoveUci '${step.preMoveUci}' in lesson ${lesson.id} step ${s + 1}`);
      }
      for (const accUci of step.acceptedMoves) {
        const clone = g.clone();
        const played = clone.playMove(accUci);
        assert.ok(played, `Illegal acceptedMove '${accUci}' in lesson ${lesson.id} step ${s + 1}`);
      }
    }
  }
});

test('All 24 Puzzle Rush puzzles load cleanly and execute full legal tactical solution lines', () => {
  assert.equal(PUZZLE_BANK.length, 24);
  for (const pz of PUZZLE_BANK) {
    const g = new ChessGame(pz.fen);
    assert.ok(pz.solution.length >= 1 && pz.solution.length % 2 === 1, `Invalid solution length in ${pz.id}`);
    for (let i = 0; i < pz.solution.length; i++) {
      const uci = pz.solution[i];
      const played = g.playMove(uci);
      assert.ok(played, `Illegal move '${uci}' at step ${i + 1} of puzzle ${pz.id} (${pz.title})`);
    }
  }
});

test('Live Teacher Coach threat detector and Move Accuracy analyzer work accurately', () => {
  // White Knight on e5 undefended and attacked by Black Knight on c6
  const g = new ChessGame('r1bqkbnr/pppp1ppp/2n5/4N3/4P3/8/PPPP1PPP/RNBQKB1R w KQkq - 1 3');
  const threats = findThreatenedPlayerPieces(g, WHITE);
  assert.equal(threats.length, 1);
  assert.equal(threats[0].pieceName, 'Knight');

  const move = g.playMove('Nxc6');
  const grade = classifyPlayerMove({
    prevWhiteCp: 10,
    nextWhiteCp: 25,
    humanColor: WHITE,
    moveVerbose: move,
    plyCount: 5,
    gameAfter: g,
  });
  assert.equal(grade.grade, 'best');

  const acc = computeMatchAccuracy([15, 20, -180, -170], [
    { color: WHITE },
    { color: -WHITE },
    { color: WHITE },
  ], WHITE);
  assert.ok(acc.humanAccuracy > 0 && acc.humanAccuracy <= 100);
  const svg = renderEvalGraphSvg([0, 45, -120, 300], 2);
  assert.match(svg, /<svg/);
});
