import test from 'node:test';
import assert from 'node:assert/strict';
import { createMemoryStore, handleMpRequest } from '../src/server/mpCore.js';

test('Private Room lifecycle: create, join, spectator join, move validation, clocks, and timeout', async () => {
  const store = createMemoryStore();
  let now = 1000000;

  // 1. Alice creates a 3+2 standard room as White
  const createRes = await handleMpRequest(store, {
    action: 'create',
    playerId: 'alice-id',
    playerName: 'Alice',
    variant: 'standard',
    timeKey: '180+2',
    colorPref: 'white',
  }, now);
  assert.equal(createRes.ok, true);
  const code = createRes.room.code;
  assert.equal(code.length, 6);
  assert.equal(createRes.room.status, 'waiting');
  assert.equal(createRes.room.role, 'white');

  // 2. Bob joins -> seated as Black, match starts!
  now += 1000;
  const joinBob = await handleMpRequest(store, {
    action: 'join',
    code,
    playerId: 'bob-id',
    playerName: 'Bob',
  }, now);
  assert.equal(joinBob.ok, true);
  assert.equal(joinBob.room.status, 'playing');
  assert.equal(joinBob.room.role, 'black');

  // 3. Clara joins as 3rd visitor -> becomes Spectator!
  const joinSpec = await handleMpRequest(store, {
    action: 'join',
    code,
    playerId: 'clara-spec',
    playerName: 'Clara',
  }, now);
  assert.equal(joinSpec.room.role, 'spectator');
  assert.equal(joinSpec.room.spectatorCount, 1);
  assert.deepEqual(joinSpec.room.spectatorNames, ['Clara']);

  // Spectator cannot submit moves
  const specMove = await handleMpRequest(store, {
    action: 'move',
    code,
    playerId: 'clara-spec',
    playerName: 'Clara',
    uci: 'e2e4',
  }, now);
  assert.equal(specMove.ok, false);

  // Out-of-turn move by Bob rejected
  const wrongTurn = await handleMpRequest(store, {
    action: 'move',
    code,
    playerId: 'bob-id',
    playerName: 'Bob',
    uci: 'e7e5',
  }, now);
  assert.equal(wrongTurn.ok, false);

  // Illegal move by Alice rejected
  const illegalMove = await handleMpRequest(store, {
    action: 'move',
    code,
    playerId: 'alice-id',
    playerName: 'Alice',
    uci: 'e2e5',
  }, now);
  assert.equal(illegalMove.ok, false);

  // Valid move 1 by Alice (starts clocks!)
  now += 2000;
  const m1 = await handleMpRequest(store, {
    action: 'move',
    code,
    playerId: 'alice-id',
    playerName: 'Alice',
    uci: 'e2e4',
  }, now);
  assert.equal(m1.ok, true);
  assert.equal(m1.playedSan, 'e4');
  assert.deepEqual(m1.room.uciMoves, ['e2e4']);

  // Bob thinks 5s then plays e7e5 (180s - 5s + 2s inc = 177s)
  now += 5000;
  const m2 = await handleMpRequest(store, {
    action: 'move',
    code,
    playerId: 'bob-id',
    playerName: 'Bob',
    uci: 'e7e5',
  }, now);
  assert.equal(m2.ok, true);
  assert.equal(m2.room.clocks.blackMs, 177000);

  // Alice stalls 190 seconds -> flags on time during poll!
  now += 190000;
  const pollTimeout = await handleMpRequest(store, {
    action: 'poll',
    code,
    playerId: 'bob-id',
    playerName: 'Bob',
  }, now);
  assert.equal(pollTimeout.room.status, 'finished');
  assert.equal(pollTimeout.room.result.outcome, 'black');
  assert.equal(pollTimeout.room.result.reason, 'timeout');
  // Inactive spectator Clara was also pruned after >18s!
  assert.equal(pollTimeout.room.spectatorCount, 0);
});

test('Quick-Match Queue pairs two waiting players into a live room', async () => {
  const store = createMemoryStore();
  const now = 2000000;

  const q1 = await handleMpRequest(store, {
    action: 'quickmatch',
    playerId: 'p1',
    playerName: 'Marco',
    variant: 'standard',
    timeKey: '300+0',
  }, now);
  assert.equal(q1.status, 'searching');
  assert.equal(q1.queueSize, 1);

  const q2 = await handleMpRequest(store, {
    action: 'quickmatch',
    playerId: 'p2',
    playerName: 'Sofia',
    variant: 'standard',
    timeKey: '300+0',
  }, now + 500);
  assert.equal(q2.status, 'matched');
  assert.equal(q2.room.status, 'playing');

  // Next poll by p1 receives the exact same matched room
  const q1Matched = await handleMpRequest(store, {
    action: 'quickmatch',
    playerId: 'p1',
    playerName: 'Marco',
    variant: 'standard',
    timeKey: '300+0',
  }, now + 900);
  assert.equal(q1Matched.status, 'matched');
  assert.equal(q1Matched.room.code, q2.room.code);
  assert.notEqual(q1Matched.room.role, q2.room.role);
});

test('Draw offers, Instant Color-Swapping Rematch, Chat, and Emoji Reactions work end-to-end', async () => {
  const store = createMemoryStore();
  const now = 3000000;

  const created = await handleMpRequest(store, {
    action: 'create',
    playerId: 'w-id',
    playerName: 'WhitePlayer',
    colorPref: 'white',
    timeKey: 'none',
  }, now);
  const code = created.room.code;

  await handleMpRequest(store, {
    action: 'join',
    code,
    playerId: 'b-id',
    playerName: 'BlackPlayer',
  }, now + 100);

  // Chat & Emoji Reaction
  const chatRes = await handleMpRequest(store, {
    action: 'chat',
    code,
    playerId: 'w-id',
    playerName: 'WhitePlayer',
    text: 'Good luck, have fun!',
  }, now + 200);
  assert.equal(chatRes.room.chat.at(-1).text, 'Good luck, have fun!');

  const reactRes = await handleMpRequest(store, {
    action: 'react',
    code,
    playerId: 'b-id',
    playerName: 'BlackPlayer',
    emoji: '🔥',
  }, now + 300);
  assert.equal(reactRes.room.reactions.at(-1).emoji, '🔥');

  // Offer draw & accept draw
  const offer = await handleMpRequest(store, {
    action: 'offerDraw',
    code,
    playerId: 'w-id',
    playerName: 'WhitePlayer',
  }, now + 400);
  assert.equal(offer.room.drawOfferBy, 'white');

  const accept = await handleMpRequest(store, {
    action: 'respondDraw',
    code,
    playerId: 'b-id',
    playerName: 'BlackPlayer',
    accept: true,
  }, now + 500);
  assert.equal(accept.room.status, 'finished');
  assert.equal(accept.room.result.outcome, 'draw');

  // Instant Rematch votes -> game #2 starts with swapped colors!
  const rem1 = await handleMpRequest(store, {
    action: 'rematch',
    code,
    playerId: 'w-id',
    playerName: 'WhitePlayer',
  }, now + 600);
  assert.equal(rem1.room.status, 'finished');
  assert.equal(rem1.room.rematchVotes.white, true);

  const rem2 = await handleMpRequest(store, {
    action: 'rematch',
    code,
    playerId: 'b-id',
    playerName: 'BlackPlayer',
  }, now + 700);
  assert.equal(rem2.room.status, 'playing');
  assert.equal(rem2.room.gameNumber, 2);
  assert.equal(rem2.room.players.white.id, 'b-id');
  assert.equal(rem2.room.players.black.id, 'w-id');
});

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(__dirname);

test('Every DOM element ID referenced in src/main.js exists in index.html', async () => {
  const html = await fs.readFile(path.join(ROOT, 'index.html'), 'utf8');
  const mainJs = await fs.readFile(path.join(ROOT, 'src/main.js'), 'utf8');

  const htmlIds = new Set();
  for (const m of html.matchAll(/\bid="([^"]+)"/g)) {
    htmlIds.add(m[1]);
  }

  const missing = [];
  for (const m of mainJs.matchAll(/document\.getElementById\('([^']+)'\)/g)) {
    if (!htmlIds.has(m[1])) {
      missing.push(m[1]);
    }
  }

  assert.deepEqual(missing, [], `Missing element IDs in index.html: ${missing.join(', ')}`);
});
