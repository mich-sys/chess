// Top-level Two-in-One Game Suite Router (Game Hub <-> Atelier Chess <-> Atelier Monopoly).
import {
  pauseMonopoly,
  resumeMonopoly,
  getMonopolySummary,
  openMonopolySetup,
  openMonopolyOnlineJoin,
  hasActiveMonopolyGame,
  hasSavedMonopolyGame,
} from './monopoly/ui.js';

const VALID_GAMES = new Set(['hub', 'chess', 'monopoly']);

const hubDom = {
  btnPlayChess: document.getElementById('btn-hub-play-chess'),
  btnChessOnline: document.getElementById('btn-hub-chess-online'),
  btnNewMonopoly: document.getElementById('btn-hub-new-monopoly'),
  btnMonopolyOnline: document.getElementById('btn-hub-monopoly-online'),
  btnPlayMonopoly: document.getElementById('btn-hub-play-monopoly'),
  chessStatus: document.getElementById('hub-chess-status'),
  monopolyStatus: document.getElementById('hub-monopoly-status'),
  chessSwitcher: document.getElementById('chess-game-switcher'),
  monoSwitcher: document.getElementById('mono-game-switcher'),
};

function updateHubBadges() {
  const hasMatch = hasActiveMonopolyGame() || hasSavedMonopolyGame();
  const summary = getMonopolySummary();
  if (hubDom.monopolyStatus) {
    if (summary) {
      hubDom.monopolyStatus.textContent = summary;
      hubDom.monopolyStatus.classList.add('has-save');
    } else {
      hubDom.monopolyStatus.textContent = 'New Table';
      hubDom.monopolyStatus.classList.remove('has-save');
    }
  }
  if (hubDom.btnNewMonopoly) {
    hubDom.btnNewMonopoly.classList.toggle('hidden', !hasMatch);
  }
  if (hubDom.btnPlayMonopoly) {
    hubDom.btnPlayMonopoly.textContent = hasMatch ? 'Resume Match →' : 'Play Monopoly →';
  }
}

export function switchActiveGame(target, { updateHash = true, forceSetup = false, setupMode = 'local', monoJoinCode = null } = {}) {
  const next = VALID_GAMES.has(target) ? target : 'hub';
  document.documentElement.dataset.activeGame = next;

  // Sync topbar switcher active tabs across both shells
  document.querySelectorAll('.suite-tab[data-target-game]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.targetGame === next);
  });

  if (next === 'monopoly') {
    resumeMonopoly();
    if (monoJoinCode) {
      openMonopolyOnlineJoin(monoJoinCode);
    } else if (forceSetup || !hasActiveMonopolyGame()) {
      openMonopolySetup({
        mandatory: !hasActiveMonopolyGame(),
        mode: setupMode,
        onCancel: () => switchActiveGame('hub'),
      });
    }
  } else {
    pauseMonopoly();
  }

  if (next === 'hub') {
    updateHubBadges();
  }

  if (updateHash && typeof window !== 'undefined') {
    const url = new URL(window.location.href);
    url.hash = next === 'hub' ? '' : `#${next}`;
    window.history.replaceState({}, '', url.toString());
  }
}

function resolveInitialGame() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('room')) return { game: 'chess', monoJoinCode: null };
  const monoRoom = params.get('monoRoom');
  if (monoRoom) return { game: 'monopoly', monoJoinCode: monoRoom };
  const qGame = params.get('game');
  if (VALID_GAMES.has(qGame)) return { game: qGame, monoJoinCode: null };
  const hashGame = window.location.hash.replace(/^#/, '');
  if (VALID_GAMES.has(hashGame)) return { game: hashGame, monoJoinCode: null };
  return { game: 'hub', monoJoinCode: null };
}

hubDom.btnPlayChess?.addEventListener('click', () => switchActiveGame('chess'));
hubDom.btnChessOnline?.addEventListener('click', () => {
  switchActiveGame('chess');
  document.querySelector('#mode-switcher .mode-tab[data-mode="multiplayer"]')?.click();
});
hubDom.btnNewMonopoly?.addEventListener('click', () => switchActiveGame('monopoly', { forceSetup: true, setupMode: 'local' }));
hubDom.btnMonopolyOnline?.addEventListener('click', () => switchActiveGame('monopoly', { forceSetup: true, setupMode: 'online' }));
hubDom.btnPlayMonopoly?.addEventListener('click', () => switchActiveGame('monopoly'));

document.querySelectorAll('.suite-tab[data-target-game]').forEach((btn) => {
  btn.addEventListener('click', () => {
    switchActiveGame(btn.dataset.targetGame);
  });
});

window.addEventListener('hashchange', () => {
  const h = window.location.hash.replace(/^#/, '');
  if (VALID_GAMES.has(h)) {
    switchActiveGame(h, { updateHash: false });
  } else if (!h) {
    switchActiveGame('hub', { updateHash: false });
  }
});

// Boot into resolved view
const initial = resolveInitialGame();
switchActiveGame(initial.game, { updateHash: false, monoJoinCode: initial.monoJoinCode });
