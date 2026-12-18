// Server-authoritative Monopoly Multiplayer Room, AI Bot Seats, Trading & Chat Core.
// Runs identically inside local `server.mjs` (in-memory adapter) and `netlify/functions/mp-monopoly.mjs` (@netlify/blobs).

import { TOKEN_PRESETS, PLAYER_COLORS } from '../monopoly/boardData.js';
import { MonopolyEngine, PHASES } from '../monopoly/engine.js';
import { stepAI, evaluateTradeOffer } from '../monopoly/ai.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const SPECTATOR_TTL_MS = 18000;
const MAX_CHAT_MESSAGES = 50;

function randomRoomCode() {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return out;
}

function randomId(prefix = 'id') {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeName(name, fallback = 'Player') {
  const cleaned = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 18);
  return cleaned || fallback;
}

function normalizeToken(tokenId, usedTokens = new Set()) {
  const valid = TOKEN_PRESETS.find((t) => t.id === tokenId);
  if (valid && !usedTokens.has(valid.id)) return valid.id;
  const free = TOKEN_PRESETS.find((t) => !usedTokens.has(t.id));
  return free ? free.id : TOKEN_PRESETS[0].id;
}

function normalizeColor(colorHex, usedColors = new Set()) {
  const valid = PLAYER_COLORS.find((c) => c.hex.toLowerCase() === String(colorHex || '').toLowerCase());
  if (valid && !usedColors.has(valid.hex)) return valid.hex;
  const free = PLAYER_COLORS.find((c) => !usedColors.has(c.hex));
  return free ? free.hex : PLAYER_COLORS[0].hex;
}

function pushChat(room, author, text, kind = 'chat', color = null, now = Date.now()) {
  room.chat.push({
    id: randomId('msg'),
    author,
    text: String(text || '').slice(0, 220),
    kind,
    color,
    ts: now,
  });
  if (room.chat.length > MAX_CHAT_MESSAGES) {
    room.chat = room.chat.slice(-MAX_CHAT_MESSAGES);
  }
}

function pruneSpectators(room, now) {
  if (!room.spectators) room.spectators = {};
  for (const [sid, info] of Object.entries(room.spectators)) {
    if (now - (info.lastSeen || 0) > SPECTATOR_TTL_MS) {
      delete room.spectators[sid];
    }
  }
}

function findSeatByPlayerId(room, playerId) {
  return room.seats.find((s) => !s.isAI && s.playerId === playerId) || null;
}

function getAuthorizedActorId(engine) {
  if (!engine || engine.phase === PHASES.GAME_OVER) return null;
  if (engine.phase === PHASES.AUCTION) {
    return engine.getCurrentAuctionBidderId();
  }
  if (engine.phase === PHASES.DEBT_RESOLUTION && engine.debt) {
    return engine.debt.debtorId;
  }
  return engine.currentPlayer?.id || null;
}

function sanitizeRoomSnapshot(room, playerId) {
  const mySeat = findSeatByPlayerId(room, playerId);
  const role = mySeat ? 'player' : 'spectator';
  return {
    code: room.code,
    status: room.status,
    version: room.version,
    maxPlayers: room.maxPlayers,
    hostPlayerId: room.hostPlayerId,
    isHost: Boolean(playerId && room.hostPlayerId === playerId),
    role,
    mySeatId: mySeat ? mySeat.seatId : null,
    rules: room.rules,
    seats: room.seats.map((s) => ({
      seatId: s.seatId,
      name: s.name,
      isAI: s.isAI,
      aiLevel: s.aiLevel,
      token: s.token,
      color: s.color,
      isHost: !s.isAI && s.playerId === room.hostPlayerId,
    })),
    engineState: room.engineState,
    pendingTrade: room.pendingTrade || null,
    lastEvent: room.lastEvent || null,
    chat: room.chat || [],
    spectatorCount: Object.keys(room.spectators || {}).length,
  };
}

function roomKey(code) {
  return `mono_room:${String(code || '').trim().toUpperCase()}`;
}

export async function handleMonoMpRequest(store, body = {}, now = Date.now(), options = {}) {
  const action = String(body.action || '').trim();
  const playerId = String(body.playerId || '').trim();

  if (!playerId) {
    return { ok: false, error: 'Missing playerId.' };
  }

  // ==================== CREATE ROOM ====================
  if (action === 'create') {
    let code = randomRoomCode();
    for (let i = 0; i < 6; i++) {
      const existing = await store.getJSON(roomKey(code));
      if (!existing) break;
      code = randomRoomCode();
    }

    const maxPlayers = Math.max(2, Math.min(4, Number(body.maxPlayers) || 4));
    const token = normalizeToken(body.token);
    const color = normalizeColor(body.color);
    const hostName = sanitizeName(body.playerName, 'Host');

    const room = {
      code,
      status: 'lobby', // 'lobby' | 'playing' | 'finished'
      version: 1,
      maxPlayers,
      hostPlayerId: playerId,
      rules: {
        auctionsEnabled: body.rules?.auctionsEnabled !== false,
        freeParkingJackpot: Boolean(body.rules?.freeParkingJackpot),
        doubleGo: Boolean(body.rules?.doubleGo),
      },
      seats: [
        {
          seatId: 'p1',
          playerId,
          name: hostName,
          isAI: false,
          aiLevel: 'savvy',
          token,
          color,
        },
      ],
      engineState: null,
      pendingTrade: null,
      lastEvent: null,
      chat: [],
      spectators: {},
      createdAt: now,
      updatedAt: now,
    };

    pushChat(room, 'System', `${hostName} created room ${code}.`, 'system', null, now);
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  const code = String(body.code || '').trim().toUpperCase();
  if (!code || code.length < 4) {
    return { ok: false, error: 'Invalid room code.' };
  }

  const room = await store.getJSON(roomKey(code));
  if (!room) {
    return { ok: false, error: `Room ${code} not found.` };
  }

  pruneSpectators(room, now);

  // ==================== JOIN ROOM ====================
  if (action === 'join') {
    const existingSeat = findSeatByPlayerId(room, playerId);
    if (existingSeat) {
      await store.setJSON(roomKey(code), room);
      return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
    }

    if (room.status === 'lobby' && room.seats.length < room.maxPlayers) {
      const usedTokens = new Set(room.seats.map((s) => s.token));
      const usedColors = new Set(room.seats.map((s) => s.color));
      const seatId = `p${room.seats.length + 1}`;
      const name = sanitizeName(body.playerName, `Player ${room.seats.length + 1}`);
      const token = normalizeToken(body.token, usedTokens);
      const color = normalizeColor(body.color, usedColors);

      room.seats.push({
        seatId,
        playerId,
        name,
        isAI: false,
        aiLevel: 'savvy',
        token,
        color,
      });
      room.version += 1;
      room.updatedAt = now;
      pushChat(room, 'System', `${name} joined the table.`, 'system', null, now);
      await store.setJSON(roomKey(code), room);
      return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
    }

    // Room is full or already playing -> join as spectator
    const specName = sanitizeName(body.playerName, 'Spectator');
    room.spectators[playerId] = { name: specName, lastSeen: now };
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== POLL ====================
  if (action === 'poll') {
    const mySeat = findSeatByPlayerId(room, playerId);
    if (!mySeat) {
      room.spectators[playerId] = {
        name: sanitizeName(body.playerName, 'Spectator'),
        lastSeen: now,
      };
      await store.setJSON(roomKey(code), room);
    }
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== LEAVE LOBBY ====================
  if (action === 'leave') {
    if (room.status !== 'lobby') {
      if (room.spectators[playerId]) {
        delete room.spectators[playerId];
        await store.setJSON(roomKey(code), room);
      }
      return { ok: true };
    }

    const idx = room.seats.findIndex((s) => !s.isAI && s.playerId === playerId);
    if (idx !== -1) {
      const [removed] = room.seats.splice(idx, 1);
      const remainingHumans = room.seats.filter((s) => !s.isAI);
      if (remainingHumans.length === 0) {
        await store.deleteKey(roomKey(code));
        return { ok: true, deleted: true };
      }
      if (room.hostPlayerId === playerId) {
        room.hostPlayerId = remainingHumans[0].playerId;
      }
      room.seats.forEach((s, i) => {
        s.seatId = `p${i + 1}`;
      });
      room.version += 1;
      room.updatedAt = now;
      pushChat(room, 'System', `${removed.name} left the lobby.`, 'system', null, now);
      await store.setJSON(roomKey(code), room);
    }
    return { ok: true };
  }

  // ==================== LOBBY SEAT & AI MANAGEMENT ====================
  if (action === 'update_seat') {
    if (room.status !== 'lobby') return { ok: false, error: 'Game already started.' };
    const seat = findSeatByPlayerId(room, playerId);
    if (!seat) return { ok: false, error: 'Only seated players can edit seats.' };

    const otherTokens = new Set(room.seats.filter((s) => s !== seat).map((s) => s.token));
    const otherColors = new Set(room.seats.filter((s) => s !== seat).map((s) => s.color));

    if (body.playerName !== undefined) {
      seat.name = sanitizeName(body.playerName, seat.name);
    }
    if (body.token !== undefined) {
      seat.token = normalizeToken(body.token, otherTokens);
    }
    if (body.color !== undefined) {
      seat.color = normalizeColor(body.color, otherColors);
    }
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  if (action === 'add_ai') {
    if (room.status !== 'lobby') return { ok: false, error: 'Game already started.' };
    if (room.hostPlayerId !== playerId) return { ok: false, error: 'Only host can add AI players.' };
    if (room.seats.length >= room.maxPlayers) return { ok: false, error: 'Lobby is full.' };

    const usedTokens = new Set(room.seats.map((s) => s.token));
    const usedColors = new Set(room.seats.map((s) => s.color));
    const aiLevel = ['casual', 'savvy', 'tycoon'].includes(body.aiLevel) ? body.aiLevel : 'savvy';
    const aiNames = ['Baroness', 'Tycoon', 'Duke', 'Magnate'];
    const aiCount = room.seats.filter((s) => s.isAI).length;
    const name = sanitizeName(body.name, aiNames[aiCount % aiNames.length]);

    room.seats.push({
      seatId: `p${room.seats.length + 1}`,
      playerId: null,
      name,
      isAI: true,
      aiLevel,
      token: normalizeToken(body.token, usedTokens),
      color: normalizeColor(body.color, usedColors),
    });
    room.version += 1;
    room.updatedAt = now;
    pushChat(room, 'System', `Host added AI rival ${name} (${aiLevel}).`, 'system', null, now);
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  if (action === 'remove_ai') {
    if (room.status !== 'lobby') return { ok: false, error: 'Game already started.' };
    if (room.hostPlayerId !== playerId) return { ok: false, error: 'Only host can remove AI players.' };

    const targetSeatId = String(body.seatId || '');
    const idx = room.seats.findIndex((s) => s.isAI && s.seatId === targetSeatId);
    if (idx === -1) return { ok: false, error: 'AI seat not found.' };

    const [removed] = room.seats.splice(idx, 1);
    room.seats.forEach((s, i) => {
      s.seatId = `p${i + 1}`;
    });
    room.version += 1;
    room.updatedAt = now;
    pushChat(room, 'System', `Host removed ${removed.name}.`, 'system', null, now);
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  if (action === 'start') {
    if (room.status !== 'lobby') return { ok: false, error: 'Match already started.' };
    if (room.hostPlayerId !== playerId) return { ok: false, error: 'Only host can start the match.' };
    if (room.seats.length < 2) return { ok: false, error: 'Need at least 2 players to start.' };

    if (body.rules) {
      room.rules = {
        auctionsEnabled: body.rules.auctionsEnabled !== false,
        freeParkingJackpot: Boolean(body.rules.freeParkingJackpot),
        doubleGo: Boolean(body.rules.doubleGo),
      };
    }

    const engine = new MonopolyEngine({
      players: room.seats.map((s) => ({
        id: s.seatId,
        name: s.name,
        isAI: s.isAI,
        aiLevel: s.aiLevel,
        token: s.token,
        color: s.color,
      })),
      rules: room.rules,
      rng: options.rng,
      diceRoller: options.diceRoller,
    });

    room.status = 'playing';
    room.engineState = engine.serialize();
    room.lastEvent = { id: randomId('evt'), type: 'start', actorId: 'p1', ts: now };
    room.version += 1;
    room.updatedAt = now;
    pushChat(room, 'System', 'Match started! Good luck to all players.', 'system', null, now);
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== CHAT ====================
  if (action === 'chat') {
    const mySeat = findSeatByPlayerId(room, playerId);
    const author = mySeat ? mySeat.name : sanitizeName(body.playerName, 'Spectator');
    const text = String(body.text || '').trim();
    if (!text) return { ok: false, error: 'Message cannot be empty.' };
    pushChat(room, author, text, 'chat', mySeat?.color || null, now);
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== IN-GAME ACTIONS ====================
  if (room.status !== 'playing' || !room.engineState) {
    return { ok: false, error: 'Match is not active.' };
  }

  const mySeat = findSeatByPlayerId(room, playerId);
  if (!mySeat) {
    return { ok: false, error: 'Spectators cannot perform game actions.' };
  }

  const engine = MonopolyEngine.deserialize(room.engineState, {
    rng: options.rng,
    diceRoller: options.diceRoller,
  });

  if (action === 'game_action') {
    const moveType = String(body.moveType || '').trim();
    const actorId = getAuthorizedActorId(engine);
    const isPropertyMgmt = ['build', 'sell', 'mortgage', 'unmortgage'].includes(moveType);

    if (isPropertyMgmt) {
      if (!engine.canManageAssets(mySeat.seatId)) {
        return { ok: false, error: 'Not authorized to manage assets right now.' };
      }
    } else if (actorId !== mySeat.seatId) {
      return { ok: false, error: 'It is not your turn to act.' };
    }

    let res = { ok: false, error: 'Unknown action.' };
    let evt = { id: randomId('evt'), type: moveType, actorId: mySeat.seatId, ts: now };

    if (moveType === 'roll') {
      const startPos = engine.getPlayer(mySeat.seatId).position;
      res = engine.rollDice();
      if (res.ok) {
        evt.dice = res.dice;
        evt.path = res.path;
        evt.startPos = startPos;
        evt.jailed = Boolean(res.jailed);
        evt.passedGo = Boolean(res.passedGo);
      }
    } else if (moveType === 'buy') {
      res = engine.buyProperty();
    } else if (moveType === 'decline') {
      res = engine.declineBuyProperty();
    } else if (moveType === 'bid') {
      res = engine.placeBid(mySeat.seatId, body.amount);
    } else if (moveType === 'pass_auction') {
      res = engine.passAuction(mySeat.seatId);
    } else if (moveType === 'pay_bail') {
      res = engine.payJailBail();
    } else if (moveType === 'use_jail_card') {
      res = engine.useJailCard();
    } else if (moveType === 'build') {
      res = engine.buildHouse(mySeat.seatId, Number(body.tileId));
    } else if (moveType === 'sell') {
      res = engine.sellHouse(mySeat.seatId, Number(body.tileId));
    } else if (moveType === 'mortgage') {
      res = engine.mortgageProperty(mySeat.seatId, Number(body.tileId));
    } else if (moveType === 'unmortgage') {
      res = engine.unmortgageProperty(mySeat.seatId, Number(body.tileId));
    } else if (moveType === 'pay_debt') {
      res = engine.payDebt();
    } else if (moveType === 'bankrupt') {
      res = engine.declareBankruptcy();
    } else if (moveType === 'end_turn') {
      res = engine.endTurn();
    }

    if (!res.ok) {
      return { ok: false, error: res.error || 'Action rejected.' };
    }

    room.engineState = engine.serialize();
    if (engine.phase === PHASES.GAME_OVER) {
      room.status = 'finished';
    }
    room.lastEvent = evt;
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== AI BOT STEP ====================
  if (action === 'step_ai') {
    const actorId = getAuthorizedActorId(engine);
    const actor = actorId ? engine.getPlayer(actorId) : null;
    if (!actor || !actor.isAI) {
      return { ok: true, skipped: true, room: sanitizeRoomSnapshot(room, playerId) };
    }

    const startPos = actor.position;
    const step = stepAI(engine);
    if (!step.acted) {
      return { ok: true, skipped: true, room: sanitizeRoomSnapshot(room, playerId) };
    }

    const evt = {
      id: randomId('evt'),
      type: `ai_${step.type}`,
      actorId: actor.id,
      ts: now,
    };
    if (step.type === 'roll' && step.res?.ok) {
      evt.dice = step.res.dice;
      evt.path = step.res.path;
      evt.startPos = startPos;
      evt.jailed = Boolean(step.res.jailed);
      evt.passedGo = Boolean(step.res.passedGo);
    }

    room.engineState = engine.serialize();
    if (engine.phase === PHASES.GAME_OVER) {
      room.status = 'finished';
    }
    room.lastEvent = evt;
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  // ==================== ONLINE TRADING ====================
  if (action === 'propose_trade') {
    if (room.pendingTrade) {
      return { ok: false, error: 'A trade offer is already pending.' };
    }
    if (engine.phase === PHASES.AUCTION) {
      return { ok: false, error: 'Finish the auction before proposing a trade.' };
    }

    const offer = {
      ...body.offer,
      fromId: mySeat.seatId,
    };
    const check = engine.validateTrade(offer);
    if (!check.ok) {
      return { ok: false, error: check.error };
    }

    const norm = check.normalized;
    const partner = engine.getPlayer(norm.toId);
    if (partner.isAI) {
      const decision = evaluateTradeOffer(engine, norm);
      if (!decision.accept) {
        return { ok: false, error: `Declined: ${decision.reason}` };
      }
      const exec = engine.executeTrade(norm);
      if (!exec.ok) return { ok: false, error: exec.error };
      room.engineState = engine.serialize();
      room.lastEvent = { id: randomId('evt'), type: 'trade_done', actorId: mySeat.seatId, ts: now };
      room.version += 1;
      room.updatedAt = now;
      await store.setJSON(roomKey(code), room);
      return { ok: true, aiAccepted: true, room: sanitizeRoomSnapshot(room, playerId) };
    }

    room.pendingTrade = {
      id: randomId('trade'),
      ...norm,
      createdAt: now,
    };
    room.lastEvent = { id: randomId('evt'), type: 'trade_proposed', actorId: mySeat.seatId, ts: now };
    room.version += 1;
    room.updatedAt = now;
    pushChat(
      room,
      'System',
      `${mySeat.name} sent a trade offer to ${partner.name}.`,
      'system',
      null,
      now
    );
    await store.setJSON(roomKey(code), room);
    return { ok: true, pending: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  if (action === 'respond_trade') {
    if (!room.pendingTrade) {
      return { ok: false, error: 'No pending trade offer.' };
    }
    if (room.pendingTrade.toId !== mySeat.seatId) {
      return { ok: false, error: 'Only the recipient can respond to this trade.' };
    }

    const accept = Boolean(body.accept);
    const proposer = engine.getPlayer(room.pendingTrade.fromId);
    if (accept) {
      const exec = engine.executeTrade(room.pendingTrade);
      if (!exec.ok) {
        room.pendingTrade = null;
        await store.setJSON(roomKey(code), room);
        return { ok: false, error: exec.error };
      }
      room.engineState = engine.serialize();
      room.lastEvent = { id: randomId('evt'), type: 'trade_done', actorId: mySeat.seatId, ts: now };
      pushChat(room, 'System', `${mySeat.name} accepted ${proposer.name}'s trade!`, 'system', null, now);
    } else {
      room.lastEvent = { id: randomId('evt'), type: 'trade_declined', actorId: mySeat.seatId, ts: now };
      pushChat(room, 'System', `${mySeat.name} declined ${proposer.name}'s trade.`, 'system', null, now);
    }

    room.pendingTrade = null;
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  if (action === 'cancel_trade') {
    if (!room.pendingTrade) return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
    if (room.pendingTrade.fromId !== mySeat.seatId) {
      return { ok: false, error: 'Only the proposer can cancel.' };
    }
    room.pendingTrade = null;
    room.version += 1;
    room.updatedAt = now;
    await store.setJSON(roomKey(code), room);
    return { ok: true, room: sanitizeRoomSnapshot(room, playerId) };
  }

  return { ok: false, error: `Unsupported action: ${action}` };
}
