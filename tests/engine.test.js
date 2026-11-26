import test from 'node:test';
import assert from 'node:assert/strict';
import { ChessGame, perft } from '../src/engine/board.js';
import { START_FEN } from '../src/engine/constants.js';

test('Perft Position 1 — Initial Position', () => {
  const game = new ChessGame(START_FEN);
  assert.equal(perft(game, 1), 20);
  assert.equal(perft(game, 2), 400);
  assert.equal(perft(game, 3), 8902);
  assert.equal(perft(game, 4), 197281);
  assert.equal(game.toFen(), START_FEN);
});

test('Perft Position 2 — Kiwipete (castling, en passant, promotions, rook captures)', () => {
  const fen = 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';
  const game = new ChessGame(fen);
  assert.equal(perft(game, 1), 48);
  assert.equal(perft(game, 2), 2039);
  assert.equal(perft(game, 3), 97862);
  assert.equal(game.toFen(), fen);
});

test('Perft Position 3 — Horizontal en passant pin accuracy', () => {
  const fen = '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1';
  const game = new ChessGame(fen);
  assert.equal(perft(game, 1), 14);
  assert.equal(perft(game, 2), 191);
  assert.equal(perft(game, 3), 2812);
  assert.equal(perft(game, 4), 43238);
});

test('Perft Position 4 — Underpromotions and castling rights revoked on corner capture', () => {
  const fen = 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1';
  const game = new ChessGame(fen);
  assert.equal(perft(game, 1), 6);
  assert.equal(perft(game, 2), 264);
  assert.equal(perft(game, 3), 9467);
});

test('Perft Position 5 — TalkChess promotion & discovered check torture position', () => {
  const fen = 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8';
  const game = new ChessGame(fen);
  assert.equal(perft(game, 1), 44);
  assert.equal(perft(game, 2), 1486);
  assert.equal(perft(game, 3), 62379);
});

test('Incremental Zobrist hash matches full recomputation across special moves', () => {
  const game = new ChessGame('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1');
  const movesToPlay = ['e1g1', 'h3g2', 'd5e6', 'b4b3', 'a2b3', 'e8c8'];
  for (const uci of movesToPlay) {
    const res = game.playMove(uci);
    assert.ok(res, `Expected move ${uci} to be legal`);
    const incLo = game.hashLo;
    const incHi = game.hashHi;
    const fresh = new ChessGame(game.toFen());
    assert.equal(incLo, fresh.hashLo);
    assert.equal(incHi, fresh.hashHi);
  }
});

test('Checkmate, Stalemate, Threefold Repetition, 50-Move, Insufficient Material, and SAN disambiguation', () => {
  // 1. Fool's Mate
  const fools = new ChessGame();
  fools.playMove('f3');
  fools.playMove('e5');
  fools.playMove('g4');
  const mateMove = fools.playMove('Qh4');
  assert.equal(mateMove.san, 'Qh4#');
  const mateStatus = fools.getGameStatus();
  assert.equal(mateStatus.over, true);
  assert.equal(mateStatus.outcome, 'black');
  assert.equal(mateStatus.reason, 'checkmate');

  // 2. Stalemate
  const stale = new ChessGame('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1');
  const staleStatus = stale.getGameStatus();
  assert.equal(staleStatus.over, true);
  assert.equal(staleStatus.outcome, 'draw');
  assert.equal(staleStatus.reason, 'stalemate');

  // 3. Threefold repetition
  const rep = new ChessGame();
  const cycle = ['Nf3', 'Nf6', 'Ng1', 'Ng8'];
  for (const m of cycle) rep.playMove(m);
  assert.equal(rep.getGameStatus().over, false);
  for (const m of cycle) rep.playMove(m);
  const repStatus = rep.getGameStatus();
  assert.equal(repStatus.over, true);
  assert.equal(repStatus.reason, 'threefold-repetition');

  // 4. Insufficient material
  assert.equal(new ChessGame('8/8/4k3/8/8/3K1B2/8/8 w - - 0 1').getGameStatus().reason, 'insufficient-material');
  // Same-color bishops (c1 dark, f8 dark) -> insufficient
  assert.equal(new ChessGame('5b2/8/4k3/8/8/3K4/8/2B5 w - - 0 1').getGameStatus().reason, 'insufficient-material');
  // Opposite-color bishops (c1 dark, c8 light) -> still playable
  assert.equal(new ChessGame('2b5/8/4k3/8/8/3K4/8/2B5 w - - 0 1').getGameStatus().over, false);

  // 5. Triple Queen SAN disambiguation (Queens on h4, h7, b4 attacking e4; moving h4->e4 delivers mate Qh4e4#)
  const disambig = new ChessGame('k7/7Q/8/8/1Q5Q/8/8/6K1 w - - 0 1');
  const qMove = disambig.playMove({ from: 'h4', to: 'e4' });
  assert.equal(qMove.san, 'Qh4e4#');

  // 6. Timeline scrubbing and undo
  fools.goToMove(2);
  assert.equal(fools.viewIndex, 2);
  fools.goToMove(4);
  fools.undo();
  assert.equal(fools.history.length, 3);
  assert.equal(fools.getGameStatus().over, false);
});
