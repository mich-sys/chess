// Interactive DOM controller for Atelier Monopoly.
import {
  BOARD_TILES,
  COLOR_GROUPS,
  TOKEN_PRESETS,
  PLAYER_COLORS,
  OWNABLE_TYPES,
  BUILDABLE_GROUPS,
} from './boardData.js';
import { MonopolyEngine, PHASES } from './engine.js';
import { stepAI, evaluateTradeOffer } from './ai.js';
import { MonopolyAudio } from './audio.js';
import { monoMpCall, buildMonoInviteUrl } from './mpClient.js';

const SAVE_KEY = 'atelier_monopoly_save_v1';

const TILE_ICONS = {
  go: '🏁',
  jail: '⛓️',
  parking: '🅿️',
  go_to_jail: '🚓',
  chance: '❓',
  chest: '🧰',
  tax: '💸',
  railroad: '🚂',
  utility: '⚡',
};

const dom = {
  turnPill: document.getElementById('mono-turn-pill'),
  speedControl: document.getElementById('mono-speed-control'),
  btnSound: document.getElementById('btn-mono-sound'),
  soundIcon: document.getElementById('mono-sound-icon'),
  btnTrade: document.getElementById('btn-mono-trade'),
  btnOnline: document.getElementById('btn-mono-online'),
  btnOpenTrade: document.getElementById('btn-mono-open-trade'),
  btnRulesInfo: document.getElementById('btn-mono-rules-info'),
  btnNewGame: document.getElementById('btn-mono-new-game'),

  aliveBadge: document.getElementById('mono-alive-badge'),
  playerList: document.getElementById('mono-player-list'),
  bankHouses: document.getElementById('mono-bank-houses'),
  bankHotels: document.getElementById('mono-bank-hotels'),

  board: document.getElementById('mono-board'),
  jackpotPill: document.getElementById('mono-jackpot-pill'),
  centerBanner: document.getElementById('mono-center-banner'),
  diceTray: document.getElementById('mono-dice-tray'),
  die1: document.getElementById('mono-die-1'),
  die2: document.getElementById('mono-die-2'),
  centerPrompt: document.getElementById('mono-center-prompt'),
  centerActions: document.getElementById('mono-center-actions'),
  cardBanner: document.getElementById('mono-card-banner'),
  cardDeck: document.getElementById('mono-card-deck'),
  cardText: document.getElementById('mono-card-text'),
  rulesTag: document.getElementById('mono-rules-tag'),

  rightTabs: document.getElementById('mono-right-tabs'),
  tabProps: document.getElementById('tab-mono-props'),
  tabLog: document.getElementById('tab-mono-log'),
  tabChat: document.getElementById('tab-mono-chat'),
  portfolioView: document.getElementById('mono-portfolio-view'),
  logView: document.getElementById('mono-log-view'),
  chatView: document.getElementById('mono-chat-view'),
  chatFeed: document.getElementById('mono-chat-feed'),
  chatForm: document.getElementById('mono-chat-form'),
  chatInput: document.getElementById('mono-chat-input'),
  btnChatSend: document.getElementById('btn-mono-chat-send'),

  // Setup Modal
  setupModal: document.getElementById('mono-setup-modal'),
  btnCloseSetup: document.getElementById('btn-mono-close-setup'),
  btnCancelSetup: document.getElementById('btn-mono-cancel-setup'),
  btnStartGame: document.getElementById('btn-mono-start-game'),
  setupModeBtns: document.getElementById('mono-setup-mode-btns'),
  setupLocalPane: document.getElementById('mono-setup-local-pane'),
  setupOnlinePane: document.getElementById('mono-setup-online-pane'),
  setupRulesSection: document.getElementById('mono-setup-rules-section'),
  setupYouPreview: document.getElementById('setup-you-preview'),
  setupYouName: document.getElementById('setup-you-name'),
  setupYouTokens: document.getElementById('setup-you-tokens'),
  setupYouColors: document.getElementById('setup-you-colors'),
  aiCountBtns: document.getElementById('mono-ai-count-btns'),
  setupOpponents: document.getElementById('mono-setup-opponents'),
  onlineEntry: document.getElementById('mono-online-entry'),
  onlineMaxPlayers: document.getElementById('mono-online-max-players'),
  btnCreateRoom: document.getElementById('btn-mono-create-room'),
  joinCodeInput: document.getElementById('mono-join-code-input'),
  btnJoinRoom: document.getElementById('btn-mono-join-room'),
  onlineLobby: document.getElementById('mono-online-lobby'),
  lobbyCode: document.getElementById('mono-lobby-code'),
  btnCopyInvite: document.getElementById('btn-mono-copy-invite'),
  btnLeaveRoom: document.getElementById('btn-mono-leave-room'),
  lobbySeats: document.getElementById('mono-lobby-seats'),
  lobbyHostControls: document.getElementById('mono-lobby-host-controls'),
  lobbyAiTier: document.getElementById('mono-lobby-ai-tier'),
  btnLobbyAddAi: document.getElementById('btn-mono-lobby-add-ai'),
  btnLobbyStart: document.getElementById('btn-mono-lobby-start'),
  lobbyWaitMsg: document.getElementById('mono-lobby-wait-msg'),
  onlineError: document.getElementById('mono-online-error'),
  ruleAuctions: document.getElementById('rule-auctions'),
  ruleFreeParking: document.getElementById('rule-freeparking'),
  ruleDoubleGo: document.getElementById('rule-doublego'),

  // Deed Modal
  deedModal: document.getElementById('mono-deed-modal'),
  btnCloseDeed: document.getElementById('btn-mono-close-deed'),
  deedTitle: document.getElementById('mono-deed-title'),
  deedOwner: document.getElementById('mono-deed-owner'),
  deedContent: document.getElementById('mono-deed-content'),
  deedFooter: document.getElementById('mono-deed-footer'),

  // Auction Modal
  auctionModal: document.getElementById('mono-auction-modal'),
  auctionTitle: document.getElementById('mono-auction-title'),
  auctionSubtitle: document.getElementById('mono-auction-subtitle'),
  auctionDeed: document.getElementById('mono-auction-deed'),
  auctionHighVal: document.getElementById('mono-auction-high-val'),
  auctionLeader: document.getElementById('mono-auction-leader'),
  auctionTurn: document.getElementById('mono-auction-turn'),
  auctionControls: document.getElementById('mono-auction-controls'),

  // Trade Modal
  tradeModal: document.getElementById('mono-trade-modal'),
  btnCloseTrade: document.getElementById('btn-mono-close-trade'),
  btnCancelTrade: document.getElementById('btn-mono-cancel-trade'),
  btnSubmitTrade: document.getElementById('btn-mono-submit-trade'),
  tradePartner: document.getElementById('mono-trade-partner'),
  tradeFromLabel: document.getElementById('mono-trade-from-label'),
  tradeToLabel: document.getElementById('mono-trade-to-label'),
  tradeGiveCash: document.getElementById('mono-trade-give-cash'),
  tradeGetCash: document.getElementById('mono-trade-get-cash'),
  tradeGiveProps: document.getElementById('mono-trade-give-props'),
  tradeGetProps: document.getElementById('mono-trade-get-props'),
  tradeGiveJail: document.getElementById('mono-trade-give-jail'),
  tradeGetJail: document.getElementById('mono-trade-get-jail'),
  tradeFeedback: document.getElementById('mono-trade-feedback'),

  // Incoming Trade Offer Modal
  incomingTradeModal: document.getElementById('mono-incoming-trade-modal'),
  incTradeTitle: document.getElementById('mono-inc-trade-title'),
  incTradeSummary: document.getElementById('mono-inc-trade-summary'),
  btnAcceptTrade: document.getElementById('btn-mono-accept-trade'),
  btnDeclineTrade: document.getElementById('btn-mono-decline-trade'),

  // Game Over Modal
  gameoverModal: document.getElementById('mono-gameover-modal'),
  goIcon: document.getElementById('mono-go-icon'),
  goTitle: document.getElementById('mono-go-title'),
  goSubtitle: document.getElementById('mono-go-subtitle'),
  goCash: document.getElementById('mono-go-cash'),
  goWorth: document.getElementById('mono-go-worth'),
  goProps: document.getElementById('mono-go-props'),
  goTurns: document.getElementById('mono-go-turns'),
  btnGoInspect: document.getElementById('btn-mono-go-inspect'),
  btnGoNew: document.getElementById('btn-mono-go-new'),

  toast: document.getElementById('mono-toast'),
};

const audio = new MonopolyAudio();
let engine = null;
let tileElements = [];
let speedMultiplier = 1;
let rightTab = 'props';
let isAnimating = false;
let aiTimer = null;
let toastTimer = null;
let isPaused = true;
let hasActiveGame = false;
let setupMandatory = false;
let onCancelMandatory = null;
let setupMode = 'local'; // 'local' | 'online'
let setupAiCount = 2;
let selectedYouToken = TOKEN_PRESETS[0].id;
let selectedYouColor = PLAYER_COLORS[0].hex;
let portfolioOwnerId = null;
const collapsedGroups = new Set();

// Online Multiplayer State
let onlineRoom = null;
let onlinePollTimer = null;
let onlineAiTimer = null;
let lastHandledEventId = null;
let pendingLocalTrade = null;

function isOnlinePlaying() {
  return Boolean(onlineRoom && (onlineRoom.status === 'playing' || onlineRoom.status === 'finished'));
}

function canActForPlayer(playerId) {
  if (!playerId) return false;
  const p = engine?.getPlayer(playerId);
  if (!p || p.isAI) return false;
  if (!onlineRoom) return true;
  return onlineRoom.role === 'player' && onlineRoom.mySeatId === playerId;
}

// ==================== PERSISTENCE ====================

function saveEngine() {
  if (!engine || !hasActiveGame || onlineRoom) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(engine.serialize()));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedEngine() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return MonopolyEngine.deserialize(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function hasSavedMonopolyGame() {
  return Boolean(loadSavedEngine());
}

export function hasActiveMonopolyGame() {
  return hasActiveGame || Boolean(onlineRoom);
}

export function getMonopolySummary() {
  if (onlineRoom) {
    return `Online Room ${onlineRoom.code}`;
  }
  if (!engine || !hasActiveGame) return null;
  const alive = engine.getActivePlayers().length;
  if (engine.phase === PHASES.GAME_OVER) {
    const win = engine.getPlayer(engine.winnerId);
    return win ? `Finished · ${win.name} Won` : 'Game Finished';
  }
  return `Turn ${engine.turnNumber} · ${alive} Players`;
}

export function pauseMonopoly() {
  isPaused = true;
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
  if (onlinePollTimer) {
    clearInterval(onlinePollTimer);
    onlinePollTimer = null;
  }
  if (onlineAiTimer) {
    clearTimeout(onlineAiTimer);
    onlineAiTimer = null;
  }
}

export function resumeMonopoly() {
  isPaused = false;
  renderAll();
  if (onlineRoom) {
    startOnlinePolling();
    scheduleOnlineAIIfNeeded();
  } else if (hasActiveGame) {
    scheduleAIIfNeeded();
  }
}

function showToast(msg) {
  dom.toast.textContent = msg;
  dom.toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.add('hidden');
  }, 2400);
}

// ==================== BOARD DOM INITIALIZATION ====================

function buildBoardDom() {
  // Remove any previously generated tiles while keeping .mono-center
  tileElements.forEach((el) => el.remove());
  tileElements = [];

  for (const tile of BOARD_TILES) {
    const el = document.createElement('div');
    el.className = `mono-tile ${tile.edge === 'corner' ? 'corner-tile' : `edge-${tile.edge}`}`;
    el.style.gridRow = String(tile.row);
    el.style.gridColumn = String(tile.col);
    el.dataset.tileId = String(tile.id);

    if (tile.edge !== 'corner' && tile.colorHex) {
      const band = document.createElement('div');
      band.className = 'tile-band';
      band.style.background = tile.colorHex;
      el.appendChild(band);
    }

    const body = document.createElement('div');
    body.className = 'tile-body';

    const icon = TILE_ICONS[tile.type] || '';
    if (icon) {
      const iconEl = document.createElement('div');
      iconEl.className = 'tile-icon';
      iconEl.textContent = icon;
      body.appendChild(iconEl);
    }

    const nameEl = document.createElement('div');
    nameEl.className = 'tile-name';
    nameEl.textContent = tile.shortName;
    body.appendChild(nameEl);

    if (tile.price) {
      const priceEl = document.createElement('div');
      priceEl.className = 'tile-price';
      priceEl.textContent = `$${tile.price}`;
      body.appendChild(priceEl);
    } else if (tile.type === 'tax') {
      const priceEl = document.createElement('div');
      priceEl.className = 'tile-price';
      priceEl.textContent = `-$${tile.amount}`;
      body.appendChild(priceEl);
    }

    el.appendChild(body);

    const ownerBar = document.createElement('div');
    ownerBar.className = 'tile-owner-bar';
    el.appendChild(ownerBar);

    const tokensHost = document.createElement('div');
    tokensHost.className = 'tile-tokens';
    el.appendChild(tokensHost);

    el.addEventListener('click', () => openDeedModal(tile.id));
    dom.board.appendChild(el);
    tileElements[tile.id] = el;
  }
}

// ==================== RENDERING ====================

function renderDeedCardHtml(tile) {
  const headerColor = tile.colorHex || '#3a4254';
  if (tile.type === 'property') {
    const rows = [
      ['Rent', `$${tile.rents[0]}`],
      ['With Color Set', `$${tile.rents[0] * 2}`],
      ['With 1 House', `$${tile.rents[1]}`],
      ['With 2 Houses', `$${tile.rents[2]}`],
      ['With 3 Houses', `$${tile.rents[3]}`],
      ['With 4 Houses', `$${tile.rents[4]}`],
      ['With HOTEL', `$${tile.rents[5]}`],
      ['House Cost', `$${tile.houseCost}`],
      ['Mortgage Value', `$${tile.mortgage}`],
    ];
    return `
      <div class="deed-banner" style="background:${headerColor}">${tile.name}</div>
      <div class="deed-table">
        ${rows.map(([k, v]) => `<div class="deed-row"><span>${k}</span><strong class="mono">${v}</strong></div>`).join('')}
      </div>
    `;
  }
  if (tile.type === 'railroad') {
    return `
      <div class="deed-banner" style="background:#3a4254">🚂 ${tile.name}</div>
      <div class="deed-table">
        <div class="deed-row"><span>1 Railroad Owned</span><strong class="mono">$25</strong></div>
        <div class="deed-row"><span>2 Railroads Owned</span><strong class="mono">$50</strong></div>
        <div class="deed-row"><span>3 Railroads Owned</span><strong class="mono">$100</strong></div>
        <div class="deed-row"><span>4 Railroads Owned</span><strong class="mono">$200</strong></div>
        <div class="deed-row"><span>Mortgage Value</span><strong class="mono">$${tile.mortgage}</strong></div>
      </div>
    `;
  }
  if (tile.type === 'utility') {
    return `
      <div class="deed-banner" style="background:#465a6e">⚡ ${tile.name}</div>
      <div class="deed-table">
        <div class="deed-row"><span>1 Utility Owned</span><strong class="mono">4× Dice Roll</strong></div>
        <div class="deed-row"><span>2 Utilities Owned</span><strong class="mono">10× Dice Roll</strong></div>
        <div class="deed-row"><span>Mortgage Value</span><strong class="mono">$${tile.mortgage}</strong></div>
      </div>
    `;
  }
  return `
    <div class="deed-banner" style="background:#262d3d">${tile.name}</div>
    <div class="deed-table">
      <div class="deed-row"><span>Space Type</span><strong class="mono">${tile.type.toUpperCase()}</strong></div>
      ${tile.amount ? `<div class="deed-row"><span>Fee</span><strong class="mono">$${tile.amount}</strong></div>` : ''}
    </div>
  `;
}

function renderBoardState(overridePos = null) {
  const cur = engine.currentPlayer;
  for (const tile of BOARD_TILES) {
    const el = tileElements[tile.id];
    if (!el) continue;

    const st = engine.getPropertyState(tile.id);
    el.classList.toggle('mortgaged', Boolean(st?.mortgaged));
    el.classList.toggle('active-landed', Boolean(cur && !cur.bankrupt && cur.position === tile.id));

    const ownerBar = el.querySelector('.tile-owner-bar');
    if (ownerBar) {
      const owner = st?.ownerId ? engine.getPlayer(st.ownerId) : null;
      ownerBar.style.background = owner ? owner.color : 'transparent';
    }

    const band = el.querySelector('.tile-band');
    if (band) {
      band.innerHTML = '';
      if (st && st.houses > 0) {
        if (st.houses === 5) {
          const h = document.createElement('span');
          h.className = 'hotel-pip';
          h.title = 'Hotel';
          band.appendChild(h);
        } else {
          for (let i = 0; i < st.houses; i++) {
            const pip = document.createElement('span');
            pip.className = 'house-pip';
            band.appendChild(pip);
          }
        }
      }
    }

    const tokensHost = el.querySelector('.tile-tokens');
    if (tokensHost) tokensHost.innerHTML = '';
  }

  for (const p of engine.players) {
    if (p.bankrupt) continue;
    const pos = overridePos && overridePos[p.id] !== undefined ? overridePos[p.id] : p.position;
    const host = tileElements[pos]?.querySelector('.tile-tokens');
    if (!host) continue;
    const tok = document.createElement('div');
    tok.className = `board-token ${cur?.id === p.id ? 'is-current' : ''}`;
    tok.style.borderColor = p.color;
    tok.textContent = p.tokenIcon;
    tok.title = `${p.name} ($${p.cash})`;
    host.appendChild(tok);
  }
}

function renderPlayers() {
  const alive = engine.getActivePlayers();
  dom.aliveBadge.textContent = `${alive.length} Active`;
  dom.bankHouses.textContent = String(engine.bankHouses);
  dom.bankHotels.textContent = String(engine.bankHotels);

  dom.playerList.innerHTML = '';
  for (const p of engine.players) {
    const card = document.createElement('div');
    const isActive = !p.bankrupt && engine.currentPlayer?.id === p.id;
    card.className = `mono-player-card ${isActive ? 'active' : ''} ${p.bankrupt ? 'bankrupt' : ''}`;

    const props = engine.getPlayerProperties(p.id);
    const tileName = p.bankrupt ? 'Bankrupt' : engine.getTile(p.position)?.shortName || 'GO';
    const worth = engine.getPlayerNetWorth(p.id);

    const isMe = Boolean(onlineRoom && onlineRoom.mySeatId === p.id);
    const seatTag = p.isAI ? p.aiLevel : isMe ? 'You' : onlineRoom ? 'Online' : 'Human';

    card.innerHTML = `
      <div class="mp-card-head">
        <div class="mp-token-badge" style="border-color:${p.color}">${p.tokenIcon}</div>
        <div class="mp-info">
          <div class="mp-name-row">
            <span class="mp-name">${p.name}</span>
          </div>
          <div class="mp-pos">@ ${tileName}</div>
        </div>
        <div class="mp-cash-col">
          <div class="mp-cash">$${p.cash}</div>
          <div class="mp-worth">Net $${worth}</div>
        </div>
      </div>
      <div class="mp-meta-row">
        <div class="mp-group-dots">
          ${props
            .map((t) => {
              const st = engine.getPropertyState(t.id);
              return `<span class="mp-prop-dot ${st.mortgaged ? 'mortgaged' : ''}" style="background:${t.colorHex || '#888'}" title="${t.name}"></span>`;
            })
            .join('')}
        </div>
        <div class="mp-badges">
          <span class="mp-tag">${seatTag}</span>
          ${p.inJail ? `<span class="mp-flag jail">JAIL (${p.jailTurns}/3)</span>` : ''}
          ${p.jailFreeCards.length > 0 ? `<span class="mp-flag card">🔑×${p.jailFreeCards.length}</span>` : ''}
        </div>
      </div>
    `;
    dom.playerList.appendChild(card);
  }
}

function renderCenterConsole() {
  const cur = engine.currentPlayer;
  dom.die1.textContent = String(engine.lastDice[0]);
  dom.die2.textContent = String(engine.lastDice[1]);

  if (engine.rules.freeParkingJackpot) {
    dom.jackpotPill.classList.remove('hidden');
    dom.jackpotPill.textContent = `Free Parking: $${engine.freeParkingPot}`;
  } else {
    dom.jackpotPill.classList.add('hidden');
  }

  const ruleBits = [];
  if (engine.rules.auctionsEnabled) ruleBits.push('Auctions');
  if (engine.rules.freeParkingJackpot) ruleBits.push('Free Parking Pot');
  if (engine.rules.doubleGo) ruleBits.push('Double GO');
  dom.rulesTag.textContent = ruleBits.length ? ruleBits.join(' · ') : 'Classic Rules';

  if (engine.lastCard) {
    dom.cardBanner.className = `card-reveal-banner ${engine.lastCard.deck}`;
    dom.cardDeck.textContent = engine.lastCard.deck === 'chance' ? 'CHANCE' : 'COMMUNITY CHEST';
    dom.cardText.textContent = engine.lastCard.text;
  } else {
    dom.cardBanner.classList.add('hidden');
  }

  const roomPrefix = onlineRoom ? `Room ${onlineRoom.code} · ` : '';

  if (engine.phase === PHASES.GAME_OVER) {
    const winner = engine.getPlayer(engine.winnerId);
    dom.turnPill.textContent = `${roomPrefix}${winner ? `🏆 ${winner.name} Wins!` : 'Game Over'}`;
    dom.centerBanner.textContent = winner ? `🏆 ${winner.name} Wins!` : 'Game Over';
    dom.centerPrompt.textContent = 'All rivals are bankrupt.';
    dom.centerActions.innerHTML = '';
    addActionBtn('New Game', 'btn-primary', () => openMonopolySetup());
    return;
  }

  dom.turnPill.textContent = `${roomPrefix}Turn ${engine.turnNumber} · ${cur.name}`;
  dom.centerBanner.innerHTML = `<span>${cur.tokenIcon}</span><span>${cur.name}'s Turn</span>`;
  dom.centerActions.innerHTML = '';

  if (isAnimating) {
    dom.centerPrompt.textContent = 'Rolling & moving token...';
    return;
  }

  if (engine.phase === PHASES.AUCTION) {
    dom.centerPrompt.textContent = 'Live property auction in progress.';
    return;
  }

  if (engine.phase === PHASES.DEBT_RESOLUTION && engine.debt) {
    const debtor = engine.getPlayer(engine.debt.debtorId);
    const shortfall = Math.max(0, engine.debt.amount - debtor.cash);
    dom.centerPrompt.textContent = `${debtor.name} owes $${engine.debt.amount} (${engine.debt.reason}). ${
      shortfall > 0 ? `Raise $${shortfall} via mortgages/houses!` : 'Ready to pay debt!'
    }`;
    if (canActForPlayer(debtor.id)) {
      if (shortfall === 0) {
        addActionBtn('Pay Debt ($' + engine.debt.amount + ')', 'btn-primary', () => {
          performGameAction('pay_debt');
        });
      }
      addActionBtn('Declare Bankruptcy', 'btn-danger-subtle', () => {
        performGameAction('bankrupt');
      });
    }
    return;
  }

  if (cur.isAI) {
    dom.centerPrompt.textContent = `${cur.name} (${cur.aiLevel} AI) is thinking...`;
    return;
  }

  if (!canActForPlayer(cur.id)) {
    dom.centerPrompt.textContent =
      onlineRoom?.role === 'spectator'
        ? `Spectating — ${cur.name}'s turn.`
        : `Waiting for ${cur.name} to play...`;
    return;
  }

  // Authorized human turn controls
  if (engine.phase === PHASES.PRE_ROLL) {
    if (cur.inJail) {
      dom.centerPrompt.textContent = `In Jail (attempt ${cur.jailTurns}/3). Roll doubles, pay $50, or use a card.`;
      addActionBtn('🎲 Roll for Doubles', 'btn-primary', () => handleHumanRoll());
      if (cur.cash >= 50) {
        addActionBtn('Pay $50 Bail', 'btn-secondary', () => performGameAction('pay_bail'));
      }
      if (cur.jailFreeCards.length > 0) {
        addActionBtn('🔑 Use Jail Card', 'btn-secondary', () => performGameAction('use_jail_card'));
      }
    } else {
      dom.centerPrompt.textContent = engine.doublesCount > 0
        ? 'Doubles! Roll again or manage properties first.'
        : 'Roll the dice to advance around the board.';
      addActionBtn('🎲 Roll Dice', 'btn-primary', () => handleHumanRoll());
    }
    return;
  }

  if (engine.phase === PHASES.BUY_OR_AUCTION && engine.pendingBuyTileId !== null) {
    const tile = engine.getTile(engine.pendingBuyTileId);
    dom.centerPrompt.textContent = `${tile.name} is unowned — Price $${tile.price}.`;
    if (cur.cash >= tile.price) {
      addActionBtn(`Buy for $${tile.price}`, 'btn-primary', () => performGameAction('buy'));
    }
    addActionBtn(engine.rules.auctionsEnabled ? '🔨 Send to Auction' : 'Pass', 'btn-secondary', () => {
      performGameAction('decline');
    });
    return;
  }

  if (engine.phase === PHASES.POST_ROLL) {
    dom.centerPrompt.textContent = 'Manage properties, propose a trade, or end your turn.';
    addActionBtn('End Turn →', 'btn-primary', () => performGameAction('end_turn'));
  }
}

function addActionBtn(label, cls, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn ${cls}`;
  btn.textContent = label;
  btn.addEventListener('click', onClick);
  dom.centerActions.appendChild(btn);
}

function renderPortfolio() {
  const defaultTarget =
    engine.phase === PHASES.DEBT_RESOLUTION && engine.debt
      ? engine.getPlayer(engine.debt.debtorId)
      : engine.currentPlayer;

  const selectedPlayer =
    (portfolioOwnerId && engine.getPlayer(portfolioOwnerId)) || defaultTarget;

  if (!selectedPlayer) return;
  const props = engine.getPlayerProperties(selectedPlayer.id);
  const ownedMonopolies = BUILDABLE_GROUPS.filter((g) =>
    engine.ownsFullGroup(selectedPlayer.id, g)
  ).length;

  dom.portfolioView.innerHTML = '';

  const summary = document.createElement('div');
  summary.className = 'portfolio-summary';
  summary.innerHTML = `
    <div class="portfolio-summary-meta">
      <span><strong>${selectedPlayer.name}</strong> · ${props.length} ${props.length === 1 ? 'Property' : 'Properties'}</span>
      <span>${ownedMonopolies} ${ownedMonopolies === 1 ? 'Monopoly' : 'Monopolies'}</span>
    </div>
    <div class="portfolio-owner-pills"></div>
  `;
  const pillsHost = summary.querySelector('.portfolio-owner-pills');
  for (const p of engine.players) {
    if (p.bankrupt) continue;
    const pCount = engine.getPlayerProperties(p.id).length;
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = `owner-pill ${p.id === selectedPlayer.id ? 'active' : ''}`;
    pill.textContent = `${p.tokenIcon} ${p.name} (${pCount})`;
    pill.addEventListener('click', () => {
      portfolioOwnerId = p.id === defaultTarget?.id ? null : p.id;
      renderPortfolio();
    });
    pillsHost.appendChild(pill);
  }
  dom.portfolioView.appendChild(summary);

  if (props.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-moves';
    empty.textContent = `${selectedPlayer.name} owns no properties yet.`;
    dom.portfolioView.appendChild(empty);
    return;
  }

  const byGroup = new Map();
  for (const tile of props) {
    const g = tile.group || 'other';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(tile);
  }

  const canEdit = canActForPlayer(selectedPlayer.id) && engine.canManageAssets(selectedPlayer.id);

  for (const [groupKey, tiles] of byGroup.entries()) {
    const gDef = COLOR_GROUPS[groupKey];
    const hasMono = engine.ownsFullGroup(selectedPlayer.id, groupKey);
    const isCollapsed = collapsedGroups.has(groupKey);
    const wrap = document.createElement('div');
    wrap.className = `portfolio-group ${isCollapsed ? 'collapsed' : ''}`;

    const headerBtn = document.createElement('button');
    headerBtn.type = 'button';
    headerBtn.className = 'pg-header';
    headerBtn.innerHTML = `
      <span class="pg-swatch">
        <span class="pg-color" style="background:${gDef?.hex || '#777'}"></span>
        <span>${gDef?.name || groupKey} (${tiles.length}/${gDef?.tiles.length || tiles.length})</span>
      </span>
      <span class="pg-header-right">
        ${hasMono && BUILDABLE_GROUPS.includes(groupKey) ? '<span class="pg-mono-tag">MONOPOLY</span>' : ''}
        <span class="pg-chevron">${isCollapsed ? '▸' : '▾'}</span>
      </span>
    `;
    headerBtn.addEventListener('click', () => {
      if (collapsedGroups.has(groupKey)) collapsedGroups.delete(groupKey);
      else collapsedGroups.add(groupKey);
      renderPortfolio();
    });
    wrap.appendChild(headerBtn);

    const rowsHost = document.createElement('div');
    rowsHost.className = 'pg-rows';

    for (const tile of tiles) {
      const st = engine.getPropertyState(tile.id);
      const row = document.createElement('div');
      row.className = 'pg-row';

      const nameSpan = document.createElement('span');
      nameSpan.className = 'pg-row-name';
      const houseTag = st.houses === 5 ? ' 🏨' : st.houses > 0 ? ` 🏠×${st.houses}` : '';
      nameSpan.textContent = `${tile.shortName}${houseTag}${st.mortgaged ? ' (M)' : ''}`;
      nameSpan.addEventListener('click', () => openDeedModal(tile.id));
      row.appendChild(nameSpan);

      const ctrls = document.createElement('div');
      ctrls.className = 'pg-row-controls';

      if (tile.type === 'property' && hasMono) {
        const bCheck = engine.canBuildHouse(selectedPlayer.id, tile.id);
        const btnBuild = document.createElement('button');
        btnBuild.type = 'button';
        btnBuild.className = 'btn-micro';
        btnBuild.textContent = st.houses === 4 ? '+🏨' : '+🏠';
        btnBuild.title = bCheck.ok ? `Build ($${tile.houseCost})` : bCheck.reason;
        btnBuild.disabled = !canEdit || !bCheck.ok;
        btnBuild.addEventListener('click', () => {
          performGameAction('build', { tileId: tile.id });
        });
        ctrls.appendChild(btnBuild);

        const sCheck = engine.canSellHouse(selectedPlayer.id, tile.id);
        const btnSell = document.createElement('button');
        btnSell.type = 'button';
        btnSell.className = 'btn-micro';
        btnSell.textContent = '-🏠';
        btnSell.title = sCheck.ok ? `Sell house (+$${Math.floor(tile.houseCost / 2)})` : sCheck.reason;
        btnSell.disabled = !canEdit || !sCheck.ok;
        btnSell.addEventListener('click', () => {
          performGameAction('sell', { tileId: tile.id });
        });
        ctrls.appendChild(btnSell);
      }

      if (st.mortgaged) {
        const uCheck = engine.canUnmortgage(selectedPlayer.id, tile.id);
        const btnUnm = document.createElement('button');
        btnUnm.type = 'button';
        btnUnm.className = 'btn-micro';
        btnUnm.textContent = `Unm $${engine.getUnmortgageCost(tile.id)}`;
        btnUnm.disabled = !canEdit || !uCheck.ok;
        btnUnm.addEventListener('click', () => {
          performGameAction('unmortgage', { tileId: tile.id });
        });
        ctrls.appendChild(btnUnm);
      } else {
        const mCheck = engine.canMortgage(selectedPlayer.id, tile.id);
        const btnMort = document.createElement('button');
        btnMort.type = 'button';
        btnMort.className = 'btn-micro';
        btnMort.textContent = `M +$${tile.mortgage}`;
        btnMort.title = mCheck.ok ? `Mortgage for $${tile.mortgage}` : mCheck.reason;
        btnMort.disabled = !canEdit || !mCheck.ok;
        btnMort.addEventListener('click', () => {
          performGameAction('mortgage', { tileId: tile.id });
        });
        ctrls.appendChild(btnMort);
      }

      row.appendChild(ctrls);
      rowsHost.appendChild(row);
    }

    wrap.appendChild(rowsHost);
    dom.portfolioView.appendChild(wrap);
  }
}

function renderLog() {
  dom.logView.innerHTML = '';
  for (const entry of engine.log) {
    const div = document.createElement('div');
    div.className = `mono-log-entry kind-${entry.kind}`;
    div.textContent = entry.text;
    dom.logView.appendChild(div);
  }
}

function renderAuctionModal() {
  if (engine.phase !== PHASES.AUCTION || !engine.auction) {
    dom.auctionModal.classList.add('hidden');
    return;
  }
  const a = engine.auction;
  const tile = engine.getTile(a.tileId);
  const leader = a.highestBidderId ? engine.getPlayer(a.highestBidderId) : null;
  const bidderId = engine.getCurrentAuctionBidderId();
  const bidder = engine.getPlayer(bidderId);

  dom.auctionTitle.textContent = `Auction: ${tile.name}`;
  dom.auctionSubtitle.textContent = `List Price $${tile.price} · ${a.participants.length} bidders left`;
  dom.auctionDeed.innerHTML = renderDeedCardHtml(tile);
  dom.auctionHighVal.textContent = `$${a.highestBid}`;
  dom.auctionLeader.textContent = leader ? `Leading: ${leader.tokenIcon} ${leader.name}` : 'No bids placed yet';
  dom.auctionTurn.textContent = bidder ? `Turn: ${bidder.tokenIcon} ${bidder.name} ($${bidder.cash})` : 'Concluding...';

  dom.auctionControls.innerHTML = '';
  if (bidder && canActForPlayer(bidder.id)) {
    const minNext = a.highestBid === 0 ? 10 : a.highestBid + 10;
    [10, 25, 50, 100].forEach((inc) => {
      const amount = a.highestBid === 0 ? Math.max(10, inc) : a.highestBid + inc;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-secondary btn-sm';
      btn.textContent = `Bid $${amount}`;
      btn.disabled = amount > bidder.cash || amount < minNext;
      btn.addEventListener('click', () => {
        performGameAction('bid', { amount });
      });
      dom.auctionControls.appendChild(btn);
    });

    const passBtn = document.createElement('button');
    passBtn.type = 'button';
    passBtn.className = 'btn btn-danger-subtle btn-sm';
    passBtn.textContent = 'Pass / Drop Out';
    passBtn.addEventListener('click', () => {
      performGameAction('pass_auction');
    });
    dom.auctionControls.appendChild(passBtn);
  } else {
    dom.auctionControls.innerHTML = `<span class="modal-subtitle">${
      bidder?.isAI ? 'AI bidder deciding...' : `Waiting for ${bidder?.name || 'bidder'}...`
    }</span>`;
  }

  dom.auctionModal.classList.remove('hidden');
}

function renderGameOverModal() {
  if (engine.phase !== PHASES.GAME_OVER) {
    dom.gameoverModal.classList.add('hidden');
    return;
  }
  const win = engine.getPlayer(engine.winnerId);
  if (!win) return;
  dom.goIcon.textContent = win.tokenIcon;
  dom.goTitle.textContent = `${win.name} Wins!`;
  dom.goSubtitle.textContent = 'Monopolized the board and bankrupted all rivals.';
  dom.goCash.textContent = `$${win.cash}`;
  dom.goWorth.textContent = `$${engine.getPlayerNetWorth(win.id)}`;
  dom.goProps.textContent = String(engine.getPlayerProperties(win.id).length);
  dom.goTurns.textContent = String(engine.turnNumber);
  dom.gameoverModal.classList.remove('hidden');
}

function renderChat() {
  const isOnline = Boolean(onlineRoom);
  dom.tabChat.classList.toggle('hidden', !isOnline);
  dom.rightTabs.classList.toggle('three-tabs', isOnline);

  if (!isOnline && rightTab === 'chat') {
    rightTab = 'props';
    dom.tabProps.classList.add('active');
    dom.tabLog.classList.remove('active');
    dom.tabChat.classList.remove('active');
    dom.portfolioView.classList.remove('hidden');
    dom.logView.classList.add('hidden');
    dom.chatView.classList.add('hidden');
  }

  if (!onlineRoom) return;
  dom.chatFeed.innerHTML = '';
  for (const m of onlineRoom.chat || []) {
    const row = document.createElement('div');
    row.className = `mono-chat-msg ${m.kind === 'system' ? 'is-system' : ''}`;
    if (m.kind === 'system') {
      row.textContent = m.text;
    } else {
      const authorSpan = document.createElement('span');
      authorSpan.className = 'mono-chat-author';
      if (m.color) authorSpan.style.color = m.color;
      authorSpan.textContent = `${m.author}:`;
      row.appendChild(authorSpan);
      row.appendChild(document.createTextNode(m.text));
    }
    dom.chatFeed.appendChild(row);
  }
  dom.chatFeed.scrollTop = dom.chatFeed.scrollHeight;
}

function renderAll() {
  if (!engine) return;
  renderBoardState();
  renderPlayers();
  renderCenterConsole();
  renderPortfolio();
  renderLog();
  renderChat();
  renderAuctionModal();
  if (engine.phase === PHASES.GAME_OVER) {
    renderGameOverModal();
  }
  const canTrade =
    engine.phase !== PHASES.GAME_OVER &&
    engine.phase !== PHASES.AUCTION &&
    (onlineRoom
      ? onlineRoom.role === 'player' && !engine.getPlayer(onlineRoom.mySeatId)?.bankrupt && !onlineRoom.pendingTrade
      : !engine.currentPlayer?.isAI);
  dom.btnTrade.disabled = !canTrade;
  dom.btnOpenTrade.disabled = !canTrade;
}

function afterStateChange() {
  saveEngine();
  renderAll();
  if (engine.phase === PHASES.GAME_OVER) {
    audio.playVictory();
  }
  scheduleAIIfNeeded();
}

async function performGameAction(moveType, extra = {}) {
  if (onlineRoom) {
    try {
      const res = await monoMpCall({
        action: 'game_action',
        code: onlineRoom.code,
        moveType,
        ...extra,
      });
      if (!res.ok) {
        showToast(res.error || 'Action failed.');
        return;
      }
      await applyOnlineSnapshot(res.room);
    } catch (err) {
      showToast(err.message || 'Network error.');
    }
    return;
  }

  let ok = false;
  if (moveType === 'buy') {
    ok = engine.buyProperty().ok;
    if (ok) audio.playCash();
  } else if (moveType === 'decline') {
    ok = engine.declineBuyProperty().ok;
  } else if (moveType === 'bid') {
    const bidderId = engine.getCurrentAuctionBidderId();
    ok = engine.placeBid(bidderId, extra.amount).ok;
    if (ok) audio.playGavel();
  } else if (moveType === 'pass_auction') {
    const bidderId = engine.getCurrentAuctionBidderId();
    ok = engine.passAuction(bidderId).ok;
  } else if (moveType === 'pay_bail') {
    ok = engine.payJailBail().ok;
    if (ok) audio.playCash();
  } else if (moveType === 'use_jail_card') {
    ok = engine.useJailCard().ok;
    if (ok) audio.playCard();
  } else if (moveType === 'build') {
    ok = engine.buildHouse(engine.getPropertyState(extra.tileId)?.ownerId, extra.tileId).ok;
    if (ok) audio.playBuild();
  } else if (moveType === 'sell') {
    ok = engine.sellHouse(engine.getPropertyState(extra.tileId)?.ownerId, extra.tileId).ok;
    if (ok) audio.playCash();
  } else if (moveType === 'mortgage') {
    ok = engine.mortgageProperty(engine.getPropertyState(extra.tileId)?.ownerId, extra.tileId).ok;
    if (ok) audio.playCash();
  } else if (moveType === 'unmortgage') {
    ok = engine.unmortgageProperty(engine.getPropertyState(extra.tileId)?.ownerId, extra.tileId).ok;
    if (ok) audio.playCash();
  } else if (moveType === 'pay_debt') {
    ok = engine.payDebt().ok;
    if (ok) audio.playRent();
  } else if (moveType === 'bankrupt') {
    ok = engine.declareBankruptcy().ok;
  } else if (moveType === 'end_turn') {
    ok = engine.endTurn().ok;
  }

  if (ok) afterStateChange();
}

// ==================== ANIMATION & AI LOOP ====================

async function animatePath(playerId, path, startPos) {
  if (!path || path.length === 0) return;
  isAnimating = true;
  renderCenterConsole();

  const stepDelay = Math.max(25, Math.round(115 / speedMultiplier));
  for (let i = 0; i < path.length; i++) {
    renderBoardState({ [playerId]: path[i] });
    audio.playTokenHop(i);
    await new Promise((r) => setTimeout(r, stepDelay));
  }
  isAnimating = false;
  renderBoardState();
}

async function handleHumanRoll() {
  if (isAnimating || engine.phase !== PHASES.PRE_ROLL) return;
  const cur = engine.currentPlayer;
  if (!canActForPlayer(cur?.id)) return;
  const startPos = cur.position;

  dom.diceTray.classList.add('rolling');
  audio.playDiceRoll();
  await new Promise((r) => setTimeout(r, Math.round(280 / speedMultiplier)));
  dom.diceTray.classList.remove('rolling');

  if (onlineRoom) {
    try {
      const res = await monoMpCall({
        action: 'game_action',
        code: onlineRoom.code,
        moveType: 'roll',
      });
      if (!res.ok) {
        showToast(res.error || 'Could not roll.');
        return;
      }
      await applyOnlineSnapshot(res.room);
    } catch (err) {
      showToast(err.message || 'Network error.');
    }
    return;
  }

  const res = engine.rollDice();
  if (!res.ok) {
    showToast(res.error);
    return;
  }

  dom.die1.textContent = String(res.dice[0]);
  dom.die2.textContent = String(res.dice[1]);

  if (res.path && res.path.length > 0 && !res.jailed) {
    await animatePath(cur.id, res.path, startPos);
  }
  if (res.jailed) audio.playJail();
  else if (res.passedGo) audio.playCash();
  if (engine.lastCard) audio.playCard();

  afterStateChange();
}

function scheduleAIIfNeeded() {
  if (aiTimer) {
    clearTimeout(aiTimer);
    aiTimer = null;
  }
  if (onlineRoom) {
    scheduleOnlineAIIfNeeded();
    return;
  }
  if (isPaused || isAnimating || !engine || engine.phase === PHASES.GAME_OVER) return;

  const needsAi =
    (engine.phase === PHASES.AUCTION && engine.getPlayer(engine.getCurrentAuctionBidderId())?.isAI) ||
    (engine.phase === PHASES.DEBT_RESOLUTION && engine.getPlayer(engine.debt?.debtorId)?.isAI) ||
    (engine.phase !== PHASES.AUCTION && engine.phase !== PHASES.DEBT_RESOLUTION && engine.currentPlayer?.isAI);

  if (!needsAi) return;

  const delay = Math.max(80, Math.round(620 / speedMultiplier));
  aiTimer = setTimeout(async () => {
    aiTimer = null;
    if (isPaused || onlineRoom || document.documentElement.dataset.activeGame !== 'monopoly') return;

    const cur = engine.currentPlayer;
    const prevPhase = engine.phase;
    const prevPos = cur?.position;

    if (prevPhase === PHASES.PRE_ROLL && cur?.isAI) {
      dom.diceTray.classList.add('rolling');
      audio.playDiceRoll();
      await new Promise((r) => setTimeout(r, Math.round(220 / speedMultiplier)));
      dom.diceTray.classList.remove('rolling');
    }

    const step = stepAI(engine);
    if (step.acted) {
      if (step.type === 'roll' && step.res?.path?.length && !step.res.jailed && cur) {
        await animatePath(cur.id, step.res.path, prevPos);
      } else if (step.type === 'auction') {
        audio.playGavel();
      } else if (step.type === 'buy_decision' && engine.phase !== PHASES.AUCTION) {
        audio.playCash();
      }
      afterStateChange();
    }
  }, delay);
}

// ==================== ONLINE ROOM CONTROLLER ====================

function setOnlineError(msg = '') {
  if (!msg) {
    dom.onlineError.classList.add('hidden');
    dom.onlineError.textContent = '';
  } else {
    dom.onlineError.textContent = msg;
    dom.onlineError.classList.remove('hidden');
  }
}

function renderOnlineLobby() {
  if (!onlineRoom || onlineRoom.status !== 'lobby') {
    dom.onlineEntry.classList.remove('hidden');
    dom.onlineLobby.classList.add('hidden');
    return;
  }

  dom.onlineEntry.classList.add('hidden');
  dom.onlineLobby.classList.remove('hidden');
  dom.lobbyCode.textContent = onlineRoom.code;

  dom.lobbySeats.innerHTML = '';
  for (const s of onlineRoom.seats) {
    const tDef = TOKEN_PRESETS.find((t) => t.id === s.token) || TOKEN_PRESETS[0];
    const row = document.createElement('div');
    row.className = 'lobby-seat-item';

    const left = document.createElement('div');
    left.className = 'lobby-seat-left';
    left.innerHTML = `
      <span class="lobby-seat-dot" style="background:${s.color}"></span>
      <span>${tDef.icon}</span>
      <strong>${s.name}</strong>
      <span class="mp-tag">${s.isAI ? `AI · ${s.aiLevel}` : s.isHost ? 'Host' : 'Player'}</span>
      ${s.seatId === onlineRoom.mySeatId ? '<span class="pg-mono-tag">(You)</span>' : ''}
    `;
    row.appendChild(left);

    if (onlineRoom.isHost && s.isAI) {
      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'btn-micro';
      rmBtn.textContent = 'Remove';
      rmBtn.addEventListener('click', () => removeAiInLobby(s.seatId));
      row.appendChild(rmBtn);
    }
    dom.lobbySeats.appendChild(row);
  }

  dom.lobbyHostControls.classList.toggle('hidden', !onlineRoom.isHost);
  dom.lobbyWaitMsg.classList.toggle('hidden', onlineRoom.isHost);
  dom.btnLobbyAddAi.disabled = onlineRoom.seats.length >= onlineRoom.maxPlayers;
  dom.btnLobbyStart.disabled = onlineRoom.seats.length < 2;
}

async function applyOnlineSnapshot(room) {
  if (!room) return;
  const prevStatus = onlineRoom?.status;
  onlineRoom = room;

  if (room.status === 'lobby') {
    renderOnlineLobby();
    renderChat();
    return;
  }

  // Playing or Finished
  if (prevStatus === 'lobby' || !dom.setupModal.classList.contains('hidden')) {
    dom.setupModal.classList.add('hidden');
  }
  hasActiveGame = true;
  setupMandatory = false;
  onCancelMandatory = null;

  if (room.engineState) {
    engine = MonopolyEngine.deserialize(room.engineState);
  }

  const evt = room.lastEvent;
  if (evt && evt.id !== lastHandledEventId) {
    lastHandledEventId = evt.id;
    if ((evt.type === 'roll' || evt.type === 'ai_roll') && evt.path?.length && !evt.jailed) {
      audio.playDiceRoll();
      await animatePath(evt.actorId, evt.path, evt.startPos);
      if (evt.passedGo) audio.playCash();
    } else if (evt.jailed) {
      audio.playJail();
    } else if (evt.type === 'bid' || evt.type === 'ai_auction') {
      audio.playGavel();
    } else if (evt.type === 'buy' || evt.type === 'trade_done') {
      audio.playCash();
    }
    if (engine.phase === PHASES.GAME_OVER) {
      audio.playVictory();
    }
  }

  renderAll();
  renderIncomingTradeModal();
  scheduleOnlineAIIfNeeded();
}

function startOnlinePolling() {
  if (onlinePollTimer) {
    clearInterval(onlinePollTimer);
    onlinePollTimer = null;
  }
  if (!onlineRoom) return;
  onlinePollTimer = setInterval(async () => {
    if (isPaused || !onlineRoom || document.documentElement.dataset.activeGame !== 'monopoly') return;
    try {
      const res = await monoMpCall({
        action: 'poll',
        code: onlineRoom.code,
        playerName: dom.setupYouName.value.trim() || 'Player',
      });
      if (res.ok && res.room) {
        if (res.room.version !== onlineRoom.version || res.room.status !== onlineRoom.status) {
          await applyOnlineSnapshot(res.room);
        }
      }
    } catch {
      // Transient polling errors ignored
    }
  }, 1100);
}

function scheduleOnlineAIIfNeeded() {
  if (onlineAiTimer) {
    clearTimeout(onlineAiTimer);
    onlineAiTimer = null;
  }
  if (isPaused || isAnimating || !onlineRoom || onlineRoom.status !== 'playing' || !onlineRoom.isHost || !engine) {
    return;
  }

  const needsAi =
    (engine.phase === PHASES.AUCTION && engine.getPlayer(engine.getCurrentAuctionBidderId())?.isAI) ||
    (engine.phase === PHASES.DEBT_RESOLUTION && engine.getPlayer(engine.debt?.debtorId)?.isAI) ||
    (engine.phase !== PHASES.AUCTION && engine.phase !== PHASES.DEBT_RESOLUTION && engine.currentPlayer?.isAI);

  if (!needsAi) return;

  const delay = Math.max(120, Math.round(650 / speedMultiplier));
  onlineAiTimer = setTimeout(async () => {
    onlineAiTimer = null;
    if (isPaused || !onlineRoom || onlineRoom.status !== 'playing' || !onlineRoom.isHost) return;
    try {
      const res = await monoMpCall({ action: 'step_ai', code: onlineRoom.code });
      if (res.ok && res.room && !res.skipped) {
        await applyOnlineSnapshot(res.room);
      }
    } catch {
      // Retry on next poll
    }
  }, delay);
}

async function createOnlineRoom() {
  setOnlineError('');
  try {
    const res = await monoMpCall({
      action: 'create',
      playerName: dom.setupYouName.value.trim() || 'Host',
      token: selectedYouToken,
      color: selectedYouColor,
      maxPlayers: Number(dom.onlineMaxPlayers.value) || 4,
      rules: {
        auctionsEnabled: dom.ruleAuctions.checked,
        freeParkingJackpot: dom.ruleFreeParking.checked,
        doubleGo: dom.ruleDoubleGo.checked,
      },
    });
    if (!res.ok) {
      setOnlineError(res.error || 'Could not create room.');
      return;
    }
    lastHandledEventId = null;
    await applyOnlineSnapshot(res.room);
    startOnlinePolling();
    showToast(`Room ${res.room.code} created!`);
  } catch (err) {
    setOnlineError(err.message || 'Network error.');
  }
}

async function joinOnlineRoom(explicitCode = null) {
  setOnlineError('');
  const code = (explicitCode || dom.joinCodeInput.value || '').trim().toUpperCase();
  if (code.length < 4) {
    setOnlineError('Enter a 6-character room code.');
    return;
  }
  try {
    const res = await monoMpCall({
      action: 'join',
      code,
      playerName: dom.setupYouName.value.trim() || 'Player',
      token: selectedYouToken,
      color: selectedYouColor,
    });
    if (!res.ok) {
      setOnlineError(res.error || 'Could not join room.');
      return;
    }
    lastHandledEventId = null;
    await applyOnlineSnapshot(res.room);
    startOnlinePolling();
    showToast(
      res.room.role === 'spectator'
        ? `Joined room ${res.room.code} as Spectator`
        : `Joined room ${res.room.code}!`
    );
  } catch (err) {
    setOnlineError(err.message || 'Network error.');
  }
}

async function syncLobbySeat() {
  if (!onlineRoom || onlineRoom.status !== 'lobby' || onlineRoom.role !== 'player') return;
  try {
    const res = await monoMpCall({
      action: 'update_seat',
      code: onlineRoom.code,
      playerName: dom.setupYouName.value.trim() || 'Player',
      token: selectedYouToken,
      color: selectedYouColor,
    });
    if (res.ok && res.room) {
      await applyOnlineSnapshot(res.room);
    }
  } catch {
    // Ignore transient errors
  }
}

async function addAiInLobby() {
  if (!onlineRoom) return;
  setOnlineError('');
  try {
    const res = await monoMpCall({
      action: 'add_ai',
      code: onlineRoom.code,
      aiLevel: dom.lobbyAiTier.value,
    });
    if (!res.ok) setOnlineError(res.error || 'Could not add AI.');
    else await applyOnlineSnapshot(res.room);
  } catch (err) {
    setOnlineError(err.message || 'Network error.');
  }
}

async function removeAiInLobby(seatId) {
  if (!onlineRoom) return;
  try {
    const res = await monoMpCall({
      action: 'remove_ai',
      code: onlineRoom.code,
      seatId,
    });
    if (res.ok && res.room) await applyOnlineSnapshot(res.room);
  } catch {
    // Ignore
  }
}

async function startOnlineMatch() {
  if (!onlineRoom) return;
  setOnlineError('');
  try {
    const res = await monoMpCall({
      action: 'start',
      code: onlineRoom.code,
      rules: {
        auctionsEnabled: dom.ruleAuctions.checked,
        freeParkingJackpot: dom.ruleFreeParking.checked,
        doubleGo: dom.ruleDoubleGo.checked,
      },
    });
    if (!res.ok) {
      setOnlineError(res.error || 'Could not start match.');
      return;
    }
    await applyOnlineSnapshot(res.room);
  } catch (err) {
    setOnlineError(err.message || 'Network error.');
  }
}

async function leaveOnlineRoom({ silent = false } = {}) {
  const prev = onlineRoom;
  onlineRoom = null;
  lastHandledEventId = null;
  if (onlinePollTimer) {
    clearInterval(onlinePollTimer);
    onlinePollTimer = null;
  }
  if (onlineAiTimer) {
    clearTimeout(onlineAiTimer);
    onlineAiTimer = null;
  }
  if (prev) {
    try {
      await monoMpCall({ action: 'leave', code: prev.code });
    } catch {
      // Ignore cleanup errors
    }
  }
  renderOnlineLobby();
  renderAll();
  if (!silent) showToast('Left online room.');
}

async function sendOnlineChat(e) {
  e.preventDefault();
  if (!onlineRoom) return;
  const text = dom.chatInput.value.trim();
  if (!text) return;
  dom.chatInput.value = '';
  try {
    const res = await monoMpCall({
      action: 'chat',
      code: onlineRoom.code,
      text,
      playerName: dom.setupYouName.value.trim() || 'Player',
    });
    if (res.ok && res.room) {
      await applyOnlineSnapshot(res.room);
    }
  } catch {
    // Ignore
  }
}

// ==================== MODALS: DEED, SETUP, TRADE ====================

function openDeedModal(tileId) {
  const tile = engine.getTile(tileId);
  if (!tile) return;
  const st = engine.getPropertyState(tileId);
  const owner = st?.ownerId ? engine.getPlayer(st.ownerId) : null;

  dom.deedTitle.textContent = tile.name;
  dom.deedOwner.textContent = owner
    ? `Owned by ${owner.tokenIcon} ${owner.name}${st.mortgaged ? ' · MORTGAGED' : ''}`
    : OWNABLE_TYPES.has(tile.type)
    ? `Unowned · Price $${tile.price}`
    : 'Board Space';
  dom.deedContent.innerHTML = renderDeedCardHtml(tile);

  dom.deedFooter.innerHTML = '';
  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'btn btn-primary';
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', () => {
    dom.deedModal.classList.add('hidden');
  });
  dom.deedFooter.appendChild(closeBtn);
  dom.deedModal.classList.remove('hidden');
}

function renderYouPickers() {
  const tokenDef = TOKEN_PRESETS.find((t) => t.id === selectedYouToken) || TOKEN_PRESETS[0];
  dom.setupYouPreview.textContent = tokenDef.icon;
  dom.setupYouPreview.style.borderColor = selectedYouColor;

  dom.setupYouTokens.innerHTML = '';
  for (const t of TOKEN_PRESETS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `token-choice ${t.id === selectedYouToken ? 'active' : ''}`;
    btn.dataset.tokenId = t.id;
    btn.innerHTML = `<span class="token-choice-icon">${t.icon}</span><span>${t.name}</span>`;
    btn.addEventListener('click', () => {
      selectedYouToken = t.id;
      renderYouPickers();
      renderSetupOpponentRows();
      syncLobbySeat();
    });
    dom.setupYouTokens.appendChild(btn);
  }

  dom.setupYouColors.innerHTML = '';
  for (const c of PLAYER_COLORS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `color-choice ${c.hex === selectedYouColor ? 'active' : ''}`;
    btn.style.background = c.hex;
    btn.title = c.name;
    btn.setAttribute('aria-label', c.name);
    btn.textContent = c.hex === selectedYouColor ? '✓' : '';
    btn.addEventListener('click', () => {
      selectedYouColor = c.hex;
      renderYouPickers();
      renderSetupOpponentRows();
      syncLobbySeat();
    });
    dom.setupYouColors.appendChild(btn);
  }
}

function renderSetupOpponentRows() {
  const existing = [...dom.setupOpponents.querySelectorAll('.setup-player-row')].map((row) => ({
    name: row.querySelector('.setup-name')?.value,
    type: row.querySelector('.setup-type')?.value,
    token: row.querySelector('.setup-token')?.value,
    color: row.querySelector('.setup-color')?.value,
  }));

  dom.setupOpponents.innerHTML = '';
  const defaults = [
    { name: 'Baroness', type: 'savvy' },
    { name: 'Tycoon', type: 'tycoon' },
    { name: 'Duke', type: 'casual' },
  ];

  const availableTokens = TOKEN_PRESETS.filter((t) => t.id !== selectedYouToken);
  const availableColors = PLAYER_COLORS.filter((c) => c.hex !== selectedYouColor);

  for (let i = 0; i < setupAiCount; i++) {
    const prev = existing[i];
    const def = defaults[i];
    const pickedToken =
      prev?.token && prev.token !== selectedYouToken
        ? prev.token
        : availableTokens[i % availableTokens.length].id;
    const pickedColor =
      prev?.color && prev.color !== selectedYouColor
        ? prev.color
        : availableColors[i % availableColors.length].hex;
    const pickedType = prev?.type || def.type;
    const pickedName = prev?.name || def.name;

    const row = document.createElement('div');
    row.className = 'setup-player-row';
    row.innerHTML = `
      <select class="select-input setup-token" aria-label="Opponent ${i + 1} character">
        ${TOKEN_PRESETS.map(
          (t) => `<option value="${t.id}" ${t.id === pickedToken ? 'selected' : ''}>${t.icon}</option>`
        ).join('')}
      </select>
      <select class="select-input setup-color" aria-label="Opponent ${i + 1} color">
        ${PLAYER_COLORS.map(
          (c) => `<option value="${c.hex}" ${c.hex === pickedColor ? 'selected' : ''}>${c.name}</option>`
        ).join('')}
      </select>
      <input type="text" class="text-input setup-name" value="${pickedName}" maxlength="18" />
      <select class="select-input setup-type" aria-label="Opponent ${i + 1} AI difficulty">
        <option value="casual" ${pickedType === 'casual' ? 'selected' : ''}>AI · Casual</option>
        <option value="savvy" ${pickedType === 'savvy' ? 'selected' : ''}>AI · Savvy</option>
        <option value="tycoon" ${pickedType === 'tycoon' ? 'selected' : ''}>AI · Tycoon</option>
        <option value="human" ${pickedType === 'human' ? 'selected' : ''}>Human</option>
      </select>
    `;
    dom.setupOpponents.appendChild(row);
  }
}

function setSetupMode(mode) {
  setupMode = mode === 'online' ? 'online' : 'local';
  dom.setupModeBtns.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.setmode === setupMode);
  });
  dom.setupLocalPane.classList.toggle('hidden', setupMode !== 'local');
  dom.setupOnlinePane.classList.toggle('hidden', setupMode !== 'online');
  dom.btnStartGame.classList.toggle('hidden', setupMode !== 'local');
  setOnlineError('');
  if (setupMode === 'online') {
    renderOnlineLobby();
  }
}

export function openMonopolySetup({ mandatory = false, onCancel = null, mode = 'local' } = {}) {
  setupMandatory = mandatory;
  onCancelMandatory = onCancel;
  dom.btnCancelSetup.textContent = mandatory ? 'Back to Hub' : 'Cancel';
  dom.aiCountBtns.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.aicount) === setupAiCount);
  });
  setSetupMode(onlineRoom ? 'online' : mode);
  renderYouPickers();
  renderSetupOpponentRows();
  dom.setupModal.classList.remove('hidden');
}

export function openMonopolyOnlineJoin(roomCode) {
  openMonopolySetup({ mode: 'online' });
  if (roomCode) {
    dom.joinCodeInput.value = String(roomCode).trim().toUpperCase().slice(0, 6);
  }
}

function closeSetupModal() {
  dom.setupModal.classList.add('hidden');
  if (setupMandatory && !hasActiveGame && typeof onCancelMandatory === 'function') {
    const cb = onCancelMandatory;
    onCancelMandatory = null;
    setupMandatory = false;
    cb();
  }
}

function startNewGameFromSetup() {
  if (onlineRoom) {
    leaveOnlineRoom({ silent: true });
  }
  const usedTokens = new Set([selectedYouToken]);
  const usedColors = new Set([selectedYouColor]);

  const youName = dom.setupYouName.value.trim() || 'You';
  const players = [
    {
      name: youName,
      isAI: false,
      token: selectedYouToken,
      color: selectedYouColor,
    },
  ];

  const rows = [...dom.setupOpponents.querySelectorAll('.setup-player-row')];
  rows.forEach((row, idx) => {
    const name = row.querySelector('.setup-name').value.trim() || `AI ${idx + 1}`;
    const type = row.querySelector('.setup-type').value;
    let token = row.querySelector('.setup-token').value;
    if (usedTokens.has(token)) {
      const free = TOKEN_PRESETS.find((t) => !usedTokens.has(t.id));
      if (free) token = free.id;
    }
    usedTokens.add(token);

    let color = row.querySelector('.setup-color').value;
    if (usedColors.has(color)) {
      const freeColor = PLAYER_COLORS.find((c) => !usedColors.has(c.hex));
      if (freeColor) color = freeColor.hex;
    }
    usedColors.add(color);

    players.push({
      name,
      isAI: type !== 'human',
      aiLevel: type === 'human' ? 'savvy' : type,
      token,
      color,
    });
  });

  engine = new MonopolyEngine({
    players,
    rules: {
      auctionsEnabled: dom.ruleAuctions.checked,
      freeParkingJackpot: dom.ruleFreeParking.checked,
      doubleGo: dom.ruleDoubleGo.checked,
    },
  });

  hasActiveGame = true;
  setupMandatory = false;
  onCancelMandatory = null;
  portfolioOwnerId = null;
  collapsedGroups.clear();

  dom.setupModal.classList.add('hidden');
  dom.gameoverModal.classList.add('hidden');
  saveEngine();
  renderAll();
  scheduleAIIfNeeded();
  showToast('New Monopoly game started!');
}

function openTradeModal() {
  const actingPlayer = onlineRoom
    ? engine.getPlayer(onlineRoom.mySeatId)
    : engine.currentPlayer;
  if (!actingPlayer || actingPlayer.isAI || actingPlayer.bankrupt) return;
  const partners = engine.getActivePlayers().filter((p) => p.id !== actingPlayer.id);
  if (partners.length === 0) {
    showToast('No trade partners available.');
    return;
  }

  dom.tradePartner.innerHTML = partners
    .map((p) => `<option value="${p.id}">${p.tokenIcon} ${p.name} ($${p.cash})</option>`)
    .join('');

  dom.tradeFromLabel.textContent = `${actingPlayer.tokenIcon} ${actingPlayer.name} Offers`;
  dom.tradeGiveCash.value = '0';
  dom.tradeGetCash.value = '0';
  dom.tradeGiveJail.checked = false;
  dom.tradeGetJail.checked = false;
  dom.tradeGiveJail.disabled = actingPlayer.jailFreeCards.length === 0;
  dom.tradeFeedback.classList.add('hidden');

  populateTradeLists();
  dom.tradeModal.classList.remove('hidden');
}

function populateTradeLists() {
  const actingPlayer = onlineRoom
    ? engine.getPlayer(onlineRoom.mySeatId)
    : engine.currentPlayer;
  const partner = engine.getPlayer(dom.tradePartner.value);
  if (!actingPlayer || !partner) return;

  dom.tradeToLabel.textContent = `${partner.tokenIcon} ${partner.name} Gives`;
  dom.tradeGetJail.disabled = partner.jailFreeCards.length === 0;

  const renderProps = (playerId, container, cls) => {
    const props = engine.getPlayerProperties(playerId).filter((t) => {
      return !(t.group && BUILDABLE_GROUPS.includes(t.group) && engine.groupHasHouses(t.group));
    });
    if (props.length === 0) {
      container.innerHTML = `<span class="modal-subtitle">No tradable properties</span>`;
      return;
    }
    container.innerHTML = props
      .map(
        (t) => `
      <label class="trade-prop-item">
        <input type="checkbox" class="${cls}" value="${t.id}" />
        <span class="mp-prop-dot" style="background:${t.colorHex || '#888'}"></span>
        <span>${t.shortName} ($${t.price})</span>
      </label>`
      )
      .join('');
  };

  renderProps(actingPlayer.id, dom.tradeGiveProps, 'trade-give-prop');
  renderProps(partner.id, dom.tradeGetProps, 'trade-get-prop');
}

function renderIncomingTradeModal() {
  const offer = onlineRoom?.pendingTrade || pendingLocalTrade;
  if (!offer) {
    dom.incomingTradeModal.classList.add('hidden');
    return;
  }
  if (onlineRoom && offer.toId !== onlineRoom.mySeatId) {
    dom.incomingTradeModal.classList.add('hidden');
    return;
  }

  const from = engine.getPlayer(offer.fromId);
  const to = engine.getPlayer(offer.toId);
  if (!from || !to) {
    dom.incomingTradeModal.classList.add('hidden');
    return;
  }

  dom.incTradeTitle.textContent = `${from.tokenIcon} ${from.name} → ${to.tokenIcon} ${to.name}`;

  const formatSide = (cash, tileIds, jailCards) => {
    const items = [];
    if (cash > 0) items.push(`<li><strong>$${cash}</strong> Cash</li>`);
    for (const tid of tileIds || []) {
      const tile = engine.getTile(tid);
      if (tile) items.push(`<li>${tile.name} ($${tile.price})</li>`);
    }
    if (jailCards > 0) items.push(`<li>🔑 Get Out of Jail Free Card</li>`);
    return items.length ? `<ul class="inc-trade-list">${items.join('')}</ul>` : `<span class="modal-subtitle">Nothing</span>`;
  };

  dom.incTradeSummary.innerHTML = `
    <div class="inc-trade-box">
      <strong>${from.tokenIcon} ${from.name} Offers:</strong>
      ${formatSide(offer.giveCash, offer.giveTiles, offer.giveJailCards)}
    </div>
    <div class="inc-trade-box">
      <strong>${to.tokenIcon} ${to.name} Gives:</strong>
      ${formatSide(offer.receiveCash, offer.receiveTiles, offer.receiveJailCards)}
    </div>
  `;
  dom.incomingTradeModal.classList.remove('hidden');
}

async function respondIncomingTrade(accept) {
  if (onlineRoom?.pendingTrade) {
    try {
      const res = await monoMpCall({
        action: 'respond_trade',
        code: onlineRoom.code,
        accept,
      });
      if (!res.ok) {
        showToast(res.error || 'Trade response failed.');
      } else {
        await applyOnlineSnapshot(res.room);
      }
    } catch (err) {
      showToast(err.message || 'Network error.');
    }
    return;
  }

  if (pendingLocalTrade) {
    const offer = pendingLocalTrade;
    pendingLocalTrade = null;
    dom.incomingTradeModal.classList.add('hidden');
    if (accept) {
      const exec = engine.executeTrade(offer);
      if (exec.ok) {
        audio.playCash();
        afterStateChange();
        showToast('Trade accepted!');
      } else {
        showToast(exec.error);
      }
    } else {
      showToast('Trade declined.');
    }
  }
}

async function submitTradeOffer() {
  const actingPlayer = onlineRoom
    ? engine.getPlayer(onlineRoom.mySeatId)
    : engine.currentPlayer;
  const partner = engine.getPlayer(dom.tradePartner.value);
  if (!actingPlayer || !partner) return;

  const offer = {
    fromId: actingPlayer.id,
    toId: partner.id,
    giveCash: Number(dom.tradeGiveCash.value) || 0,
    receiveCash: Number(dom.tradeGetCash.value) || 0,
    giveTiles: [...dom.tradeGiveProps.querySelectorAll('.trade-give-prop:checked')].map((i) => Number(i.value)),
    receiveTiles: [...dom.tradeGetProps.querySelectorAll('.trade-get-prop:checked')].map((i) => Number(i.value)),
    giveJailCards: dom.tradeGiveJail.checked ? 1 : 0,
    receiveJailCards: dom.tradeGetJail.checked ? 1 : 0,
  };

  const check = engine.validateTrade(offer);
  if (!check.ok) {
    dom.tradeFeedback.textContent = check.error;
    dom.tradeFeedback.classList.remove('hidden');
    return;
  }

  if (onlineRoom) {
    try {
      const res = await monoMpCall({
        action: 'propose_trade',
        code: onlineRoom.code,
        offer,
      });
      if (!res.ok) {
        dom.tradeFeedback.textContent = res.error || 'Trade declined.';
        dom.tradeFeedback.classList.remove('hidden');
        return;
      }
      dom.tradeModal.classList.add('hidden');
      await applyOnlineSnapshot(res.room);
      showToast(res.aiAccepted ? `Trade completed with ${partner.name}!` : `Trade offer sent to ${partner.name}!`);
    } catch (err) {
      dom.tradeFeedback.textContent = err.message || 'Network error.';
      dom.tradeFeedback.classList.remove('hidden');
    }
    return;
  }

  if (partner.isAI) {
    const decision = evaluateTradeOffer(engine, offer);
    if (!decision.accept) {
      dom.tradeFeedback.textContent = `Declined: ${decision.reason}`;
      dom.tradeFeedback.classList.remove('hidden');
      return;
    }
    const exec = engine.executeTrade(offer);
    if (exec.ok) {
      audio.playCash();
      dom.tradeModal.classList.add('hidden');
      afterStateChange();
      showToast(`Trade completed with ${partner.name}!`);
    } else {
      dom.tradeFeedback.textContent = exec.error;
      dom.tradeFeedback.classList.remove('hidden');
    }
    return;
  }

  // Pass-and-Play Human-to-Human trade review
  pendingLocalTrade = offer;
  dom.tradeModal.classList.add('hidden');
  renderIncomingTradeModal();
}

// ==================== EVENT BINDING ====================

function bindEvents() {
  dom.speedControl.querySelectorAll('.speed-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      speedMultiplier = Number(btn.dataset.speed) || 1;
      dom.speedControl.querySelectorAll('.speed-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  dom.btnSound.addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    dom.soundIcon.textContent = audio.muted ? '🔇' : '🔊';
    showToast(audio.muted ? 'Monopoly sound muted' : 'Monopoly sound enabled');
  });

  dom.btnOnline.addEventListener('click', () => openMonopolySetup({ mode: 'online' }));
  dom.btnNewGame.addEventListener('click', () => openMonopolySetup({ mode: 'local' }));
  dom.btnGoNew.addEventListener('click', () => openMonopolySetup({ mode: 'local' }));
  dom.btnCloseSetup.addEventListener('click', closeSetupModal);
  dom.btnCancelSetup.addEventListener('click', closeSetupModal);
  dom.btnStartGame.addEventListener('click', startNewGameFromSetup);

  dom.setupModeBtns.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => setSetupMode(btn.dataset.setmode));
  });

  dom.setupYouName.addEventListener('change', syncLobbySeat);
  dom.btnCreateRoom.addEventListener('click', createOnlineRoom);
  dom.btnJoinRoom.addEventListener('click', () => joinOnlineRoom());
  dom.joinCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      joinOnlineRoom();
    }
  });
  dom.btnCopyInvite.addEventListener('click', async () => {
    if (!onlineRoom) return;
    const url = buildMonoInviteUrl(onlineRoom.code);
    try {
      await navigator.clipboard.writeText(url);
      showToast('Invite link copied!');
    } catch {
      showToast(`Share code: ${onlineRoom.code}`);
    }
  });
  dom.btnLeaveRoom.addEventListener('click', () => leaveOnlineRoom());
  dom.btnLobbyAddAi.addEventListener('click', addAiInLobby);
  dom.btnLobbyStart.addEventListener('click', startOnlineMatch);
  dom.chatForm.addEventListener('submit', sendOnlineChat);

  dom.btnAcceptTrade.addEventListener('click', () => respondIncomingTrade(true));
  dom.btnDeclineTrade.addEventListener('click', () => respondIncomingTrade(false));

  dom.aiCountBtns.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      setupAiCount = Number(btn.dataset.aicount) || 2;
      dom.aiCountBtns.querySelectorAll('.seg-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      renderSetupOpponentRows();
    });
  });

  dom.btnCloseDeed.addEventListener('click', () => dom.deedModal.classList.add('hidden'));
  dom.btnGoInspect.addEventListener('click', () => dom.gameoverModal.classList.add('hidden'));

  dom.btnTrade.addEventListener('click', openTradeModal);
  dom.btnOpenTrade.addEventListener('click', openTradeModal);
  dom.btnCloseTrade.addEventListener('click', () => dom.tradeModal.classList.add('hidden'));
  dom.btnCancelTrade.addEventListener('click', () => dom.tradeModal.classList.add('hidden'));
  dom.tradePartner.addEventListener('change', populateTradeLists);
  dom.btnSubmitTrade.addEventListener('click', submitTradeOffer);

  dom.btnRulesInfo.addEventListener('click', () => {
    const r = engine.rules;
    showToast(
      `Auctions: ${r.auctionsEnabled ? 'ON' : 'OFF'} · Free Parking Pot: ${
        r.freeParkingJackpot ? 'ON' : 'OFF'
      } · Double GO: ${r.doubleGo ? 'ON' : 'OFF'}`
    );
  });

  [dom.tabProps, dom.tabLog, dom.tabChat].forEach((tab) => {
    tab.addEventListener('click', () => {
      rightTab = tab.dataset.monotab;
      dom.tabProps.classList.toggle('active', rightTab === 'props');
      dom.tabLog.classList.toggle('active', rightTab === 'log');
      dom.tabChat.classList.toggle('active', rightTab === 'chat');
      dom.portfolioView.classList.toggle('hidden', rightTab !== 'props');
      dom.logView.classList.toggle('hidden', rightTab !== 'log');
      dom.chatView.classList.toggle('hidden', rightTab !== 'chat');
    });
  });

  [dom.deedModal, dom.tradeModal, dom.gameoverModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });
  dom.setupModal.addEventListener('click', (e) => {
    if (e.target === dom.setupModal) closeSetupModal();
  });

  window.addEventListener('keydown', (e) => {
    if (document.documentElement.dataset.activeGame !== 'monopoly') return;
    if (e.target.matches('input, textarea, select')) return;

    if (e.key === 'Escape') {
      if (!dom.setupModal.classList.contains('hidden')) closeSetupModal();
      dom.deedModal.classList.add('hidden');
      dom.tradeModal.classList.add('hidden');
      dom.gameoverModal.classList.add('hidden');
      return;
    }

    if ((e.key === ' ' || e.key.toLowerCase() === 'r') && engine.phase === PHASES.PRE_ROLL && canActForPlayer(engine.currentPlayer?.id)) {
      e.preventDefault();
      handleHumanRoll();
    } else if (e.key.toLowerCase() === 'e' && engine.phase === PHASES.POST_ROLL && canActForPlayer(engine.currentPlayer?.id)) {
      e.preventDefault();
      performGameAction('end_turn');
    } else if (e.key.toLowerCase() === 'm') {
      audio.setMuted(!audio.muted);
      dom.soundIcon.textContent = audio.muted ? '🔇' : '🔊';
    }
  });
}

// ==================== BOOTSTRAP ====================

buildBoardDom();
const saved = loadSavedEngine();
hasActiveGame = Boolean(saved);
engine = saved || new MonopolyEngine();
bindEvents();
renderAll();
