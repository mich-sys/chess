// Background Web Worker for non-blocking AI search, live position evaluation, and coaching hints.

import { WHITE, START_FEN } from '../engine/constants.js';
import { getLevelById } from './levels.js';
import {
  buildGameFromMoves,
  searchBestMove,
  computeHint,
  clearSearchTables,
} from './search.js';

self.onmessage = (event) => {
  const msg = event.data;
  if (!msg || !msg.type) return;

  try {
    if (msg.type === 'clear') {
      clearSearchTables();
      self.postMessage({ type: 'cleared', id: msg.id });
      return;
    }

    if (msg.type === 'search') {
      const { id, initialFen = START_FEN, uciMoves = [], level = 3 } = msg;
      const game = buildGameFromMoves(initialFen, uciMoves);
      const levelCfg = getLevelById(level);
      const res = searchBestMove(game, levelCfg, {
        initialFen,
        uciMoves,
        onProgress: (prog) => {
          self.postMessage({ type: 'progress', id, ...prog });
        },
      });
      self.postMessage({ type: 'searchResult', id, ...res });
      return;
    }

    if (msg.type === 'hint') {
      const { id, initialFen = START_FEN, uciMoves = [] } = msg;
      const game = buildGameFromMoves(initialFen, uciMoves);
      const hint = computeHint(game, uciMoves, initialFen);
      self.postMessage({ type: 'hintResult', id, hint });
      return;
    }

    if (msg.type === 'evaluate') {
      const { id, initialFen = START_FEN, uciMoves = [] } = msg;
      const game = buildGameFromMoves(initialFen, uciMoves);
      const status = game.getGameStatus();
      if (status.over) {
        let whiteScoreCp = 0;
        let mateIn = null;
        if (status.reason === 'checkmate') {
          whiteScoreCp = status.outcome === 'white' ? 29000 : -29000;
          mateIn = status.outcome === 'white' ? 0 : 0;
        }
        self.postMessage({
          type: 'evalResult',
          id,
          whiteScoreCp,
          mateIn,
          over: true,
          outcome: status.outcome,
        });
        return;
      }

      const res = searchBestMove(
        game,
        {
          id: 4,
          maxDepth: 3,
          quiescenceDepth: 5,
          timeBudgetMs: 90,
          bookDepth: 0,
          richPositional: true,
          useTT: true,
          useLMR: false,
          noiseCp: 0,
        },
        { initialFen, uciMoves, forceFullSearch: true }
      );

      // Flip mateIn sign to always be from White's perspective for the UI Eval Bar
      const whiteMateIn = res.mateIn !== null
        ? (game.turn === WHITE ? res.mateIn : -res.mateIn)
        : null;

      self.postMessage({
        type: 'evalResult',
        id,
        whiteScoreCp: res.whiteScoreCp,
        mateIn: whiteMateIn,
        depth: res.depth,
      });
    }
  } catch (err) {
    self.postMessage({
      type: 'error',
      id: msg.id,
      message: err instanceof Error ? err.message : String(err),
    });
  }
};
