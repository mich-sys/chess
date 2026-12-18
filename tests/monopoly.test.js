import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BOARD_TILES, COLOR_GROUPS, PLAYER_COLORS, TOKEN_PRESETS } from '../src/monopoly/boardData.js';
import { CHANCE_CARDS, CHEST_CARDS, shuffleIds } from '../src/monopoly/cards.js';
import { MonopolyEngine, PHASES, MAX_BANK_HOUSES, MAX_BANK_HOTELS } from '../src/monopoly/engine.js';
import { stepAI, evaluateTradeOffer } from '../src/monopoly/ai.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(__dirname);

function makeScriptedDice(sequence) {
  let idx = 0;
  return () => {
    const pair = sequence[idx % sequence.length];
    idx += 1;
    return pair;
  };
}

test('Board data has 40 tiles with unique perimeter coordinates and valid color groups', () => {
  assert.equal(BOARD_TILES.length, 40);
  const coords = new Set();
  for (const t of BOARD_TILES) {
    assert.ok(t.row >= 1 && t.row <= 11);
    assert.ok(t.col >= 1 && t.col <= 11);
    const isPerimeter = t.row === 1 || t.row === 11 || t.col === 1 || t.col === 11;
    assert.equal(isPerimeter, true, `Tile ${t.id} not on perimeter`);
    coords.add(`${t.row},${t.col}`);
  }
  assert.equal(coords.size, 40);
  assert.equal(CHANCE_CARDS.length, 16);
  assert.equal(CHEST_CARDS.length, 16);
  const shuffled = shuffleIds(CHANCE_CARDS.map((c) => c.id), () => 0.42);
  assert.equal(new Set(shuffled).size, 16);
});

test('Passing GO, Double GO, doubles extra turn, and 3 consecutive doubles to Jail', () => {
  const engine = new MonopolyEngine({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
    ],
    diceRoller: makeScriptedDice([
      [2, 2], // doubles #1 -> pos 4 (Income Tax -$200)
      [3, 3], // doubles #2 -> pos 10 (Just Visiting)
      [1, 1], // doubles #3 -> straight to Jail!
    ]),
  });

  const r1 = engine.rollDice();
  assert.equal(r1.ok, true);
  assert.equal(engine.currentPlayer.position, 4);
  assert.equal(engine.currentPlayer.cash, 1300); // 1500 - 200 tax
  assert.equal(engine.phase, PHASES.PRE_ROLL); // extra roll for doubles

  const r2 = engine.rollDice();
  assert.equal(r2.ok, true);
  assert.equal(engine.currentPlayer.position, 10);
  assert.equal(engine.currentPlayer.inJail, false);
  assert.equal(engine.phase, PHASES.PRE_ROLL);

  const r3 = engine.rollDice();
  assert.equal(r3.jailed, true);
  assert.equal(engine.currentPlayer.inJail, true);
  assert.equal(engine.currentPlayer.position, 10);
  assert.equal(engine.phase, PHASES.POST_ROLL);

  // Double GO rule check
  const dgEngine = new MonopolyEngine({
    players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob' }],
    rules: { doubleGo: true },
    diceRoller: makeScriptedDice([[3, 2]]),
  });
  dgEngine.players[0].position = 35;
  dgEngine.rollDice();
  assert.equal(dgEngine.currentPlayer.position, 0);
  assert.equal(dgEngine.currentPlayer.cash, 1900); // 1500 + 400
});

test('Jail flow: pay $50 bail, use Get Out of Jail Free card, and 3rd failed roll forced bail', () => {
  let seed = 42;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  const engine = new MonopolyEngine({
    players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob' }],
    rng,
    diceRoller: makeScriptedDice([
      [1, 2], // fail 1
      [3, 4], // fail 2
      [2, 5], // fail 3 -> forced $50 bail and move 7 to tile 17 (Chest)
    ]),
  });

  engine.players[0].inJail = true;
  engine.players[0].position = 10;

  engine.rollDice();
  assert.equal(engine.players[0].inJail, true);
  assert.equal(engine.players[0].jailTurns, 1);
  engine.currentPlayerIndex = 0;
  engine.phase = PHASES.PRE_ROLL;

  engine.rollDice();
  assert.equal(engine.players[0].jailTurns, 2);
  engine.currentPlayerIndex = 0;
  engine.phase = PHASES.PRE_ROLL;

  engine.rollDice();
  assert.equal(engine.players[0].inJail, false);
  assert.equal(engine.players[0].position, 17);

  // Card escape
  engine.players[0].inJail = true;
  engine.players[0].jailFreeCards.push('ch_jail_free');
  const countBefore = engine.players[0].jailFreeCards.length;
  engine.phase = PHASES.PRE_ROLL;
  const used = engine.useJailCard();
  assert.equal(used.ok, true);
  assert.equal(engine.players[0].inJail, false);
  assert.equal(engine.players[0].jailFreeCards.length, countBefore - 1);
});

test('Property purchase, Live Auction bidding, and Rent calculation (monopoly, railroads, utilities)', () => {
  const engine = new MonopolyEngine({
    players: [
      { id: 'p1', name: 'Alice' },
      { id: 'p2', name: 'Bob' },
      { id: 'p3', name: 'Clara' },
    ],
    diceRoller: makeScriptedDice([[1, 2]]), // lands on Baltic Ave (tile 3)
  });

  engine.rollDice();
  assert.equal(engine.phase, PHASES.BUY_OR_AUCTION);
  assert.equal(engine.pendingBuyTileId, 3);

  // Decline -> opens auction starting with p2
  const dec = engine.declineBuyProperty();
  assert.equal(dec.auctionStarted, true);
  assert.equal(engine.phase, PHASES.AUCTION);
  assert.equal(engine.getCurrentAuctionBidderId(), 'p2');

  assert.equal(engine.placeBid('p2', 40).ok, true);
  assert.equal(engine.getCurrentAuctionBidderId(), 'p3');
  assert.equal(engine.passAuction('p3').ok, true);
  assert.equal(engine.getCurrentAuctionBidderId(), 'p1');
  assert.equal(engine.passAuction('p1').ok, true);

  // p2 wins Baltic Ave for $40
  assert.equal(engine.phase, PHASES.POST_ROLL);
  assert.equal(engine.properties[3].ownerId, 'p2');
  assert.equal(engine.players[1].cash, 1460);

  // Give p2 Mediterranean Ave (tile 1) too -> monopoly doubles rent on Baltic from 4 -> 8
  engine.properties[1].ownerId = 'p2';
  assert.equal(engine.calculateRent(3, 7), 8);

  // Railroads & Utilities
  engine.properties[5].ownerId = 'p1';
  engine.properties[15].ownerId = 'p1';
  assert.equal(engine.calculateRent(5, 6), 50);
  assert.equal(engine.calculateRent(5, 6, { railroadMultiplier: 2 }), 100);

  engine.properties[12].ownerId = 'p1';
  assert.equal(engine.calculateRent(12, 8), 32);
  engine.properties[28].ownerId = 'p1';
  assert.equal(engine.calculateRent(12, 8), 80);
});

test('Even building/selling, 32-house/12-hotel bank supply, and mortgage interest', () => {
  const engine = new MonopolyEngine({
    players: [{ id: 'p1', name: 'Alice' }, { id: 'p2', name: 'Bob' }],
  });
  engine.properties[1].ownerId = 'p1';
  engine.properties[3].ownerId = 'p1';

  // Must build evenly
  assert.equal(engine.buildHouse('p1', 1).ok, true);
  assert.equal(engine.buildHouse('p1', 1).ok, false); // tile 3 still has 0
  assert.equal(engine.buildHouse('p1', 3).ok, true);

  // Cannot mortgage while group has houses
  assert.equal(engine.mortgageProperty('p1', 1).ok, false);

  // Build up to hotels on both Brown tiles
  for (let i = 0; i < 4; i++) {
    assert.equal(engine.buildHouse('p1', 1).ok, true);
    assert.equal(engine.buildHouse('p1', 3).ok, true);
  }
  assert.equal(engine.properties[1].houses, 5);
  assert.equal(engine.properties[3].houses, 5);
  assert.equal(engine.bankHotels, MAX_BANK_HOTELS - 2);
  assert.equal(engine.bankHouses, MAX_BANK_HOUSES);

  // Graceful hotel liquidation when bank has < 4 houses
  engine.bankHouses = 1;
  assert.equal(engine.sellHouse('p1', 1).ok, true);
  assert.equal(engine.properties[1].houses, 0);
  assert.equal(engine.bankHotels, MAX_BANK_HOTELS - 1);

  // Sell remaining hotel normally (with enough houses restored)
  engine.bankHouses = 10;
  while (engine.properties[3].houses > 0) {
    assert.equal(engine.sellHouse('p1', 3).ok, true);
  }

  // Mortgage & unmortgage (30 -> +30, unmortgage ceil(33) = 33)
  const cashBefore = engine.players[0].cash;
  assert.equal(engine.mortgageProperty('p1', 1).ok, true);
  assert.equal(engine.players[0].cash, cashBefore + 30);
  assert.equal(engine.unmortgageProperty('p1', 1).ok, true);
  assert.equal(engine.players[0].cash, cashBefore + 30 - 33);
});

test('Debt resolution, asset liquidation, bankruptcy transfer, and Game Over', () => {
  const engine = new MonopolyEngine({
    players: [
      { id: 'p1', name: 'Alice', cash: 40 },
      { id: 'p2', name: 'Bob', cash: 1500 },
    ],
    diceRoller: makeScriptedDice([[4, 5]]), // p1 moves 0 -> 9 (Conn. Ave)
  });

  // p2 owns Connecticut Ave (tile 9) with 3 houses -> rent is $300
  engine.properties[6].ownerId = 'p2';
  engine.properties[8].ownerId = 'p2';
  engine.properties[9].ownerId = 'p2';
  engine.properties[9].houses = 3;

  // Give p1 Boardwalk (mortgage $200) + Park Place (mortgage $175) -> enough to survive!
  engine.properties[37].ownerId = 'p1';
  engine.properties[39].ownerId = 'p1';

  engine.rollDice();
  assert.equal(engine.phase, PHASES.DEBT_RESOLUTION);
  assert.equal(engine.debt.amount, 300);

  // Mortgage both to cover $300 (40 + 200 + 175 = 415)
  assert.equal(engine.mortgageProperty('p1', 39).ok, true);
  assert.equal(engine.mortgageProperty('p1', 37).ok, true);
  assert.equal(engine.payDebt().ok, true);
  assert.equal(engine.players[0].cash, 115);
  assert.equal(engine.players[1].cash, 1800);
  assert.equal(engine.phase, PHASES.POST_ROLL);

  // Now force unpayable debt -> bankruptcy -> Game Over
  engine.endTurn();
  engine.currentPlayerIndex = 0;
  engine.phase = PHASES.PRE_ROLL;
  engine.players[0].cash = 10;
  engine.players[0].position = 0;
  engine.rollDice(); // lands on tile 9 again, owes $300, max liquidatable is $10
  assert.equal(engine.phase, PHASES.DEBT_RESOLUTION);
  const bRes = engine.declareBankruptcy();
  assert.equal(bRes.gameOver, true);
  assert.equal(engine.phase, PHASES.GAME_OVER);
  assert.equal(engine.winnerId, 'p2');
  assert.equal(engine.properties[39].ownerId, 'p2');
});

test('Trading validation, AI evaluation, and serialization round-trip', () => {
  const engine = new MonopolyEngine({
    players: [
      { id: 'p1', name: 'Human', isAI: false },
      { id: 'p2', name: 'SavvyAI', isAI: true, aiLevel: 'savvy' },
    ],
  });

  engine.properties[1].ownerId = 'p1'; // Brown 1
  engine.properties[3].ownerId = 'p2'; // Brown 2 (would give Human monopoly)

  // Lowball trade should be rejected by Savvy AI
  const lowball = {
    fromId: 'p1',
    toId: 'p2',
    giveCash: 30,
    receiveCash: 0,
    giveTiles: [],
    receiveTiles: [3],
  };
  assert.equal(evaluateTradeOffer(engine, lowball).accept, false);

  // Generous trade should be accepted and execute cleanly
  const fair = {
    fromId: 'p1',
    toId: 'p2',
    giveCash: 250,
    receiveCash: 0,
    giveTiles: [],
    receiveTiles: [3],
  };
  assert.equal(evaluateTradeOffer(engine, fair).accept, true);
  assert.equal(engine.executeTrade(fair).ok, true);
  assert.equal(engine.properties[3].ownerId, 'p1');
  assert.equal(engine.players[0].cash, 1250);
  assert.equal(engine.players[1].cash, 1750);

  // Serialization round-trip
  const snap = engine.serialize();
  const restored = MonopolyEngine.deserialize(snap);
  assert.deepEqual(restored.serialize(), snap);
});

test('150-turn AI-vs-AI simulation preserves all Monopoly invariants', () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const engine = new MonopolyEngine({
    players: [
      { id: 'a1', name: 'Casual', isAI: true, aiLevel: 'casual', token: 'tophat' },
      { id: 'a2', name: 'Savvy', isAI: true, aiLevel: 'savvy', token: 'car' },
      { id: 'a3', name: 'Tycoon', isAI: true, aiLevel: 'tycoon', token: 'ship' },
    ],
    rng,
  });

  let steps = 0;
  while (engine.turnNumber <= 150 && engine.phase !== PHASES.GAME_OVER && steps < 4000) {
    const res = stepAI(engine);
    assert.equal(res.acted, true, `AI stalled in phase ${engine.phase}`);
    steps += 1;

    assert.ok(engine.bankHouses >= 0 && engine.bankHouses <= MAX_BANK_HOUSES);
    assert.ok(engine.bankHotels >= 0 && engine.bankHotels <= MAX_BANK_HOTELS);
    for (const p of engine.getActivePlayers()) {
      assert.ok(p.cash >= 0, `${p.name} ended step with negative cash: ${p.cash}`);
    }
  }

  assert.ok(steps > 50, 'Simulation progressed cleanly');
});

test('Custom player colors and tokens persist through MonopolyEngine and serialization', () => {
  assert.equal(PLAYER_COLORS.length, 8);
  assert.equal(TOKEN_PRESETS.length, 8);

  const engine = new MonopolyEngine({
    players: [
      { id: 'u1', name: 'Michael', isAI: false, token: 'crown', color: '#a78bfa' },
      { id: 'u2', name: 'Bot1', isAI: true, aiLevel: 'savvy', token: 'ship', color: '#2dd4bf' },
      { id: 'u3', name: 'Bot2', isAI: true, aiLevel: 'tycoon', token: 'diamond', color: '#f472b6' },
      { id: 'u4', name: 'Bot3', isAI: true, aiLevel: 'casual', token: 'boot', color: '#e05a68' },
    ],
  });

  assert.equal(engine.players[0].token, 'crown');
  assert.equal(engine.players[0].tokenIcon, '👑');
  assert.equal(engine.players[0].color, '#a78bfa');
  assert.equal(engine.players.length, 4);

  const restored = MonopolyEngine.deserialize(engine.serialize());
  assert.equal(restored.players[0].token, 'crown');
  assert.equal(restored.players[0].color, '#a78bfa');
  assert.equal(restored.players[3].color, '#e05a68');
});

test('Every DOM element ID referenced in src/monopoly/ui.js and src/suite.js exists in index.html', async () => {
  const html = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8');
  const htmlIds = new Set();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    htmlIds.add(m[1]);
  }

  for (const rel of ['src/monopoly/ui.js', 'src/suite.js']) {
    const src = await fs.readFile(path.join(ROOT, rel), 'utf8');
    const missing = [];
    for (const m of src.matchAll(/document\.getElementById\('([^']+)'\)/g)) {
      if (!htmlIds.has(m[1])) {
        missing.push(m[1]);
      }
    }
    assert.deepEqual(missing, [], `Missing element IDs for ${rel}: ${missing.join(', ')}`);
  }
});
