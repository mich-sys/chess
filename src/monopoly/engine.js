// Pure, synchronous, serializable Classic Monopoly rules engine.
import {
  BOARD_TILES,
  COLOR_GROUPS,
  OWNABLE_TYPES,
  BUILDABLE_GROUPS,
  TOKEN_PRESETS,
} from './boardData.js';
import {
  CHANCE_CARDS,
  CHEST_CARDS,
  ALL_CARDS_BY_ID,
  shuffleIds,
} from './cards.js';

export const PHASES = {
  PRE_ROLL: 'PRE_ROLL',
  BUY_OR_AUCTION: 'BUY_OR_AUCTION',
  AUCTION: 'AUCTION',
  DEBT_RESOLUTION: 'DEBT_RESOLUTION',
  POST_ROLL: 'POST_ROLL',
  GAME_OVER: 'GAME_OVER',
};

export const STARTING_CASH = 1500;
export const MAX_BANK_HOUSES = 32;
export const MAX_BANK_HOTELS = 12;

function clone(val) {
  return JSON.parse(JSON.stringify(val));
}

export class MonopolyEngine {
  /**
   * @param {object} config
   * @param {Array} config.players - [{ id?, name, isAI?, aiLevel?, token?, color? }]
   * @param {object} [config.rules] - { freeParkingJackpot, doubleGo, auctionsEnabled }
   * @param {function} [config.rng] - optional deterministic RNG () => [0, 1)
   * @param {function} [config.diceRoller] - optional () => [d1, d2]
   */
  constructor(config = {}) {
    this.rng = config.rng || Math.random;
    this.diceRoller = config.diceRoller || null;

    if (config._hydrating) return;

    const rawPlayers = config.players && config.players.length >= 2
      ? config.players.slice(0, 4)
      : [
          { name: 'You', isAI: false, token: 'tophat' },
          { name: 'Baroness', isAI: true, aiLevel: 'savvy', token: 'car' },
          { name: 'Tycoon', isAI: true, aiLevel: 'tycoon', token: 'ship' },
        ];

    this.rules = {
      freeParkingJackpot: Boolean(config.rules?.freeParkingJackpot),
      doubleGo: Boolean(config.rules?.doubleGo),
      auctionsEnabled: config.rules?.auctionsEnabled !== false,
    };

    this.players = rawPlayers.map((p, idx) => {
      const preset = TOKEN_PRESETS.find((t) => t.id === p.token) || TOKEN_PRESETS[idx % TOKEN_PRESETS.length];
      return {
        id: p.id || `p${idx + 1}`,
        name: (p.name || `Player ${idx + 1}`).slice(0, 20),
        isAI: Boolean(p.isAI),
        aiLevel: p.aiLevel || 'savvy',
        token: preset.id,
        tokenIcon: preset.icon,
        color: p.color || preset.color,
        cash: typeof p.cash === 'number' ? p.cash : STARTING_CASH,
        position: 0,
        inJail: false,
        jailTurns: 0,
        jailFreeCards: [], // card IDs ('ch_jail_free' / 'cc_jail_free')
        bankrupt: false,
        stats: {
          rentCollected: 0,
          rentPaid: 0,
          turnsPlayed: 0,
          goPasses: 0,
        },
      };
    });

    // Tile ownership & improvements keyed by tileId
    this.properties = {};
    for (const tile of BOARD_TILES) {
      if (OWNABLE_TYPES.has(tile.type)) {
        this.properties[tile.id] = {
          ownerId: null,
          houses: 0, // 0..4 houses, 5 = hotel
          mortgaged: false,
        };
      }
    }

    this.bankHouses = MAX_BANK_HOUSES;
    this.bankHotels = MAX_BANK_HOTELS;
    this.freeParkingPot = 0;

    this.chanceDeck = shuffleIds(CHANCE_CARDS.map((c) => c.id), this.rng);
    this.chestDeck = shuffleIds(CHEST_CARDS.map((c) => c.id), this.rng);

    this.currentPlayerIndex = 0;
    this.turnNumber = 1;
    this.phase = PHASES.PRE_ROLL;
    this.doublesCount = 0;
    this.hasRolledThisTurn = false;
    this.lastDice = [1, 1];
    this.lastCard = null;
    this.pendingBuyTileId = null;
    this.auction = null;
    this.debt = null;
    this.pendingTrade = null;
    this.winnerId = null;
    this.log = [];

    this._addLog(`Game started with ${this.players.length} players ($${STARTING_CASH} each).`, 'system');
  }

  // ==================== HELPERS ====================

  _addLog(text, kind = 'info', meta = null) {
    this.log.unshift({
      id: `${this.turnNumber}-${this.log.length + 1}`,
      turn: this.turnNumber,
      text,
      kind,
      meta,
    });
    if (this.log.length > 140) this.log.length = 140;
  }

  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  getPlayer(playerId) {
    return this.players.find((p) => p.id === playerId) || null;
  }

  getActivePlayers() {
    return this.players.filter((p) => !p.bankrupt);
  }

  getTile(tileId) {
    return BOARD_TILES[tileId] || null;
  }

  getPropertyState(tileId) {
    return this.properties[tileId] || null;
  }

  getPlayerProperties(playerId) {
    return BOARD_TILES.filter(
      (t) => OWNABLE_TYPES.has(t.type) && this.properties[t.id]?.ownerId === playerId
    );
  }

  ownsFullGroup(playerId, group) {
    const def = COLOR_GROUPS[group];
    if (!def) return false;
    return def.tiles.every((tid) => this.properties[tid]?.ownerId === playerId);
  }

  groupHasMortgagedTile(group) {
    const def = COLOR_GROUPS[group];
    if (!def) return false;
    return def.tiles.some((tid) => this.properties[tid]?.mortgaged);
  }

  groupHasHouses(group) {
    const def = COLOR_GROUPS[group];
    if (!def) return false;
    return def.tiles.some((tid) => (this.properties[tid]?.houses || 0) > 0);
  }

  getPlayerNetWorth(playerId) {
    const p = this.getPlayer(playerId);
    if (!p || p.bankrupt) return 0;
    let total = p.cash;
    for (const tile of this.getPlayerProperties(playerId)) {
      const st = this.properties[tile.id];
      total += st.mortgaged ? tile.mortgage : tile.price;
      if (tile.houseCost && st.houses > 0) {
        total += st.houses * tile.houseCost;
      }
    }
    return total;
  }

  getMaxLiquidatableCash(playerId) {
    const p = this.getPlayer(playerId);
    if (!p || p.bankrupt) return 0;
    let total = p.cash;
    for (const tile of this.getPlayerProperties(playerId)) {
      const st = this.properties[tile.id];
      if (st.houses > 0 && tile.houseCost) {
        total += st.houses * Math.floor(tile.houseCost / 2);
      }
      if (!st.mortgaged) {
        total += tile.mortgage;
      }
    }
    return total;
  }

  rollDicePair() {
    if (this.diceRoller) {
      const res = this.diceRoller();
      return [Number(res[0]), Number(res[1])];
    }
    const d1 = Math.floor(this.rng() * 6) + 1;
    const d2 = Math.floor(this.rng() * 6) + 1;
    return [d1, d2];
  }

  // ==================== RENT & MOVEMENT ====================

  calculateRent(tileId, diceSum, options = {}) {
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    if (!tile || !st || !st.ownerId || st.mortgaged) return 0;

    if (tile.type === 'property') {
      if (st.houses > 0) {
        return tile.rents[st.houses];
      }
      const base = tile.rents[0];
      return this.ownsFullGroup(st.ownerId, tile.group) ? base * 2 : base;
    }

    if (tile.type === 'railroad') {
      const ownedCount = COLOR_GROUPS.railroad.tiles.filter(
        (tid) => this.properties[tid].ownerId === st.ownerId
      ).length;
      const baseRent = tile.rents[Math.max(0, ownedCount - 1)] || 25;
      return options.railroadMultiplier ? baseRent * options.railroadMultiplier : baseRent;
    }

    if (tile.type === 'utility') {
      const ownedCount = COLOR_GROUPS.utility.tiles.filter(
        (tid) => this.properties[tid].ownerId === st.ownerId
      ).length;
      const mult = options.utilityMultiplier || (ownedCount >= 2 ? 10 : 4);
      return Math.max(2, diceSum) * mult;
    }

    return 0;
  }

  // ==================== TURN & DICE ====================

  rollDice() {
    if (this.phase !== PHASES.PRE_ROLL) {
      return { ok: false, error: 'Cannot roll dice right now.' };
    }

    const player = this.currentPlayer;
    if (player.bankrupt) return { ok: false, error: 'Player is bankrupt.' };

    const [d1, d2] = this.rollDicePair();
    const sum = d1 + d2;
    const isDoubles = d1 === d2;
    this.lastDice = [d1, d2];
    this.lastCard = null;
    this.hasRolledThisTurn = true;
    player.stats.turnsPlayed += 1;

    this._addLog(`${player.name} rolled ${d1} + ${d2} = ${sum}${isDoubles ? ' (DOUBLES!)' : ''}.`, 'dice');

    // JAIL ROLL HANDLING
    if (player.inJail) {
      if (isDoubles) {
        player.inJail = false;
        player.jailTurns = 0;
        this.doublesCount = 0; // Exiting jail on doubles does NOT grant an extra roll
        this._addLog(`${player.name} rolled doubles to break out of Jail!`, 'jail');
        return this._advancePlayerBy(player, sum, false);
      }

      player.jailTurns += 1;
      if (player.jailTurns >= 3) {
        player.inJail = false;
        player.jailTurns = 0;
        this._addLog(`${player.name} failed 3rd jail roll — must pay $50 bail and move ${sum}.`, 'jail');
        if (player.cash >= 50) {
          this._payToBankOrPot(player, 50);
          return this._advancePlayerBy(player, sum, false);
        }
        // Enter debt resolution for $50 bail, then move after paying
        this._enterDebt(player, 50, 'bank', 'Jail bail ($50)', {
          type: 'move_after_bail',
          steps: sum,
        });
        return { ok: true, dice: [d1, d2], path: [], phase: this.phase };
      }

      this._addLog(`${player.name} stays in Jail (attempt ${player.jailTurns}/3).`, 'jail');
      this.phase = PHASES.POST_ROLL;
      return { ok: true, dice: [d1, d2], path: [player.position], phase: this.phase };
    }

    // NORMAL ROLL HANDLING
    if (isDoubles) {
      this.doublesCount += 1;
      if (this.doublesCount >= 3) {
        this._addLog(`${player.name} rolled 3 consecutive doubles — sent straight to Jail!`, 'jail');
        this._sendToJail(player);
        this.phase = PHASES.POST_ROLL;
        return { ok: true, dice: [d1, d2], path: [10], jailed: true, phase: this.phase };
      }
    } else {
      this.doublesCount = 0;
    }

    return this._advancePlayerBy(player, sum, isDoubles);
  }

  _advancePlayerBy(player, steps, grantExtraTurnOnDoubles) {
    const startPos = player.position;
    const path = [];
    for (let i = 1; i <= steps; i++) {
      path.push((startPos + i) % 40);
    }

    const endPos = (startPos + steps) % 40;
    const passedGo = startPos + steps >= 40;
    player.position = endPos;

    if (passedGo) {
      const goBonus = this.rules.doubleGo && endPos === 0 ? 400 : 200;
      player.cash += goBonus;
      player.stats.goPasses += 1;
      this._addLog(
        `${player.name} ${endPos === 0 ? 'landed on' : 'passed'} GO and collected $${goBonus}!`,
        'cash'
      );
    }

    this._resolveLandedTile(player, steps, {}, grantExtraTurnOnDoubles);
    return {
      ok: true,
      dice: [...this.lastDice],
      path,
      passedGo,
      phase: this.phase,
    };
  }

  _movePlayerTo(player, targetIndex, collectGo = true, rentOptions = {}, grantExtraTurn = false) {
    const startPos = player.position;
    const passedGo = collectGo && targetIndex <= startPos && targetIndex !== startPos;
    player.position = targetIndex;

    if (passedGo) {
      const goBonus = this.rules.doubleGo && targetIndex === 0 ? 400 : 200;
      player.cash += goBonus;
      player.stats.goPasses += 1;
      this._addLog(
        `${player.name} ${targetIndex === 0 ? 'landed on' : 'passed'} GO and collected $${goBonus}!`,
        'cash'
      );
    }

    this._resolveLandedTile(player, this.lastDice[0] + this.lastDice[1], rentOptions, grantExtraTurn);
  }

  _resolveLandedTile(player, diceSum, rentOptions = {}, canRollAgain = false) {
    const tile = this.getTile(player.position);

    if (tile.type === 'go' || tile.type === 'jail') {
      this._finishMovementPhase(canRollAgain);
      return;
    }

    if (tile.type === 'parking') {
      if (this.rules.freeParkingJackpot && this.freeParkingPot > 0) {
        const pot = this.freeParkingPot;
        this.freeParkingPot = 0;
        player.cash += pot;
        this._addLog(`${player.name} won the Free Parking jackpot of $${pot}!`, 'cash');
      } else {
        this._addLog(`${player.name} rested at Free Parking.`, 'info');
      }
      this._finishMovementPhase(canRollAgain);
      return;
    }

    if (tile.type === 'go_to_jail') {
      this._addLog(`${player.name} landed on Go To Jail!`, 'jail');
      this._sendToJail(player);
      this.phase = PHASES.POST_ROLL;
      return;
    }

    if (tile.type === 'tax') {
      this._addLog(`${player.name} landed on ${tile.name} ($${tile.amount}).`, 'tax');
      if (player.cash >= tile.amount) {
        this._payToBankOrPot(player, tile.amount);
        this._finishMovementPhase(canRollAgain);
      } else {
        this._enterDebt(player, tile.amount, 'pot', tile.name, {
          type: 'post_debt_turn',
          canRollAgain,
        });
      }
      return;
    }

    if (tile.type === 'chance' || tile.type === 'chest') {
      this._drawAndExecuteCard(player, tile.type, canRollAgain);
      return;
    }

    if (OWNABLE_TYPES.has(tile.type)) {
      const st = this.properties[tile.id];
      if (!st.ownerId) {
        this.pendingBuyTileId = tile.id;
        this._pendingExtraTurn = canRollAgain;
        this.phase = PHASES.BUY_OR_AUCTION;
        this._addLog(`${player.name} landed on unowned ${tile.name} ($${tile.price}).`, 'property');
        return;
      }

      if (st.ownerId === player.id) {
        this._addLog(`${player.name} visited their own ${tile.name}.`, 'info');
        this._finishMovementPhase(canRollAgain);
        return;
      }

      if (st.mortgaged) {
        this._addLog(`${tile.name} is mortgaged — $0 rent owed.`, 'info');
        this._finishMovementPhase(canRollAgain);
        return;
      }

      // Utility special Chance card requires rolling dice for 10x amount if forced
      let effectiveDice = diceSum;
      if (rentOptions.rollDiceForUtility) {
        const [u1, u2] = this.rollDicePair();
        effectiveDice = u1 + u2;
        this._addLog(`${player.name} rolled ${u1} + ${u2} = ${effectiveDice} for Utility rent (10×).`, 'dice');
      }

      const owner = this.getPlayer(st.ownerId);
      const rent = this.calculateRent(tile.id, effectiveDice, rentOptions);
      this._addLog(`${player.name} owes ${owner.name} $${rent} rent for ${tile.name}.`, 'rent');

      if (player.cash >= rent) {
        this._transferCash(player, owner, rent);
        this._finishMovementPhase(canRollAgain);
      } else {
        this._enterDebt(player, rent, owner.id, `Rent on ${tile.name}`, {
          type: 'post_debt_turn',
          canRollAgain,
        });
      }
    }
  }

  _finishMovementPhase(canRollAgain) {
    if (canRollAgain && !this.currentPlayer.inJail && !this.currentPlayer.bankrupt) {
      // Allow rolling again right away, OR player can choose actions before rolling
      this.hasRolledThisTurn = false;
      this.phase = PHASES.PRE_ROLL;
      this._addLog(`${this.currentPlayer.name} rolled doubles and gets another roll!`, 'dice');
    } else {
      this.phase = PHASES.POST_ROLL;
    }
  }

  _sendToJail(player) {
    player.position = 10;
    player.inJail = true;
    player.jailTurns = 0;
    this.doublesCount = 0;
    this.hasRolledThisTurn = true;
  }

  _payToBankOrPot(player, amount) {
    player.cash -= amount;
    if (this.rules.freeParkingJackpot) {
      this.freeParkingPot += amount;
    }
  }

  _transferCash(fromPlayer, toPlayer, amount) {
    fromPlayer.cash -= amount;
    toPlayer.cash += amount;
    fromPlayer.stats.rentPaid += amount;
    toPlayer.stats.rentCollected += amount;
  }

  // ==================== CARDS ====================

  _drawAndExecuteCard(player, deckType, canRollAgain) {
    const deck = deckType === 'chance' ? this.chanceDeck : this.chestDeck;
    if (deck.length === 0) {
      const source = deckType === 'chance' ? CHANCE_CARDS : CHEST_CARDS;
      deck.push(...shuffleIds(source.map((c) => c.id), this.rng));
    }
    const cardId = deck.shift();
    const card = ALL_CARDS_BY_ID[cardId];
    this.lastCard = { ...card };
    this._addLog(`${player.name} drew ${deckType === 'chance' ? 'Chance' : 'Community Chest'}: "${card.text}"`, 'card');

    const eff = card.effect;

    if (eff.type === 'jail_free') {
      player.jailFreeCards.push(card.id);
      this._finishMovementPhase(canRollAgain);
      return;
    }

    // Non-held cards go back to the bottom of the deck
    deck.push(cardId);

    if (eff.type === 'go_to_jail') {
      this._sendToJail(player);
      this.phase = PHASES.POST_ROLL;
      return;
    }

    if (eff.type === 'cash') {
      if (eff.amount >= 0) {
        player.cash += eff.amount;
        this._finishMovementPhase(canRollAgain);
      } else {
        const owed = Math.abs(eff.amount);
        if (player.cash >= owed) {
          this._payToBankOrPot(player, owed);
          this._finishMovementPhase(canRollAgain);
        } else {
          this._enterDebt(player, owed, 'pot', card.text, {
            type: 'post_debt_turn',
            canRollAgain,
          });
        }
      }
      return;
    }

    if (eff.type === 'move_to') {
      this._movePlayerTo(player, eff.target, eff.collectGo !== false, {}, canRollAgain);
      return;
    }

    if (eff.type === 'move_relative') {
      const nextPos = (player.position + eff.delta + 40) % 40;
      player.position = nextPos;
      this._resolveLandedTile(player, this.lastDice[0] + this.lastDice[1], {}, canRollAgain);
      return;
    }

    if (eff.type === 'move_nearest') {
      const targets = eff.targetType === 'railroad' ? [5, 15, 25, 35] : [12, 28];
      let nearest = targets.find((t) => t > player.position);
      if (nearest === undefined) nearest = targets[0];
      const rentOptions =
        eff.targetType === 'railroad'
          ? { railroadMultiplier: eff.multiplier || 2 }
          : { utilityMultiplier: eff.multiplier || 10, rollDiceForUtility: true };
      this._movePlayerTo(player, nearest, true, rentOptions, canRollAgain);
      return;
    }

    if (eff.type === 'repairs') {
      let houses = 0;
      let hotels = 0;
      for (const tile of this.getPlayerProperties(player.id)) {
        const h = this.properties[tile.id].houses;
        if (h === 5) hotels += 1;
        else houses += h;
      }
      const total = houses * eff.perHouse + hotels * eff.perHotel;
      this._addLog(`${player.name} owes $${total} for property repairs (${houses}H, ${hotels} Hotels).`, 'tax');
      if (total === 0) {
        this._finishMovementPhase(canRollAgain);
      } else if (player.cash >= total) {
        this._payToBankOrPot(player, total);
        this._finishMovementPhase(canRollAgain);
      } else {
        this._enterDebt(player, total, 'pot', 'Property Repairs', {
          type: 'post_debt_turn',
          canRollAgain,
        });
      }
      return;
    }

    if (eff.type === 'pay_each_player') {
      const others = this.getActivePlayers().filter((p) => p.id !== player.id);
      const total = others.length * eff.amount;
      if (player.cash >= total) {
        for (const o of others) {
          this._transferCash(player, o, eff.amount);
        }
        this._finishMovementPhase(canRollAgain);
      } else {
        this._enterDebt(player, total, 'all_players', `Pay each player $${eff.amount}`, {
          type: 'pay_each_player',
          perPlayer: eff.amount,
          canRollAgain,
        });
      }
      return;
    }

    if (eff.type === 'collect_each_player') {
      const others = this.getActivePlayers().filter((p) => p.id !== player.id);
      let collected = 0;
      for (const o of others) {
        const pay = Math.min(o.cash, eff.amount);
        o.cash -= pay;
        player.cash += pay;
        collected += pay;
      }
      this._addLog(`${player.name} collected $${collected} from other players.`, 'cash');
      this._finishMovementPhase(canRollAgain);
    }
  }

  // ==================== JAIL ACTIONS ====================

  payJailBail() {
    if (this.phase !== PHASES.PRE_ROLL) return { ok: false, error: 'Can only pay bail before rolling.' };
    const player = this.currentPlayer;
    if (!player.inJail) return { ok: false, error: 'Not in Jail.' };
    if (player.cash < 50) return { ok: false, error: 'Need $50 to pay bail.' };

    this._payToBankOrPot(player, 50);
    player.inJail = false;
    player.jailTurns = 0;
    this._addLog(`${player.name} paid $50 bail and is out of Jail.`, 'jail');
    return { ok: true };
  }

  useJailCard() {
    if (this.phase !== PHASES.PRE_ROLL) return { ok: false, error: 'Can only use Jail card before rolling.' };
    const player = this.currentPlayer;
    if (!player.inJail) return { ok: false, error: 'Not in Jail.' };
    if (player.jailFreeCards.length === 0) return { ok: false, error: 'No Get Out of Jail Free card.' };

    const cardId = player.jailFreeCards.shift();
    if (cardId.startsWith('ch_')) this.chanceDeck.push(cardId);
    else this.chestDeck.push(cardId);

    player.inJail = false;
    player.jailTurns = 0;
    this._addLog(`${player.name} used a Get Out of Jail Free card!`, 'jail');
    return { ok: true };
  }

  // ==================== BUYING & AUCTIONS ====================

  buyProperty() {
    if (this.phase !== PHASES.BUY_OR_AUCTION || this.pendingBuyTileId === null) {
      return { ok: false, error: 'No property available to buy.' };
    }
    const player = this.currentPlayer;
    const tile = this.getTile(this.pendingBuyTileId);
    if (player.cash < tile.price) {
      return { ok: false, error: `Insufficient funds ($${tile.price} required).` };
    }

    player.cash -= tile.price;
    this.properties[tile.id].ownerId = player.id;
    this._addLog(`${player.name} bought ${tile.name} for $${tile.price}!`, 'property');

    const extra = Boolean(this._pendingExtraTurn);
    this.pendingBuyTileId = null;
    this._pendingExtraTurn = false;
    this._finishMovementPhase(extra);
    return { ok: true, tileId: tile.id };
  }

  declineBuyProperty() {
    if (this.phase !== PHASES.BUY_OR_AUCTION || this.pendingBuyTileId === null) {
      return { ok: false, error: 'No property pending.' };
    }
    const tile = this.getTile(this.pendingBuyTileId);
    const extra = Boolean(this._pendingExtraTurn);

    if (!this.rules.auctionsEnabled) {
      this._addLog(`${this.currentPlayer.name} passed on ${tile.name}.`, 'info');
      this.pendingBuyTileId = null;
      this._pendingExtraTurn = false;
      this._finishMovementPhase(extra);
      return { ok: true, auctionStarted: false };
    }

    const active = this.getActivePlayers();
    const startIdx = active.findIndex((p) => p.id === this.currentPlayer.id);
    const order = [];
    for (let i = 0; i < active.length; i++) {
      order.push(active[(startIdx + 1 + i) % active.length].id);
    }

    this.auction = {
      tileId: tile.id,
      highestBid: 0,
      highestBidderId: null,
      participants: order,
      passedIds: [],
      turnIndex: 0,
      extraTurnAfter: extra,
    };
    this.pendingBuyTileId = null;
    this._pendingExtraTurn = false;
    this.phase = PHASES.AUCTION;
    this._addLog(`Auction opened for ${tile.name} (list $${tile.price})!`, 'auction');
    return { ok: true, auctionStarted: true };
  }

  getCurrentAuctionBidderId() {
    if (this.phase !== PHASES.AUCTION || !this.auction) return null;
    return this.auction.participants[this.auction.turnIndex] || null;
  }

  placeBid(playerId, amount) {
    if (this.phase !== PHASES.AUCTION || !this.auction) {
      return { ok: false, error: 'No active auction.' };
    }
    const bidderId = this.getCurrentAuctionBidderId();
    if (playerId !== bidderId) {
      return { ok: false, error: 'Not your turn to bid.' };
    }
    const player = this.getPlayer(playerId);
    const bid = Math.floor(Number(amount));
    if (!Number.isFinite(bid) || bid <= this.auction.highestBid) {
      return { ok: false, error: `Bid must exceed $${this.auction.highestBid}.` };
    }
    if (bid > player.cash) {
      return { ok: false, error: 'Bid exceeds available cash.' };
    }

    this.auction.highestBid = bid;
    this.auction.highestBidderId = playerId;
    this._addLog(`${player.name} bid $${bid} for ${this.getTile(this.auction.tileId).name}.`, 'auction');

    this._advanceAuctionTurn();
    return { ok: true };
  }

  passAuction(playerId) {
    if (this.phase !== PHASES.AUCTION || !this.auction) {
      return { ok: false, error: 'No active auction.' };
    }
    const bidderId = this.getCurrentAuctionBidderId();
    if (playerId !== bidderId) {
      return { ok: false, error: 'Not your turn in auction.' };
    }
    const player = this.getPlayer(playerId);
    this.auction.passedIds.push(playerId);
    this.auction.participants = this.auction.participants.filter((id) => id !== playerId);
    this._addLog(`${player.name} dropped out of the auction.`, 'auction');

    if (this.auction.participants.length === 0) {
      this._concludeAuction();
      return { ok: true, concluded: true };
    }

    // Check if only highest bidder remains
    if (
      this.auction.participants.length === 1 &&
      this.auction.highestBidderId === this.auction.participants[0]
    ) {
      this._concludeAuction();
      return { ok: true, concluded: true };
    }

    if (this.auction.turnIndex >= this.auction.participants.length) {
      this.auction.turnIndex = 0;
    }
    return { ok: true, concluded: false };
  }

  _advanceAuctionTurn() {
    if (!this.auction) return;
    if (
      this.auction.participants.length === 1 &&
      this.auction.highestBidderId === this.auction.participants[0]
    ) {
      this._concludeAuction();
      return;
    }
    this.auction.turnIndex = (this.auction.turnIndex + 1) % this.auction.participants.length;
  }

  _concludeAuction() {
    const a = this.auction;
    const tile = this.getTile(a.tileId);
    const extra = Boolean(a.extraTurnAfter);

    if (a.highestBidderId && a.highestBid > 0) {
      const winner = this.getPlayer(a.highestBidderId);
      winner.cash -= a.highestBid;
      this.properties[tile.id].ownerId = winner.id;
      this._addLog(`Sold! ${winner.name} won ${tile.name} at auction for $${a.highestBid}.`, 'auction');
    } else {
      this._addLog(`No bids placed for ${tile.name}. Returned to bank.`, 'auction');
    }

    this.auction = null;
    this._finishMovementPhase(extra);
  }

  // ==================== BUILDING & MORTGAGING ====================

  canManageAssets(playerId) {
    if (this.phase === PHASES.GAME_OVER) return false;
    if (this.phase === PHASES.AUCTION) return false;
    if (this.phase === PHASES.DEBT_RESOLUTION) {
      return this.debt?.debtorId === playerId;
    }
    return this.currentPlayer?.id === playerId;
  }

  canBuildHouse(playerId, tileId) {
    if (!this.canManageAssets(playerId)) return { ok: false, reason: 'Cannot build right now.' };
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);
    if (!tile || tile.type !== 'property') return { ok: false, reason: 'Not a buildable street.' };
    if (!st || st.ownerId !== playerId) return { ok: false, reason: 'You do not own this property.' };
    if (!this.ownsFullGroup(playerId, tile.group)) return { ok: false, reason: 'Need full color monopoly.' };
    if (this.groupHasMortgagedTile(tile.group)) return { ok: false, reason: 'Unmortgage all tiles in group first.' };
    if (st.houses >= 5) return { ok: false, reason: 'Already has a Hotel.' };

    const groupTiles = COLOR_GROUPS[tile.group].tiles;
    const minHouses = Math.min(...groupTiles.map((tid) => this.properties[tid].houses));
    if (st.houses > minHouses) {
      return { ok: false, reason: 'Must build evenly across the color group.' };
    }

    if (player.cash < tile.houseCost) {
      return { ok: false, reason: `Need $${tile.houseCost} to build.` };
    }

    if (st.houses === 4) {
      if (this.bankHotels < 1) return { ok: false, reason: 'No hotels left in the Bank.' };
    } else {
      if (this.bankHouses < 1) return { ok: false, reason: 'No houses left in the Bank.' };
    }

    return { ok: true };
  }

  buildHouse(playerId, tileId) {
    const check = this.canBuildHouse(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);

    player.cash -= tile.houseCost;
    if (st.houses === 4) {
      st.houses = 5;
      this.bankHotels -= 1;
      this.bankHouses += 4;
      this._addLog(`${player.name} built a Hotel on ${tile.name}!`, 'build');
    } else {
      st.houses += 1;
      this.bankHouses -= 1;
      this._addLog(`${player.name} built House #${st.houses} on ${tile.name}.`, 'build');
    }

    return { ok: true, houses: st.houses };
  }

  canSellHouse(playerId, tileId) {
    if (!this.canManageAssets(playerId)) return { ok: false, reason: 'Cannot sell right now.' };
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    if (!tile || tile.type !== 'property') return { ok: false, reason: 'Not a street.' };
    if (!st || st.ownerId !== playerId) return { ok: false, reason: 'Not your property.' };
    if (st.houses <= 0) return { ok: false, reason: 'No buildings to sell.' };

    const groupTiles = COLOR_GROUPS[tile.group].tiles;
    const maxHouses = Math.max(...groupTiles.map((tid) => this.properties[tid].houses));
    if (st.houses < maxHouses) {
      return { ok: false, reason: 'Must sell evenly across the color group.' };
    }
    return { ok: true };
  }

  sellHouse(playerId, tileId) {
    const check = this.canSellHouse(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };

    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);
    const refund = Math.floor(tile.houseCost / 2);

    if (st.houses === 5) {
      // Downgrade hotel: if bank has 4+ houses, convert normally; otherwise liquidate smoothly
      if (this.bankHouses >= 4) {
        st.houses = 4;
        this.bankHotels += 1;
        this.bankHouses -= 4;
        player.cash += refund;
        this._addLog(`${player.name} sold the Hotel on ${tile.name} (+$${refund}).`, 'build');
      } else {
        // Bank shortage: sell hotel down to 0 across this tile for full 5*refund
        const fullRefund = refund * 5;
        st.houses = 0;
        this.bankHotels += 1;
        player.cash += fullRefund;
        this._addLog(
          `${player.name} liquidated Hotel on ${tile.name} (bank house shortage, +$${fullRefund}).`,
          'build'
        );
      }
    } else {
      st.houses -= 1;
      this.bankHouses += 1;
      player.cash += refund;
      this._addLog(`${player.name} sold a house on ${tile.name} (+$${refund}).`, 'build');
    }

    return { ok: true, houses: st.houses };
  }

  canMortgage(playerId, tileId) {
    if (!this.canManageAssets(playerId)) return { ok: false, reason: 'Cannot mortgage right now.' };
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    if (!tile || !st || st.ownerId !== playerId) return { ok: false, reason: 'Not your property.' };
    if (st.mortgaged) return { ok: false, reason: 'Already mortgaged.' };
    if (tile.group && BUILDABLE_GROUPS.includes(tile.group) && this.groupHasHouses(tile.group)) {
      return { ok: false, reason: 'Sell all houses in color group first.' };
    }
    return { ok: true };
  }

  mortgageProperty(playerId, tileId) {
    const check = this.canMortgage(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);

    st.mortgaged = true;
    player.cash += tile.mortgage;
    this._addLog(`${player.name} mortgaged ${tile.name} (+$${tile.mortgage}).`, 'mortgage');
    return { ok: true };
  }

  getUnmortgageCost(tileId) {
    const tile = this.getTile(tileId);
    return tile ? Math.ceil(tile.mortgage * 1.1) : 0;
  }

  canUnmortgage(playerId, tileId) {
    if (!this.canManageAssets(playerId)) return { ok: false, reason: 'Cannot unmortgage right now.' };
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);
    if (!st || st.ownerId !== playerId) return { ok: false, reason: 'Not your property.' };
    if (!st.mortgaged) return { ok: false, reason: 'Property is not mortgaged.' };
    const cost = this.getUnmortgageCost(tileId);
    if (player.cash < cost) return { ok: false, reason: `Need $${cost} to unmortgage.` };
    return { ok: true, cost };
  }

  unmortgageProperty(playerId, tileId) {
    const check = this.canUnmortgage(playerId, tileId);
    if (!check.ok) return { ok: false, error: check.reason };
    const tile = this.getTile(tileId);
    const st = this.getPropertyState(tileId);
    const player = this.getPlayer(playerId);

    player.cash -= check.cost;
    st.mortgaged = false;
    this._addLog(`${player.name} unmortgaged ${tile.name} (-$${check.cost}).`, 'mortgage');
    return { ok: true };
  }

  // ==================== DEBT RESOLUTION & BANKRUPTCY ====================

  _enterDebt(player, amount, creditorId, reason, afterAction) {
    this.debt = {
      debtorId: player.id,
      amount,
      creditorId, // 'bank' | 'pot' | 'all_players' | playerId
      reason,
      afterAction,
    };
    this.phase = PHASES.DEBT_RESOLUTION;
    this._addLog(
      `${player.name} owes $${amount} (${reason}) and must raise $${amount - player.cash} more!`,
      'warning'
    );
  }

  payDebt() {
    if (this.phase !== PHASES.DEBT_RESOLUTION || !this.debt) {
      return { ok: false, error: 'No active debt.' };
    }
    const debt = this.debt;
    const debtor = this.getPlayer(debt.debtorId);
    if (debtor.cash < debt.amount) {
      return { ok: false, error: `Still short by $${debt.amount - debtor.cash}.` };
    }

    if (debt.creditorId === 'bank') {
      debtor.cash -= debt.amount;
    } else if (debt.creditorId === 'pot') {
      this._payToBankOrPot(debtor, debt.amount);
    } else if (debt.creditorId === 'all_players') {
      const others = this.getActivePlayers().filter((p) => p.id !== debtor.id);
      const per = debt.afterAction?.perPlayer || Math.floor(debt.amount / Math.max(1, others.length));
      for (const o of others) {
        this._transferCash(debtor, o, per);
      }
    } else {
      const creditor = this.getPlayer(debt.creditorId);
      if (creditor && !creditor.bankrupt) {
        this._transferCash(debtor, creditor, debt.amount);
      } else {
        debtor.cash -= debt.amount;
      }
    }

    this._addLog(`${debtor.name} settled $${debt.amount} debt (${debt.reason}).`, 'cash');
    const after = debt.afterAction;
    this.debt = null;

    if (after?.type === 'move_after_bail') {
      return this._advancePlayerBy(debtor, after.steps, false);
    }
    this._finishMovementPhase(Boolean(after?.canRollAgain));
    return { ok: true };
  }

  declareBankruptcy() {
    if (this.phase !== PHASES.DEBT_RESOLUTION || !this.debt) {
      return { ok: false, error: 'No active debt to declare bankruptcy on.' };
    }
    const debt = this.debt;
    const debtor = this.getPlayer(debt.debtorId);

    // Liquidate any remaining buildings first (half value)
    for (const tile of this.getPlayerProperties(debtor.id)) {
      const st = this.properties[tile.id];
      if (st.houses > 0) {
        if (st.houses === 5) this.bankHotels += 1;
        else this.bankHouses += st.houses;
        debtor.cash += st.houses * Math.floor(tile.houseCost / 2);
        st.houses = 0;
      }
    }

    const creditor =
      debt.creditorId !== 'bank' && debt.creditorId !== 'pot' && debt.creditorId !== 'all_players'
        ? this.getPlayer(debt.creditorId)
        : null;

    if (creditor && !creditor.bankrupt) {
      // Transfer remaining cash, jail cards, and all properties
      const cashGiven = Math.max(0, debtor.cash);
      creditor.cash += cashGiven;
      debtor.cash = 0;
      creditor.jailFreeCards.push(...debtor.jailFreeCards);
      debtor.jailFreeCards = [];
      for (const tile of this.getPlayerProperties(debtor.id)) {
        this.properties[tile.id].ownerId = creditor.id;
      }
      this._addLog(
        `${debtor.name} declared BANKRUPTCY to ${creditor.name}! All assets transferred.`,
        'bankrupt'
      );
    } else {
      // Return cash/cards/properties to Bank
      if (debt.creditorId === 'all_players') {
        const others = this.getActivePlayers().filter((p) => p.id !== debtor.id);
        const share = others.length > 0 ? Math.floor(Math.max(0, debtor.cash) / others.length) : 0;
        for (const o of others) o.cash += share;
      }
      debtor.cash = 0;
      for (const cardId of debtor.jailFreeCards) {
        if (cardId.startsWith('ch_')) this.chanceDeck.push(cardId);
        else this.chestDeck.push(cardId);
      }
      debtor.jailFreeCards = [];
      for (const tile of this.getPlayerProperties(debtor.id)) {
        this.properties[tile.id].ownerId = null;
        this.properties[tile.id].mortgaged = false;
        this.properties[tile.id].houses = 0;
      }
      this._addLog(`${debtor.name} declared BANKRUPTCY! Properties returned to the Bank.`, 'bankrupt');
    }

    debtor.bankrupt = true;
    debtor.inJail = false;
    this.debt = null;
    this.doublesCount = 0;

    const alive = this.getActivePlayers();
    if (alive.length <= 1) {
      this.winnerId = alive[0]?.id || null;
      this.phase = PHASES.GAME_OVER;
      if (alive[0]) {
        this._addLog(`🏆 ${alive[0].name} wins the game!`, 'victory');
      }
      return { ok: true, gameOver: true, winnerId: this.winnerId };
    }

    // Advance turn to next active player
    this.phase = PHASES.POST_ROLL;
    this.endTurn();
    return { ok: true, gameOver: false };
  }

  // ==================== TRADING ====================

  validateTrade(offer) {
    if (!offer || !offer.fromId || !offer.toId || offer.fromId === offer.toId) {
      return { ok: false, error: 'Select two distinct players.' };
    }
    const from = this.getPlayer(offer.fromId);
    const to = this.getPlayer(offer.toId);
    if (!from || !to || from.bankrupt || to.bankrupt) {
      return { ok: false, error: 'Both players must be active.' };
    }

    const giveCash = Math.max(0, Math.floor(Number(offer.giveCash) || 0));
    const receiveCash = Math.max(0, Math.floor(Number(offer.receiveCash) || 0));
    const giveTiles = Array.isArray(offer.giveTiles) ? offer.giveTiles : [];
    const receiveTiles = Array.isArray(offer.receiveTiles) ? offer.receiveTiles : [];
    const giveJailCards = Math.max(0, Math.floor(Number(offer.giveJailCards) || 0));
    const receiveJailCards = Math.max(0, Math.floor(Number(offer.receiveJailCards) || 0));

    if (
      giveCash === 0 &&
      receiveCash === 0 &&
      giveTiles.length === 0 &&
      receiveTiles.length === 0 &&
      giveJailCards === 0 &&
      receiveJailCards === 0
    ) {
      return { ok: false, error: 'Trade offer cannot be empty.' };
    }

    if (giveCash > from.cash) return { ok: false, error: `${from.name} lacks $${giveCash}.` };
    if (receiveCash > to.cash) return { ok: false, error: `${to.name} lacks $${receiveCash}.` };
    if (giveJailCards > from.jailFreeCards.length) return { ok: false, error: 'Not enough Jail Free cards.' };
    if (receiveJailCards > to.jailFreeCards.length) return { ok: false, error: `${to.name} lacks Jail Free cards.` };

    for (const tid of giveTiles) {
      const tile = this.getTile(tid);
      const st = this.getPropertyState(tid);
      if (!st || st.ownerId !== from.id) return { ok: false, error: `Invalid property in offer.` };
      if (tile.group && BUILDABLE_GROUPS.includes(tile.group) && this.groupHasHouses(tile.group)) {
        return { ok: false, error: `Sell houses in ${COLOR_GROUPS[tile.group].name} before trading.` };
      }
    }
    for (const tid of receiveTiles) {
      const tile = this.getTile(tid);
      const st = this.getPropertyState(tid);
      if (!st || st.ownerId !== to.id) return { ok: false, error: `Invalid requested property.` };
      if (tile.group && BUILDABLE_GROUPS.includes(tile.group) && this.groupHasHouses(tile.group)) {
        return { ok: false, error: `Sell houses in ${COLOR_GROUPS[tile.group].name} before trading.` };
      }
    }

    return {
      ok: true,
      normalized: {
        fromId: from.id,
        toId: to.id,
        giveCash,
        receiveCash,
        giveTiles: [...new Set(giveTiles)],
        receiveTiles: [...new Set(receiveTiles)],
        giveJailCards,
        receiveJailCards,
      },
    };
  }

  executeTrade(offer) {
    const check = this.validateTrade(offer);
    if (!check.ok) return { ok: false, error: check.error };
    const t = check.normalized;
    const from = this.getPlayer(t.fromId);
    const to = this.getPlayer(t.toId);

    from.cash = from.cash - t.giveCash + t.receiveCash;
    to.cash = to.cash - t.receiveCash + t.giveCash;

    for (const tid of t.giveTiles) this.properties[tid].ownerId = to.id;
    for (const tid of t.receiveTiles) this.properties[tid].ownerId = from.id;

    for (let i = 0; i < t.giveJailCards; i++) {
      const c = from.jailFreeCards.shift();
      if (c) to.jailFreeCards.push(c);
    }
    for (let i = 0; i < t.receiveJailCards; i++) {
      const c = to.jailFreeCards.shift();
      if (c) from.jailFreeCards.push(c);
    }

    this._addLog(
      `Trade completed between ${from.name} and ${to.name} (${t.giveTiles.length} ↔ ${t.receiveTiles.length} properties).`,
      'trade'
    );
    this.pendingTrade = null;
    return { ok: true };
  }

  // ==================== END TURN ====================

  endTurn() {
    if (this.phase === PHASES.GAME_OVER) return { ok: false, error: 'Game is over.' };
    if (this.phase !== PHASES.POST_ROLL) {
      return { ok: false, error: 'Cannot end turn before resolving current phase.' };
    }

    const total = this.players.length;
    let nextIdx = (this.currentPlayerIndex + 1) % total;
    for (let i = 0; i < total; i++) {
      if (!this.players[nextIdx].bankrupt) break;
      nextIdx = (nextIdx + 1) % total;
    }

    this.currentPlayerIndex = nextIdx;
    this.turnNumber += 1;
    this.doublesCount = 0;
    this.hasRolledThisTurn = false;
    this.lastCard = null;
    this.phase = PHASES.PRE_ROLL;

    this._addLog(`--- ${this.currentPlayer.name}'s turn (Turn ${this.turnNumber}) ---`, 'turn');
    return { ok: true, currentPlayerId: this.currentPlayer.id };
  }

  // ==================== SERIALIZATION ====================

  serialize() {
    return clone({
      version: 1,
      rules: this.rules,
      players: this.players,
      properties: this.properties,
      bankHouses: this.bankHouses,
      bankHotels: this.bankHotels,
      freeParkingPot: this.freeParkingPot,
      chanceDeck: this.chanceDeck,
      chestDeck: this.chestDeck,
      currentPlayerIndex: this.currentPlayerIndex,
      turnNumber: this.turnNumber,
      phase: this.phase,
      doublesCount: this.doublesCount,
      hasRolledThisTurn: this.hasRolledThisTurn,
      lastDice: this.lastDice,
      lastCard: this.lastCard,
      pendingBuyTileId: this.pendingBuyTileId,
      _pendingExtraTurn: Boolean(this._pendingExtraTurn),
      auction: this.auction,
      debt: this.debt,
      winnerId: this.winnerId,
      log: this.log,
    });
  }

  static deserialize(data, options = {}) {
    if (!data || data.version !== 1 || !Array.isArray(data.players)) {
      throw new Error('Invalid Monopoly save state');
    }
    const engine = new MonopolyEngine({
      _hydrating: true,
      rng: options.rng,
      diceRoller: options.diceRoller,
    });
    engine.rules = clone(data.rules);
    engine.players = clone(data.players);
    engine.properties = clone(data.properties);
    engine.bankHouses = data.bankHouses;
    engine.bankHotels = data.bankHotels;
    engine.freeParkingPot = data.freeParkingPot || 0;
    engine.chanceDeck = clone(data.chanceDeck);
    engine.chestDeck = clone(data.chestDeck);
    engine.currentPlayerIndex = data.currentPlayerIndex;
    engine.turnNumber = data.turnNumber;
    engine.phase = data.phase;
    engine.doublesCount = data.doublesCount || 0;
    engine.hasRolledThisTurn = Boolean(data.hasRolledThisTurn);
    engine.lastDice = clone(data.lastDice || [1, 1]);
    engine.lastCard = data.lastCard ? clone(data.lastCard) : null;
    engine.pendingBuyTileId = data.pendingBuyTileId ?? null;
    engine._pendingExtraTurn = Boolean(data._pendingExtraTurn);
    engine.auction = data.auction ? clone(data.auction) : null;
    engine.debt = data.debt ? clone(data.debt) : null;
    engine.pendingTrade = null;
    engine.winnerId = data.winnerId ?? null;
    engine.log = clone(data.log || []);
    return engine;
  }
}
