// Server-authoritative Multiplayer Room, Quick-Match Queue, Chat, Reactions, Draw/Rematch & Spectator Core.
// Runs identically inside local `server.mjs` (in-memory adapter) and `netlify/functions/mp.mjs` (@netlify/blobs).

import { WHITE, BLACK, START_FEN, QUEEN, ROOK, BISHOP, KNIGHT } from '../engine/constants.js';
import { ChessGame } from '../engine/board.js';
import { generateChess960Fen } from '../engine/chess960.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SPECTATOR_TTL_MS = 18000;
const QUEUE_TTL_MS = 14000;
const MAX_CHAT_MESSAGES = 50;
const MAX_REACTIONS = 16;

export function createMemoryStore() {
  const map = new Map();
  return {
    async getJSON(key) {
      const raw = map.get(key);
      return raw ? JSON.parse(raw) : null;
    },
    async setJSON(key, val) {
      map.set(key, JSON.stringify(val));
    },
    async deleteKey(key) {
      map.delete(key);
    },
  };
}

function randomRoomCode() {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}

function sanitizeName(name, fallback = 'Player') {
  const cleaned = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 22);
  return cleaned || fallback;
}

function parseTimeKey(timeKey) {
  if (!timeKey || timeKey === 'none') {
    return { timeKey: 'none', timeEnabled: false, baseMs: 0, incMs: 0 };
  }
  const [secStr, incStr = '0'] = String(timeKey).split('+');
  const baseSec = Math.max(30, Math.min(7200, parseInt(secStr, 10) || 300));
  const incSec = Math.max(0, Math.min(60, parseInt(incStr, 10) || 0));
  return {
    timeKey: `${baseSec}+${incSec}`,
    timeEnabled: true,
    baseMs: baseSec * 1000,
    incMs: incSec * 1000,
  };
}

function buildInitialSetup(variant = 'standard') {
  if (variant === 'chess960') {
    let g = generateChess960Fen();
    if (g.id === 518) g = generateChess960Fen(421);
    return { variant: 'chess960', chess960Id: g.id, initialFen: g.fen };
  }
  return { variant: 'standard', chess960Id: null, initialFen: START_FEN };
}

function reconstructGame(room) {
  const g = new ChessGame(room.initialFen || START_FEN);
  for (const uci of room.uciMoves) {
    g.playMove(uci);
  }
  return g;
}

function sideHasMatingMaterial(game, color) {
  let knights = 0;
  let bishops = 0;
  for (let sq = 0; sq < 64; sq++) {
    const p = game.board[sq];
    if (p * color <= 0) continue;
    const absP = Math.abs(p);
    if (absP === QUEEN || absP === ROOK || absP === 1) return true;
    if (absP === KNIGHT) knights++;
    if (absP === BISHOP) bishops++;
  }
  return bishops >= 2 || (bishops >= 1 && knights >= 1) || knights >= 2;
}

function syncClocksAndCheckTimeout(room, now) {
  if (!room.timeEnabled || room.status !== 'playing') return false;
  // Clocks start ticking after White makes move 1
  if (room.uciMoves.length === 0 || !room.clocks.lastMoveAt) {
    room.clocks.lastMoveAt = now;
    return false;
  }

  const elapsed = Math.max(0, now - room.clocks.lastMoveAt);
  const activeSide = room.uciMoves.length % 2 === 0 ? WHITE : BLACK;

  if (activeSide === WHITE) {
    const nextW = room.clocks.whiteMs - elapsed;
    if (nextW <= 0) {
      room.clocks.whiteMs = 0;
      room.clocks.lastMoveAt = now;
      const g = reconstructGame(room);
      const oppHasMat = sideHasMatingMaterial(g, BLACK);
      room.status = 'finished';
      room.result = oppHasMat
        ? { over: true, outcome: 'black', reason: 'timeout', winnerColor: BLACK, resultPgn: '0-1' }
        : { over: true, outcome: 'draw', reason: 'timeout-insufficient-material', winnerColor: 0, resultPgn: '1/2-1/2' };
      pushSystemChat(room, room.result.outcome === 'draw' ? 'Draw on time (insufficient mating material).' : 'White ran out of time — Black wins!', now);
      room.version++;
      return true;
    }
  } else {
    const nextB = room.clocks.blackMs - elapsed;
    if (nextB <= 0) {
      room.clocks.blackMs = 0;
      room.clocks.lastMoveAt = now;
      const g = reconstructGame(room);
      const oppHasMat = sideHasMatingMaterial(g, WHITE);
      room.status = 'finished';
      room.result = oppHasMat
        ? { over: true, outcome: 'white', reason: 'timeout', winnerColor: WHITE, resultPgn: '1-0' }
        : { over: true, outcome: 'draw', reason: 'timeout-insufficient-material', winnerColor: 0, resultPgn: '1/2-1/2' };
      pushSystemChat(room, room.result.outcome === 'draw' ? 'Draw on time (insufficient mating material).' : 'Black ran out of time — White wins!', now);
      room.version++;
      return true;
    }
  }
  return false;
}

function pushSystemChat(room, text, now) {
  room.chat.push({
    id: randomId(),
    senderName: 'Referee',
    senderRole: 'system',
    text,
    ts: now,
  });
  if (room.chat.length > MAX_CHAT_MESSAGES) {
    room.chat = room.chat.slice(-MAX_CHAT_MESSAGES);
  }
}

function pruneStaleSpectators(room, now) {
  let changed = false;
  for (const [id, spec] of Object.entries(room.spectators || {})) {
    if (now - spec.lastSeen > SPECTATOR_TTL_MS) {
      delete room.spectators[id];
      changed = true;
    }
  }
  return changed;
}

function getPlayerRole(room, playerId) {
  if (room.players.white && room.players.white.id === playerId) return 'white';
  if (room.players.black && room.players.black.id === playerId) return 'black';
  return 'spectator';
}

function formatPublicRoom(room, playerId, now) {
  // Compute live projected clocks without mutating lastMoveAt
  let whiteMs = room.clocks.whiteMs;
  let blackMs = room.clocks.blackMs;
  if (room.timeEnabled && room.status === 'playing' && room.uciMoves.length > 0 && room.clocks.lastMoveAt) {
    const elapsed = Math.max(0, now - room.clocks.lastMoveAt);
    if (room.uciMoves.length % 2 === 0) {
      whiteMs = Math.max(0, whiteMs - elapsed);
    } else {
      blackMs = Math.max(0, blackMs - elapsed);
    }
  }

  const role = playerId ? getPlayerRole(room, playerId) : 'spectator';
  const spectatorList = Object.values(room.spectators || {}).map((s) => s.name);

  return {
    code: room.code,
    version: room.version,
    status: room.status,
    gameNumber: room.gameNumber || 1,
    variant: room.variant,
    chess960Id: room.chess960Id,
    initialFen: room.initialFen,
    uciMoves: room.uciMoves,
    timeKey: room.timeKey,
    timeEnabled: room.timeEnabled,
    baseMs: room.baseMs,
    incMs: room.incMs,
    clocks: {
      whiteMs,
      blackMs,
      serverNow: now,
    },
    players: {
      white: room.players.white ? { id: room.players.white.id, name: room.players.white.name } : null,
      black: room.players.black ? { id: room.players.black.id, name: room.players.black.name } : null,
    },
    role,
    spectatorCount: spectatorList.length,
    spectatorNames: spectatorList,
    drawOfferBy: room.drawOfferBy,
    rematchVotes: room.rematchVotes,
    result: room.result,
    chat: room.chat,
    reactions: room.reactions,
  };
}

async function allocateUniqueRoomCode(store) {
  for (let attempt = 0; attempt < 8; attempt++) {
    const code = randomRoomCode();
    const existing = await store.getJSON(`room:${code}`);
    if (!existing) return code;
  }
  return randomRoomCode();
}

function createFreshRoomObject({ code, hostPlayer, secondPlayer = null, variant, timeKey, colorPref, now }) {
  const time = parseTimeKey(timeKey);
  const setup = buildInitialSetup(variant);

  let hostSide = 'white';
  if (colorPref === 'black') hostSide = 'black';
  else if (colorPref === 'random') hostSide = Math.random() < 0.5 ? 'white' : 'black';

  const whitePlayer = hostSide === 'white' ? hostPlayer : secondPlayer;
  const blackPlayer = hostSide === 'black' ? hostPlayer : secondPlayer;
  const bothSeated = Boolean(whitePlayer && blackPlayer);

  const room = {
    code,
    version: 1,
    createdAt: now,
    updatedAt: now,
    gameNumber: 1,
    status: bothSeated ? 'playing' : 'waiting',
    ...setup,
    ...time,
    uciMoves: [],
    players: {
      white: whitePlayer ? { ...whitePlayer, lastSeen: now } : null,
      black: blackPlayer ? { ...blackPlayer, lastSeen: now } : null,
    },
    spectators: {},
    clocks: {
      whiteMs: time.baseMs,
      blackMs: time.baseMs,
      lastMoveAt: bothSeated ? now : null,
    },
    drawOfferBy: null,
    rematchVotes: { white: false, black: false },
    result: null,
    chat: [],
    reactions: [],
  };

  if (bothSeated) {
    pushSystemChat(room, `Match started: ${whitePlayer.name} (White) vs ${blackPlayer.name} (Black)!`, now);
  } else {
    pushSystemChat(room, `${hostPlayer.name} created room ${code}. Waiting for opponent...`, now);
  }

  return room;
}

export async function handleMpRequest(store, body, now = Date.now()) {
  if (!body || typeof body !== 'object') {
    return { ok: false, error: 'Invalid request payload' };
  }

  const { action, playerId } = body;
  if (!playerId || typeof playerId !== 'string') {
    return { ok: false, error: 'Missing playerId' };
  }
  const playerName = sanitizeName(body.playerName, 'Player');

  // 1. CREATE PRIVATE ROOM
  if (action === 'create') {
    const code = await allocateUniqueRoomCode(store);
    const room = createFreshRoomObject({
      code,
      hostPlayer: { id: playerId, name: playerName },
      variant: body.variant || 'standard',
      timeKey: body.timeKey || '300+0',
      colorPref: body.colorPref || 'random',
      now,
    });
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 2. JOIN ROOM (AS PLAYER OR SPECTATOR)
  if (action === 'join') {
    const code = String(body.code || '').trim().toUpperCase();
    const room = await store.getJSON(`room:${code}`);
    if (!room) {
      return { ok: false, error: `Room "${code}" was not found.` };
    }

    let mutated = pruneStaleSpectators(room, now);
    mutated = syncClocksAndCheckTimeout(room, now) || mutated;

    const existingRole = getPlayerRole(room, playerId);
    if (existingRole === 'white' || existingRole === 'black') {
      room.players[existingRole].name = playerName;
      room.players[existingRole].lastSeen = now;
      mutated = true;
    } else if (!room.players.white) {
      room.players.white = { id: playerId, name: playerName, lastSeen: now };
      if (room.players.black && room.status === 'waiting') {
        room.status = 'playing';
        room.clocks.lastMoveAt = now;
        pushSystemChat(room, `${playerName} joined as White — Match started!`, now);
      }
      room.version++;
      mutated = true;
    } else if (!room.players.black) {
      room.players.black = { id: playerId, name: playerName, lastSeen: now };
      if (room.players.white && room.status === 'waiting') {
        room.status = 'playing';
        room.clocks.lastMoveAt = now;
        pushSystemChat(room, `${playerName} joined as Black — Match started!`, now);
      }
      room.version++;
      mutated = true;
    } else {
      // Both seats filled -> join as Live Spectator!
      const isNewSpec = !room.spectators[playerId];
      room.spectators[playerId] = { name: playerName, lastSeen: now };
      if (isNewSpec) {
        pushSystemChat(room, `${playerName} is now spectating.`, now);
        room.version++;
      }
      mutated = true;
    }

    if (mutated) {
      room.updatedAt = now;
      await store.setJSON(`room:${code}`, room);
    }
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 3. POLL ROOM STATE
  if (action === 'poll') {
    const code = String(body.code || '').trim().toUpperCase();
    const room = await store.getJSON(`room:${code}`);
    if (!room) {
      return { ok: false, error: 'Room not found' };
    }

    let mutated = pruneStaleSpectators(room, now);
    mutated = syncClocksAndCheckTimeout(room, now) || mutated;

    const role = getPlayerRole(room, playerId);
    if (role === 'white' || role === 'black') {
      room.players[role].lastSeen = now;
    } else if (room.spectators[playerId]) {
      room.spectators[playerId].lastSeen = now;
    }

    if (mutated) {
      room.updatedAt = now;
      await store.setJSON(`room:${code}`, room);
    }
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 4. QUICK-MATCH QUEUE (JOIN / POLL / CANCEL)
  if (action === 'quickmatch') {
    const queueKey = 'queue:lobby';
    const queueData = (await store.getJSON(queueKey)) || { waiters: [], matches: {} };

    // Check if another player already matched us since our last poll!
    const matchedCode = queueData.matches[playerId];
    if (matchedCode) {
      delete queueData.matches[playerId];
      await store.setJSON(queueKey, queueData);
      const room = await store.getJSON(`room:${matchedCode}`);
      if (room) {
        return { ok: true, status: 'matched', room: formatPublicRoom(room, playerId, now) };
      }
    }

    // Prune expired waiters
    queueData.waiters = (queueData.waiters || []).filter(
      (w) => now - w.lastSeen <= QUEUE_TTL_MS
    );

    const desiredVariant = body.variant || 'standard';
    const desiredTimeKey = body.timeKey || '300+0';

    // Look for a compatible opponent (prefer exact variant + timeKey, fallback to same variant)
    let oppIdx = queueData.waiters.findIndex(
      (w) => w.id !== playerId && w.variant === desiredVariant && w.timeKey === desiredTimeKey
    );
    if (oppIdx < 0) {
      oppIdx = queueData.waiters.findIndex(
        (w) => w.id !== playerId && w.variant === desiredVariant
      );
    }

    if (oppIdx >= 0) {
      const opponent = queueData.waiters.splice(oppIdx, 1)[0];
      // Also remove ourselves if present
      queueData.waiters = queueData.waiters.filter((w) => w.id !== playerId);

      const code = await allocateUniqueRoomCode(store);
      const room = createFreshRoomObject({
        code,
        hostPlayer: { id: opponent.id, name: opponent.name },
        secondPlayer: { id: playerId, name: playerName },
        variant: opponent.variant,
        timeKey: opponent.timeKey,
        colorPref: 'random',
        now,
      });

      queueData.matches[opponent.id] = code;
      await store.setJSON(`room:${code}`, room);
      await store.setJSON(queueKey, queueData);

      return { ok: true, status: 'matched', room: formatPublicRoom(room, playerId, now) };
    }

    // Otherwise register/refresh this player in the waiting queue
    const existingSelf = queueData.waiters.find((w) => w.id === playerId);
    if (existingSelf) {
      existingSelf.name = playerName;
      existingSelf.variant = desiredVariant;
      existingSelf.timeKey = desiredTimeKey;
      existingSelf.lastSeen = now;
    } else {
      queueData.waiters.push({
        id: playerId,
        name: playerName,
        variant: desiredVariant,
        timeKey: desiredTimeKey,
        lastSeen: now,
      });
    }

    await store.setJSON(queueKey, queueData);
    return { ok: true, status: 'searching', queueSize: queueData.waiters.length };
  }

  if (action === 'cancelQuickmatch') {
    const queueKey = 'queue:lobby';
    const queueData = await store.getJSON(queueKey);
    if (queueData) {
      queueData.waiters = (queueData.waiters || []).filter((w) => w.id !== playerId);
      delete queueData.matches[playerId];
      await store.setJSON(queueKey, queueData);
    }
    return { ok: true };
  }

  // All remaining actions require a valid `code`
  const code = String(body.code || '').trim().toUpperCase();
  const room = await store.getJSON(`room:${code}`);
  if (!room) {
    return { ok: false, error: 'Room not found' };
  }

  pruneStaleSpectators(room, now);
  syncClocksAndCheckTimeout(room, now);
  const role = getPlayerRole(room, playerId);

  // 5. PLAY MOVE (SERVER-VALIDATED FIDE / CHESS960!)
  if (action === 'move') {
    if (room.status !== 'playing') {
      return { ok: false, error: 'Match is not currently active', room: formatPublicRoom(room, playerId, now) };
    }
    if (role !== 'white' && role !== 'black') {
      return { ok: false, error: 'Spectators cannot make moves' };
    }

    const game = reconstructGame(room);
    const expectedRole = game.turn === WHITE ? 'white' : 'black';
    if (role !== expectedRole) {
      return { ok: false, error: 'Not your turn' };
    }

    const played = game.playMove(body.uci);
    if (!played) {
      return { ok: false, error: `Illegal move: ${body.uci}` };
    }

    // Deduct elapsed clock time (if after move 1) & apply increment
    if (room.timeEnabled) {
      if (room.uciMoves.length > 0 && room.clocks.lastMoveAt) {
        const elapsed = Math.max(0, now - room.clocks.lastMoveAt);
        if (role === 'white') {
          room.clocks.whiteMs = Math.max(0, room.clocks.whiteMs - elapsed) + room.incMs;
        } else {
          room.clocks.blackMs = Math.max(0, room.clocks.blackMs - elapsed) + room.incMs;
        }
      }
      room.clocks.lastMoveAt = now;
    }

    room.uciMoves.push(played.uci);
    // Making a move implicitly declines/clears an unanswered draw offer from the opponent
    if (room.drawOfferBy && room.drawOfferBy !== role) {
      room.drawOfferBy = null;
    }

    const status = game.getGameStatus();
    if (status.over) {
      room.status = 'finished';
      const winnerColor = status.outcome === 'white' ? WHITE : status.outcome === 'black' ? BLACK : 0;
      room.result = {
        over: true,
        outcome: status.outcome,
        reason: status.reason,
        winnerColor,
        resultPgn: status.resultPgn,
      };
      room.drawOfferBy = null;
      pushSystemChat(
        room,
        status.outcome === 'draw'
          ? `Game drawn (${status.reason}).`
          : `${status.outcome === 'white' ? room.players.white.name : room.players.black.name} wins by ${status.reason}!`,
        now
      );
    }

    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, playedSan: played.san, room: formatPublicRoom(room, playerId, now) };
  }

  // 6. OFFER / RESPOND DRAW
  if (action === 'offerDraw') {
    if (room.status !== 'playing' || (role !== 'white' && role !== 'black')) {
      return { ok: false, error: 'Cannot offer draw right now' };
    }
    if (room.drawOfferBy && room.drawOfferBy !== role) {
      // Both players offered -> mutual draw!
      room.status = 'finished';
      room.drawOfferBy = null;
      room.result = {
        over: true,
        outcome: 'draw',
        reason: 'agreement',
        winnerColor: 0,
        resultPgn: '1/2-1/2',
      };
      pushSystemChat(room, 'Draw agreed by both players.', now);
    } else {
      room.drawOfferBy = role;
      pushSystemChat(room, `${playerName} offered a draw.`, now);
    }
    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  if (action === 'respondDraw') {
    if (room.status !== 'playing' || (role !== 'white' && role !== 'black')) {
      return { ok: false, error: 'Cannot respond to draw' };
    }
    if (!room.drawOfferBy || room.drawOfferBy === role) {
      return { ok: false, error: 'No pending draw offer from opponent' };
    }
    if (body.accept) {
      room.status = 'finished';
      room.drawOfferBy = null;
      room.result = {
        over: true,
        outcome: 'draw',
        reason: 'agreement',
        winnerColor: 0,
        resultPgn: '1/2-1/2',
      };
      pushSystemChat(room, `${playerName} accepted the draw offer.`, now);
    } else {
      room.drawOfferBy = null;
      pushSystemChat(room, `${playerName} declined the draw offer.`, now);
    }
    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 7. RESIGN
  if (action === 'resign') {
    if (room.status !== 'playing' || (role !== 'white' && role !== 'black')) {
      return { ok: false, error: 'Cannot resign right now' };
    }
    const winnerOutcome = role === 'white' ? 'black' : 'white';
    const winnerColor = role === 'white' ? BLACK : WHITE;
    room.status = 'finished';
    room.drawOfferBy = null;
    room.result = {
      over: true,
      outcome: winnerOutcome,
      reason: 'resignation',
      winnerColor,
      resultPgn: winnerColor === WHITE ? '1-0' : '0-1',
    };
    pushSystemChat(room, `${playerName} resigned.`, now);
    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 8. INSTANT REMATCH (SWAPS COLORS!)
  if (action === 'rematch') {
    if (room.status !== 'finished' || (role !== 'white' && role !== 'black')) {
      return { ok: false, error: 'Rematch only available for seated players after match ends' };
    }
    room.rematchVotes[role] = true;

    if (room.rematchVotes.white && room.rematchVotes.black) {
      const prevWhite = room.players.white;
      const prevBlack = room.players.black;
      const nextSetup = buildInitialSetup(room.variant);

      room.players.white = prevBlack;
      room.players.black = prevWhite;
      room.gameNumber = (room.gameNumber || 1) + 1;
      room.status = 'playing';
      room.initialFen = nextSetup.initialFen;
      room.chess960Id = nextSetup.chess960Id;
      room.uciMoves = [];
      room.clocks = {
        whiteMs: room.baseMs,
        blackMs: room.baseMs,
        lastMoveAt: now,
      };
      room.drawOfferBy = null;
      room.rematchVotes = { white: false, black: false };
      room.result = null;
      pushSystemChat(
        room,
        `Rematch #${room.gameNumber} started — colors swapped! ${room.players.white.name} is now White.`,
        now
      );
    } else {
      pushSystemChat(room, `${playerName} requested a rematch.`, now);
    }

    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  // 9. CHAT MESSAGE & EMOJI REACTION (PLAYERS + SPECTATORS)
  if (action === 'chat') {
    const text = String(body.text || '').trim().slice(0, 180);
    if (!text) return { ok: false, error: 'Empty message' };

    room.chat.push({
      id: randomId(),
      senderName: playerName,
      senderRole: role,
      text,
      ts: now,
    });
    if (room.chat.length > MAX_CHAT_MESSAGES) {
      room.chat = room.chat.slice(-MAX_CHAT_MESSAGES);
    }
    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  if (action === 'react') {
    const emoji = String(body.emoji || '').trim().slice(0, 8);
    if (!emoji) return { ok: false, error: 'Missing emoji' };

    room.reactions.push({
      id: randomId(),
      senderName: playerName,
      senderRole: role,
      emoji,
      ts: now,
    });
    if (room.reactions.length > MAX_REACTIONS) {
      room.reactions = room.reactions.slice(-MAX_REACTIONS);
    }
    room.version++;
    room.updatedAt = now;
    await store.setJSON(`room:${code}`, room);
    return { ok: true, room: formatPublicRoom(room, playerId, now) };
  }

  return { ok: false, error: `Unknown action: ${action}` };
}
