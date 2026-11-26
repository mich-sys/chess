import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessGame } from '../src/engine/board.js';
import { OPENING_LINES, detectOpening, pickBookMove } from '../src/ai/openings.js';
import { AI_LEVELS } from '../src/ai/levels.js';
import { searchBestMove, computeHint, clearSearchTables } from '../src/ai/search.js';

test('Every opening book line in OPENING_LINES consists solely of legal FIDE moves', () => {
  for (const line of OPENING_LINES) {
    const game = new ChessGame();
    for (let i = 0; i < line.moves.length; i++) {
      const uci = line.moves[i];
      const played = game.playMove(uci);
      assert.ok(played, `Illegal move '${uci}' at ply ${i + 1} in ${line.eco} ${line.name}`);
    }
  }
});

test('Opening detector identifies openings accurately and pickBookMove returns valid book move', () => {
  const ruy = ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'];
  const detected = detectOpening(ruy, true);
  assert.equal(detected.eco, 'C60');
  assert.equal(detected.name, 'Ruy Lopez');

  const game = new ChessGame();
  for (const m of ruy) game.playMove(m);
  const book = pickBookMove(game, ruy, 12);
  assert.ok(book && book.uci);
  assert.ok(game.resolveMove(book.uci));
});

test('All 6 AI levels return valid legal moves and higher levels find tactical mates', () => {
  clearSearchTables();

  // 1. Every level 1..6 plays a valid legal move from a rich middlegame
  const midFen = 'r1bq1rk1/ppp2ppp/2np1n2/2b1p3/2B1P3/2NP1N2/PPP2PPP/R1BQ1RK1 w - - 4 7';
  for (const lvl of AI_LEVELS) {
    const game = new ChessGame(midFen);
    const res = searchBestMove(game, { ...lvl, timeBudgetMs: Math.min(lvl.timeBudgetMs, 250) });
    assert.ok(res.bestMoveUci, `Level ${lvl.id} returned null move`);
    assert.ok(game.resolveMove(res.bestMoveUci), `Level ${lvl.id} returned illegal move ${res.bestMoveUci}`);
    assert.equal(res.mateIn, null, `Level ${lvl.id} falsely reported mate in balanced middlegame`);
    assert.ok(Math.abs(res.whiteScoreCp) < 600, `Level ${lvl.id} score out of normal centipawn bounds: ${res.whiteScoreCp}`);
  }

  // 2. Mate-in-1 (Scholar's Mate setup: Qxf7#)
  const mate1Fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5Q2/PPPP1PPP/RNB1K1NR w KQkq - 4 4';
  const mate1Game = new ChessGame(mate1Fen);
  const mate1Res = searchBestMove(mate1Game, AI_LEVELS[3]); // Level 4
  assert.equal(mate1Res.bestMoveUci, 'f3f7');
  assert.equal(mate1Res.mateIn, 1);

  // 3. Classic Philidor Smothered Mate-in-2 (Queen sacrifice: 1. Qg8+! Rxg8 2. Nf7#)
  const mate2Game = new ChessGame('r4r1k/6pp/7N/8/8/1Q6/6PP/6K1 w - - 0 1');
  const mate2Res = searchBestMove(mate2Game, AI_LEVELS[4]); // Level 5
  assert.equal(mate2Res.bestMoveUci, 'b3g8');
  assert.equal(mate2Res.mateIn, 2);

  // 4. Smart Hint API returns SAN + explanation
  const hint = computeHint(mate2Game);
  assert.equal(hint.uci, 'b3g8');
  assert.equal(hint.san, 'Qg8+');
  assert.match(hint.reason, /checkmate/i);
});
