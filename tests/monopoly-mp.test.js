import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore } from '../src/server/mpCore.js';
import { handleMonoMpRequest } from '../src/server/monoMpCore.js';
import { PHASES } from '../src/monopoly/engine.js';

function makeDice(seq) {
  let i = 0;
  return () => {
    const pair = seq[i % seq.length];
    i += 1;
    return pair;
  };
}

test('Monopoly MP lobby: create, join, update_seat, add_ai/remove_ai, spectator, and start', async () => {
  const store = createMemoryStore();
  let now = 1000000;

  // 1. Host creates 3-seat room
  const cRes = await handleMonoMpRequest(store, {
    action: 'create',
    playerId: 'host-1',
    playerName: 'Michael',
    token: 'crown',
    color: '#a78bfa',
    maxPlayers: 3,
  }, now);
  assert.equal(cRes.ok, true);
  const code = cRes.room.code;
  assert.equal(code.length, 6);
  assert.equal(cRes.room.status, 'lobby');
  assert.equal(cRes.room.isHost, true);
  assert.equal(cRes.room.seats[0].token, 'crown');
  assert.equal(cRes.room.seats[0].color, '#a78bfa');

  // 2. Guest joins with colliding token/color -> auto-assigned distinct ones
  const jRes = await handleMonoMpRequest(store, {
    action: 'join',
    code,
    playerId: 'guest-2',
    playerName: 'Elena',
    token: 'crown',
    color: '#a78bfa',
  }, now + 100);
  assert.equal(jRes.ok, true);
  assert.equal(jRes.room.role, 'player');
  assert.equal(jRes.room.mySeatId, 'p2');
  assert.notEqual(jRes.room.seats[1].token, 'crown');
  assert.notEqual(jRes.room.seats[1].color, '#a78bfa');

  // 3. Guest updates seat name
  const uRes = await handleMonoMpRequest(store, {
    action: 'update_seat',
    code,
    playerId: 'guest-2',
    playerName: 'Elena R.',
    token: 'ship',
  }, now + 200);
  assert.equal(uRes.ok, true);
  assert.equal(uRes.room.seats[1].name, 'Elena R.');
  assert.equal(uRes.room.seats[1].token, 'ship');

  // 4. Host adds AI bot to 3rd seat, then 4th visitor becomes Spectator
  const aiRes = await handleMonoMpRequest(store, {
    action: 'add_ai',
    code,
    playerId: 'host-1',
    aiLevel: 'savvy',
  }, now + 300);
  assert.equal(aiRes.ok, true);
  assert.equal(aiRes.room.seats.length, 3);
  assert.equal(aiRes.room.seats[2].isAI, true);

  const specRes = await handleMonoMpRequest(store, {
    action: 'join',
    code,
    playerId: 'spec-9',
    playerName: 'Watcher',
  }, now + 400);
  assert.equal(specRes.ok, true);
  assert.equal(specRes.room.role, 'spectator');
  assert.equal(specRes.room.spectatorCount, 1);

  // Non-host cannot start
  const badStart = await handleMonoMpRequest(store, {
    action: 'start',
    code,
    playerId: 'guest-2',
  }, now + 500);
  assert.equal(badStart.ok, false);

  // Host starts
  const sRes = await handleMonoMpRequest(store, {
    action: 'start',
    code,
    playerId: 'host-1',
  }, now + 600);
  assert.equal(sRes.ok, true);
  assert.equal(sRes.room.status, 'playing');
  assert.equal(sRes.room.engineState.players.length, 3);

  // Spectator pruning after >18s
  const pollRes = await handleMonoMpRequest(store, {
    action: 'poll',
    code,
    playerId: 'host-1',
  }, now + 25000);
  assert.equal(pollRes.room.spectatorCount, 0);
});

test('Monopoly MP gameplay authorization, AI stepping, trading, and chat', async () => {
  const store = createMemoryStore();
  let now = 2000000;
  const diceRoller = makeDice([
    [1, 2], // p1 -> Baltic Ave ($60)
    [4, 2], // p2 -> Oriental Ave ($100)
    [3, 5], // AI p3 -> Vermont Ave ($100)
  ]);

  const cRes = await handleMonoMpRequest(store, {
    action: 'create',
    playerId: 'p1-id',
    playerName: 'Alice',
    token: 'tophat',
    color: '#d8ad5b',
    maxPlayers: 3,
  }, now);
  const code = cRes.room.code;

  await handleMonoMpRequest(store, {
    action: 'join',
    code,
    playerId: 'p2-id',
    playerName: 'Bob',
    token: 'car',
    color: '#e05a68',
  }, now + 10);

  await handleMonoMpRequest(store, {
    action: 'add_ai',
    code,
    playerId: 'p1-id',
    aiLevel: 'savvy',
  }, now + 20);

  await handleMonoMpRequest(store, {
    action: 'start',
    code,
    playerId: 'p1-id',
  }, now + 30, { diceRoller });

  // Out-of-turn roll rejected
  const wrongTurn = await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p2-id',
    moveType: 'roll',
  }, now + 40, { diceRoller });
  assert.equal(wrongTurn.ok, false);

  // Alice rolls -> Baltic Ave -> buys -> ends turn
  const r1 = await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p1-id',
    moveType: 'roll',
  }, now + 50, { diceRoller });
  assert.equal(r1.ok, true);
  assert.equal(r1.room.engineState.phase, PHASES.BUY_OR_AUCTION);
  assert.equal(r1.room.lastEvent.type, 'roll');
  assert.deepEqual(r1.room.lastEvent.dice, [1, 2]);

  const b1 = await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p1-id',
    moveType: 'buy',
  }, now + 60);
  assert.equal(b1.ok, true);
  assert.equal(b1.room.engineState.properties[3].ownerId, 'p1');

  const e1 = await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p1-id',
    moveType: 'end_turn',
  }, now + 70);
  assert.equal(e1.ok, true);
  assert.equal(e1.room.engineState.currentPlayerIndex, 1);

  // Bob rolls -> Oriental -> buys -> ends turn
  await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p2-id',
    moveType: 'roll',
  }, now + 80, { diceRoller });
  await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p2-id',
    moveType: 'buy',
  }, now + 90);
  await handleMonoMpRequest(store, {
    action: 'game_action',
    code,
    playerId: 'p2-id',
    moveType: 'end_turn',
  }, now + 100);

  // AI step 1: rolls
  const aiRoll = await handleMonoMpRequest(store, {
    action: 'step_ai',
    code,
    playerId: 'p1-id',
  }, now + 110, { diceRoller });
  assert.equal(aiRoll.ok, true);
  assert.equal(aiRoll.room.lastEvent.type, 'ai_roll');

  // AI step 2 & 3: buys & ends turn back to p1
  await handleMonoMpRequest(store, { action: 'step_ai', code, playerId: 'p1-id' }, now + 120);
  const aiEnd = await handleMonoMpRequest(store, { action: 'step_ai', code, playerId: 'p1-id' }, now + 130);
  assert.equal(aiEnd.room.engineState.currentPlayerIndex, 0);

  // Human-to-Human online trading: Alice proposes Baltic Ave + $50 for Oriental Ave
  const propRes = await handleMonoMpRequest(store, {
    action: 'propose_trade',
    code,
    playerId: 'p1-id',
    offer: {
      toId: 'p2',
      giveCash: 50,
      receiveCash: 0,
      giveTiles: [3],
      receiveTiles: [6],
    },
  }, now + 140);
  assert.equal(propRes.ok, true);
  assert.equal(propRes.pending, true);
  assert.equal(propRes.room.pendingTrade.fromId, 'p1');

  // Alice cannot accept her own offer
  const selfAccept = await handleMonoMpRequest(store, {
    action: 'respond_trade',
    code,
    playerId: 'p1-id',
    accept: true,
  }, now + 150);
  assert.equal(selfAccept.ok, false);

  // Bob accepts trade -> ownership swaps cleanly!
  const bobAccept = await handleMonoMpRequest(store, {
    action: 'respond_trade',
    code,
    playerId: 'p2-id',
    accept: true,
  }, now + 160);
  assert.equal(bobAccept.ok, true);
  assert.equal(bobAccept.room.pendingTrade, null);
  assert.equal(bobAccept.room.engineState.properties[6].ownerId, 'p1');
  assert.equal(bobAccept.room.engineState.properties[3].ownerId, 'p2');

  // Chat message
  const chatRes = await handleMonoMpRequest(store, {
    action: 'chat',
    code,
    playerId: 'p2-id',
    text: 'Good trade!',
  }, now + 170);
  assert.equal(chatRes.ok, true);
  assert.equal(chatRes.room.chat.at(-1).text, 'Good trade!');
});
