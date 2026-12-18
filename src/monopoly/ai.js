// Strategic AI decision engine for Atelier Monopoly (Casual, Savvy, Tycoon).
import { COLOR_GROUPS, BUILDABLE_GROUPS } from './boardData.js';
import { PHASES } from './engine.js';

const GROUP_PRIORITY = {
  orange: 1.35,
  red: 1.3,
  lightBlue: 1.2,
  pink: 1.15,
  yellow: 1.15,
  green: 1.05,
  darkBlue: 1.1,
  brown: 0.95,
  railroad: 1.2,
  utility: 0.75,
};

function getReserveTarget(engine, player) {
  const tier = player.aiLevel || 'savvy';
  const aliveCount = engine.getActivePlayers().length;
  const baseReserve = tier === 'casual' ? 220 : tier === 'savvy' ? 140 : 90;
  // Keep extra liquidity late-game if opponents own hotels/houses
  let maxThreatRent = 0;
  for (const [tid, st] of Object.entries(engine.properties)) {
    if (st.ownerId && st.ownerId !== player.id && !st.mortgaged && st.houses >= 2) {
      const tile = engine.getTile(Number(tid));
      if (tile?.rents?.[st.houses]) {
        maxThreatRent = Math.max(maxThreatRent, tile.rents[st.houses]);
      }
    }
  }
  const threatBuffer = tier === 'tycoon' ? Math.min(350, Math.round(maxThreatRent * 0.3)) : 0;
  return aliveCount <= 2 ? Math.max(baseReserve, threatBuffer) : baseReserve;
}

function wouldCompleteMonopoly(engine, playerId, tileId) {
  const tile = engine.getTile(tileId);
  if (!tile || !tile.group || !COLOR_GROUPS[tile.group]) return false;
  const groupTiles = COLOR_GROUPS[tile.group].tiles;
  return groupTiles.every((tid) => tid === tileId || engine.properties[tid]?.ownerId === playerId);
}

function countOwnedInGroup(engine, playerId, group) {
  const def = COLOR_GROUPS[group];
  if (!def) return 0;
  return def.tiles.filter((tid) => engine.properties[tid]?.ownerId === playerId).length;
}

function opponentNeedsForMonopoly(engine, playerId, tileId) {
  const tile = engine.getTile(tileId);
  if (!tile?.group || !COLOR_GROUPS[tile.group]) return false;
  const groupTiles = COLOR_GROUPS[tile.group].tiles;
  for (const opp of engine.getActivePlayers()) {
    if (opp.id === playerId) continue;
    const oppOwnsAllOthers = groupTiles.every(
      (tid) => tid === tileId || engine.properties[tid]?.ownerId === opp.id
    );
    if (oppOwnsAllOthers) return true;
  }
  return false;
}

export function estimatePropertyValue(engine, playerId, tileId) {
  const tile = engine.getTile(tileId);
  if (!tile || !tile.price) return 0;
  const player = engine.getPlayer(playerId);
  const tier = player?.aiLevel || 'savvy';

  let mult = GROUP_PRIORITY[tile.group] || 1.0;
  if (wouldCompleteMonopoly(engine, playerId, tileId)) {
    mult *= tier === 'tycoon' ? 1.75 : tier === 'savvy' ? 1.55 : 1.25;
  } else if (opponentNeedsForMonopoly(engine, playerId, tileId)) {
    mult *= tier === 'tycoon' ? 1.45 : tier === 'savvy' ? 1.3 : 1.05;
  } else if (tile.group && countOwnedInGroup(engine, playerId, tile.group) > 0) {
    mult *= 1.15;
  }

  if (tier === 'casual') {
    mult *= 0.9;
  }
  return Math.round(tile.price * mult);
}

function performBuildingAndUnmortgaging(engine, player) {
  const tier = player.aiLevel || 'savvy';
  const reserve = getReserveTarget(engine, player);

  // 1. Unmortgage monopolies first, then other properties if comfortable cash
  const owned = engine.getPlayerProperties(player.id).sort((a, b) => {
    const aMono = engine.ownsFullGroup(player.id, a.group) ? 1 : 0;
    const bMono = engine.ownsFullGroup(player.id, b.group) ? 1 : 0;
    return bMono - aMono || (GROUP_PRIORITY[b.group] || 1) - (GROUP_PRIORITY[a.group] || 1);
  });

  for (const tile of owned) {
    const check = engine.canUnmortgage(player.id, tile.id);
    if (check.ok && player.cash - check.cost >= reserve) {
      engine.unmortgageProperty(player.id, tile.id);
    }
  }

  // 2. Build houses on owned monopolies (prioritize 3-house sweet spot first, then 4/hotel)
  const targetMaxHouses = tier === 'casual' ? 3 : 5;
  let safety = 0;
  while (safety++ < 25) {
    let bestTileId = null;
    let bestScore = -1;

    for (const group of BUILDABLE_GROUPS) {
      if (!engine.ownsFullGroup(player.id, group)) continue;
      for (const tid of COLOR_GROUPS[group].tiles) {
        const st = engine.properties[tid];
        if (st.houses >= targetMaxHouses) continue;
        const can = engine.canBuildHouse(player.id, tid);
        if (!can.ok) continue;
        const tile = engine.getTile(tid);
        if (player.cash - tile.houseCost < reserve) continue;

        // Score prefers reaching 3 houses on high-priority groups first
        const sweetSpotBonus = st.houses < 3 ? 2.0 : 1.0;
        const score = (GROUP_PRIORITY[group] || 1) * sweetSpotBonus * 100 - st.houses * 10;
        if (score > bestScore) {
          bestScore = score;
          bestTileId = tid;
        }
      }
    }

    if (bestTileId === null) break;
    const res = engine.buildHouse(player.id, bestTileId);
    if (!res.ok) break;
  }
}

export function decidePreRollAction(engine, playerId) {
  if (engine.phase !== PHASES.PRE_ROLL || engine.currentPlayer?.id !== playerId) return false;
  const player = engine.getPlayer(playerId);
  if (!player || player.bankrupt) return false;

  // Escape jail smartly: use card if held, or pay $50 early-game / if holding monopolies
  if (player.inJail) {
    const ownedCount = engine.getPlayerProperties(player.id).length;
    const anyOpponentHasMonopoly = engine.getActivePlayers().some(
      (p) =>
        p.id !== player.id &&
        BUILDABLE_GROUPS.some((g) => engine.ownsFullGroup(p.id, g))
    );
    // Late game when opponents have dangerous monopolies, staying in Jail can be advantageous!
    const wantOut = ownedCount < 4 || !anyOpponentHasMonopoly || player.jailTurns >= 2;

    if (wantOut) {
      if (player.jailFreeCards.length > 0) {
        engine.useJailCard();
      } else if (player.cash >= 180 && (player.aiLevel !== 'casual' || player.jailTurns >= 1)) {
        engine.payJailBail();
      }
    }
  }

  performBuildingAndUnmortgaging(engine, player);
  return engine.rollDice();
}

export function decideBuyOrAuction(engine, playerId) {
  if (engine.phase !== PHASES.BUY_OR_AUCTION || engine.currentPlayer?.id !== playerId) return false;
  const player = engine.getPlayer(playerId);
  const tile = engine.getTile(engine.pendingBuyTileId);
  if (!tile || !player) return false;

  if (player.cash < tile.price) {
    return engine.declineBuyProperty();
  }

  const tier = player.aiLevel || 'savvy';
  const reserve = tier === 'casual' ? 120 : tier === 'savvy' ? 40 : 0;
  const critical =
    wouldCompleteMonopoly(engine, playerId, tile.id) ||
    opponentNeedsForMonopoly(engine, playerId, tile.id);

  if (critical || player.cash - tile.price >= reserve || !engine.rules.auctionsEnabled) {
    return engine.buyProperty();
  }

  return engine.declineBuyProperty();
}

export function decideAuctionBid(engine, playerId) {
  if (engine.phase !== PHASES.AUCTION || !engine.auction) return false;
  if (engine.getCurrentAuctionBidderId() !== playerId) return false;

  const player = engine.getPlayer(playerId);
  const tileId = engine.auction.tileId;
  const maxVal = estimatePropertyValue(engine, playerId, tileId);
  const reserve = player.aiLevel === 'tycoon' ? 20 : 60;
  const ceiling = Math.min(maxVal, Math.max(0, player.cash - reserve));

  const increment = engine.auction.highestBid < 100 ? 10 : 15;
  const nextBid = engine.auction.highestBid === 0
    ? Math.min(ceiling, Math.max(10, Math.floor(engine.getTile(tileId).price * 0.5)))
    : engine.auction.highestBid + increment;

  if (nextBid <= ceiling && nextBid > engine.auction.highestBid && nextBid <= player.cash) {
    return engine.placeBid(playerId, nextBid);
  }
  return engine.passAuction(playerId);
}

export function decideDebtResolution(engine, playerId) {
  if (engine.phase !== PHASES.DEBT_RESOLUTION || engine.debt?.debtorId !== playerId) return false;
  const player = engine.getPlayer(playerId);
  const target = engine.debt.amount;

  if (player.cash >= target) {
    return engine.payDebt();
  }

  // Cannot possibly survive even if everything is liquidated
  if (engine.getMaxLiquidatableCash(playerId) < target) {
    return engine.declareBankruptcy();
  }

  // 1. Mortgage singletons / utilities / non-monopoly tiles first (never mortgage monopolies first)
  let safety = 0;
  while (player.cash < target && safety++ < 40) {
    const candidates = engine
      .getPlayerProperties(playerId)
      .filter((t) => engine.canMortgage(playerId, t.id).ok)
      .sort((a, b) => {
        const aMono = engine.ownsFullGroup(playerId, a.group) ? 1 : 0;
        const bMono = engine.ownsFullGroup(playerId, b.group) ? 1 : 0;
        if (aMono !== bMono) return aMono - bMono;
        return (GROUP_PRIORITY[a.group] || 1) - (GROUP_PRIORITY[b.group] || 1);
      });

    if (candidates.length === 0) break;
    engine.mortgageProperty(playerId, candidates[0].id);
  }

  // 2. Sell houses evenly from lowest-priority monopolies if still short
  safety = 0;
  while (player.cash < target && safety++ < 60) {
    const buildCandidates = engine
      .getPlayerProperties(playerId)
      .filter((t) => engine.canSellHouse(playerId, t.id).ok)
      .sort((a, b) => (GROUP_PRIORITY[a.group] || 1) - (GROUP_PRIORITY[b.group] || 1));

    if (buildCandidates.length === 0) break;
    engine.sellHouse(playerId, buildCandidates[0].id);
  }

  // 3. Mortgage any remaining newly-unimproved properties
  safety = 0;
  while (player.cash < target && safety++ < 40) {
    const candidates = engine
      .getPlayerProperties(playerId)
      .filter((t) => engine.canMortgage(playerId, t.id).ok);
    if (candidates.length === 0) break;
    engine.mortgageProperty(playerId, candidates[0].id);
  }

  if (player.cash >= target) {
    return engine.payDebt();
  }
  return engine.declareBankruptcy();
}

export function evaluateTradeOffer(engine, offer) {
  const check = engine.validateTrade(offer);
  if (!check.ok) return { accept: false, reason: check.error };
  const t = check.normalized;
  const ai = engine.getPlayer(t.toId);
  const partner = engine.getPlayer(t.fromId);
  const tier = ai.aiLevel || 'savvy';

  // Value what AI receives (giveTiles + giveCash + giveJailCards from proposer perspective)
  let aiGain = t.giveCash - t.receiveCash + (t.giveJailCards - t.receiveJailCards) * 45;
  let partnerGain = t.receiveCash - t.giveCash + (t.receiveJailCards - t.giveJailCards) * 45;

  for (const tid of t.giveTiles) {
    const tile = engine.getTile(tid);
    const st = engine.properties[tid];
    const baseVal = st.mortgaged ? tile.mortgage : tile.price;
    const completesForAi = wouldCompleteMonopoly(engine, ai.id, tid);
    aiGain += completesForAi ? baseVal * 2.1 : baseVal * (GROUP_PRIORITY[tile.group] || 1);
  }

  for (const tid of t.receiveTiles) {
    const tile = engine.getTile(tid);
    const st = engine.properties[tid];
    const baseVal = st.mortgaged ? tile.mortgage : tile.price;
    const completesForPartner = wouldCompleteMonopoly(engine, partner.id, tid);
    // AI shouldn't casually hand away a monopoly completion to an opponent unless compensated heavily
    const penaltyMult = completesForPartner
      ? tier === 'tycoon'
        ? 2.6
        : tier === 'savvy'
        ? 2.2
        : 1.5
      : 1.05;
    aiGain -= baseVal * penaltyMult;
    partnerGain += completesForPartner ? baseVal * 2.1 : baseVal;
  }

  // Keep minimal cash buffer after trade
  if (ai.cash - t.receiveCash + t.giveCash < 40) {
    return { accept: false, reason: `${ai.name} needs to keep more cash on hand.` };
  }

  const threshold = tier === 'casual' ? -40 : tier === 'savvy' ? 15 : 40;
  if (aiGain >= threshold) {
    return { accept: true, reason: `${ai.name} likes the value of this deal.` };
  }
  return { accept: false, reason: `${ai.name} feels this trade favors you too much.` };
}

export function decidePostRollAction(engine, playerId) {
  if (engine.phase !== PHASES.POST_ROLL || engine.currentPlayer?.id !== playerId) return false;
  const player = engine.getPlayer(playerId);
  if (!player || player.bankrupt) return false;

  performBuildingAndUnmortgaging(engine, player);
  return engine.endTurn();
}

export function stepAI(engine) {
  if (engine.phase === PHASES.GAME_OVER) return { acted: false };

  if (engine.phase === PHASES.AUCTION) {
    const bidderId = engine.getCurrentAuctionBidderId();
    const bidder = engine.getPlayer(bidderId);
    if (bidder?.isAI) {
      const res = decideAuctionBid(engine, bidderId);
      return { acted: true, type: 'auction', res };
    }
    return { acted: false };
  }

  if (engine.phase === PHASES.DEBT_RESOLUTION && engine.debt) {
    const debtor = engine.getPlayer(engine.debt.debtorId);
    if (debtor?.isAI) {
      const res = decideDebtResolution(engine, debtor.id);
      return { acted: true, type: 'debt', res };
    }
    return { acted: false };
  }

  const current = engine.currentPlayer;
  if (!current || !current.isAI) return { acted: false };

  if (engine.phase === PHASES.PRE_ROLL) {
    const res = decidePreRollAction(engine, current.id);
    return { acted: true, type: 'roll', res };
  }
  if (engine.phase === PHASES.BUY_OR_AUCTION) {
    const res = decideBuyOrAuction(engine, current.id);
    return { acted: true, type: 'buy_decision', res };
  }
  if (engine.phase === PHASES.POST_ROLL) {
    const res = decidePostRollAction(engine, current.id);
    return { acted: true, type: 'end_turn', res };
  }

  return { acted: false };
}
