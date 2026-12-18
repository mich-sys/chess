// Main Application Controller for Atelier Chess
// Modes: Solo (vs 6 AI Levels + Chess960 + Teacher Coach), Multiplayer (Online Live + Local Pass & Play),
// Learn (14-Lesson Interactive Academy), and Puzzle Rush (3-Min Rush & Zen Survival).

import {
  EMPTY, QUEEN, ROOK, BISHOP, KNIGHT,
  WHITE, BLACK, START_FEN, FILES, RANKS, algebraicToSq,
} from './engine/constants.js';
import { ChessGame } from './engine/board.js';
import { generateChess960Fen } from './engine/chess960.js';
import { AI_LEVELS, getLevelById } from './ai/levels.js';
import { detectOpening } from './ai/openings.js';
import { ACADEMY_LESSONS } from './modes/academy.js';
import { findThreatenedPlayerPieces, classifyPlayerMove } from './modes/teacher.js';
import { PUZZLE_BANK } from './modes/puzzles.js';
import { callMpApi, escapeHtml, buildRoomInviteUrl } from './modes/multiplayerClient.js';
import { getPieceSvg, PIECE_NAMES } from './ui/pieces.js';
import { ChessAudio } from './ui/audio.js';
import { computeMatchAccuracy, renderEvalGraphSvg } from './ui/accuracy.js';
import {
  loadAppState,
  saveAppState,
  recordMatchOutcome,
  markLessonCompleted,
} from './ui/storage.js';

const appState = loadAppState();
const audio = new ChessAudio();
audio.setMuted(appState.muted);

// Top-Level Mode: 'play' | 'multiplayer' | 'learn' | 'puzzle'
let activeMode = 'play';

// Shared Chessboard State
const game = new ChessGame(START_FEN);
let humanColor = WHITE;
let currentLevel = getLevelById(appState.lastLevelId || 2);
let currentVariant = appState.lastVariant || 'standard';
let current960Id = null;
let boardFlipped = false;

// Solo Time Control State
let timeConfig = { enabled: false, baseMs: 0, incMs: 0, key: 'none' };
let whiteTimeMs = 0;
let blackTimeMs = 0;
let lastClockTick = 0;
let clockInterval = null;

// Solo Match & Analysis State
let matchOver = false;
let matchEndInfo = null;
let aiThinking = false;
let activeSearchId = 0;
let activeEvalId = 0;
let activeHintId = 0;
let evalByPly = [15];
let pendingCoachGradePly = -1;

// Multiplayer State ('online' | 'local')
let mpSubMode = 'online';
let mpLobbyVariant = 'standard';
let mpLobbyTimeKey = '300+0';
let onlineRoom = null;
let currentOnlineGameNum = 1;
let onlineWhiteMs = 0;
let onlineBlackMs = 0;
let onlineLastSyncPerf = 0;
let onlinePollTimer = null;
let onlineClockTimer = null;
let quickMatchTimer = null;
let seenReactionIds = new Set();
let lastRenderedChatSig = '';

// Local Pass-and-Play State
let localVariant = 'standard';
let localTimeKey = 'none';
let localTimeConfig = { enabled: false, baseMs: 0, incMs: 0, key: 'none' };
let localWhiteMs = 0;
let localBlackMs = 0;
let localClockTimer = null;
let localLastTick = 0;
let localMatchOver = false;
let localEndInfo = null;
let localAutoFlipTimer = null;

// Academy State ('learn' mode)
let lessonIndex = 0;
let lessonStepIndex = 0;
let showLessonGuide = true;
let lessonBusy = false;
let lessonTimers = [];

// Puzzle Rush State ('puzzle' mode)
let puzzleSubMode = 'rush';
let puzzleQueue = [];
let puzzleCursor = 0;
let currentPuzzle = null;
let puzzleSolIdx = 0;
let puzzleScore = 0;
let puzzleStrikes = 0;
let puzzleTrail = [];
let puzzleOver = false;
let puzzleBusy = false;
let puzzleHintSq = -1;
let puzzleTimeMs = 180000;
let puzzleTimer = null;
let puzzleLastTick = 0;

// Board Interaction State
let selectedSq = -1;
let legalMovesFromSelected = [];
let pendingPromotion = null;
let activeHint = null;
let userArrows = [];
let userRings = new Set();
let dragState = null;
let rightDragStartSq = -1;

// Modal Draft State
let draftLevelId = currentLevel.id;
let draftVariant = currentVariant;
let draftColorPref = appState.lastColorPref || 'white';
let draftTimeKey = appState.lastTimeControl || 'none';

const dom = {
  modeSwitcher: document.getElementById('mode-switcher'),
  leftPlay: document.getElementById('left-play'),
  leftMultiplayer: document.getElementById('left-multiplayer'),
  leftLearn: document.getElementById('left-learn'),
  leftPuzzle: document.getElementById('left-puzzle'),
  rightPlay: document.getElementById('right-play'),
  rightMultiplayer: document.getElementById('right-multiplayer'),
  rightLearn: document.getElementById('right-learn'),
  rightPuzzle: document.getElementById('right-puzzle'),

  board: document.getElementById('board'),
  overlayShapes: document.getElementById('overlay-shapes'),
  promoPopover: document.getElementById('promo-popover'),
  reactionFloats: document.getElementById('reaction-floats'),
  dragGhost: document.getElementById('drag-ghost'),

  evalBar: document.getElementById('eval-bar'),
  evalFill: document.getElementById('eval-fill'),
  evalLabel: document.getElementById('eval-label'),

  oppCrest: document.getElementById('opp-crest'),
  oppName: document.getElementById('opp-name'),
  oppBadge: document.getElementById('opp-badge'),
  oppTier: document.getElementById('opp-tier'),
  oppDesc: document.getElementById('opp-desc'),
  telemetryDot: document.getElementById('telemetry-dot'),
  telemetryText: document.getElementById('telemetry-text'),

  levelLadder: document.getElementById('level-ladder'),
  careerSummary: document.getElementById('career-summary'),

  openingEco: document.getElementById('opening-eco'),
  openingName: document.getElementById('opening-name'),
  teacherFeedbackBox: document.getElementById('teacher-feedback-box'),
  tfBadge: document.getElementById('tf-badge'),
  tfComment: document.getElementById('tf-comment'),
  btnTfRetry: document.getElementById('btn-tf-retry'),

  hintBox: document.getElementById('hint-box'),
  hintMove: document.getElementById('hint-move'),
  hintReason: document.getElementById('hint-reason'),

  topAvatar: document.getElementById('top-avatar'),
  topName: document.getElementById('top-name'),
  topRating: document.getElementById('top-rating'),
  topCaptures: document.getElementById('top-captures'),
  topAdvantage: document.getElementById('top-advantage'),
  topClock: document.getElementById('top-clock'),

  bottomAvatar: document.getElementById('bottom-avatar'),
  bottomName: document.getElementById('bottom-name'),
  bottomRating: document.getElementById('bottom-rating'),
  bottomCaptures: document.getElementById('bottom-captures'),
  bottomAdvantage: document.getElementById('bottom-advantage'),
  bottomClock: document.getElementById('bottom-clock'),

  statusIndicator: document.getElementById('status-indicator'),
  statusText: document.getElementById('status-text'),
  historyNotice: document.getElementById('history-notice'),
  moveList: document.getElementById('move-list'),
  liveAccuracyPill: document.getElementById('live-accuracy-pill'),
  liveEvalGraph: document.getElementById('live-eval-graph'),

  btnToggleTeacher: document.getElementById('btn-toggle-teacher'),
  btnToggleEval: document.getElementById('btn-toggle-eval'),
  btnToggleSound: document.getElementById('btn-toggle-sound'),
  soundIcon: document.getElementById('sound-icon'),
  btnFenPgn: document.getElementById('btn-fen-pgn'),
  btnNewGame: document.getElementById('btn-new-game'),

  btnFirst: document.getElementById('btn-first'),
  btnPrev: document.getElementById('btn-prev'),
  btnNext: document.getElementById('btn-next'),
  btnLast: document.getElementById('btn-last'),
  btnJumpLatest: document.getElementById('btn-jump-latest'),

  btnHint: document.getElementById('btn-hint'),
  btnUndo: document.getElementById('btn-undo'),
  btnFlip: document.getElementById('btn-flip'),
  btnResign: document.getElementById('btn-resign'),
  resignLabel: document.getElementById('resign-label'),

  // Multiplayer DOM
  mpSubmodeSwitcher: document.getElementById('mp-submode-switcher'),
  mpOnlineLobby: document.getElementById('mp-online-lobby'),
  mpPlayerName: document.getElementById('mp-player-name'),
  mpLobbyVariant: document.getElementById('mp-lobby-variant'),
  mpLobbyTime: document.getElementById('mp-lobby-time'),
  btnMpQuickmatch: document.getElementById('btn-mp-quickmatch'),
  mpQueueStatus: document.getElementById('mp-queue-status'),
  mpQueueText: document.getElementById('mp-queue-text'),
  btnMpCancelQueue: document.getElementById('btn-mp-cancel-queue'),
  btnMpCreate: document.getElementById('btn-mp-create'),
  mpJoinCodeInput: document.getElementById('mp-join-code-input'),
  btnMpJoin: document.getElementById('btn-mp-join'),

  mpOnlineRoom: document.getElementById('mp-online-room'),
  mpRoomCodePill: document.getElementById('mp-room-code-pill'),
  mpRoleBadge: document.getElementById('mp-role-badge'),
  mpSpecBadge: document.getElementById('mp-spec-badge'),
  btnMpCopyLink: document.getElementById('btn-mp-copy-link'),
  btnMpLeave: document.getElementById('btn-mp-leave'),
  mpWaitingCard: document.getElementById('mp-waiting-card'),
  mpBigCode: document.getElementById('mp-big-code'),
  mpEmojiBar: document.getElementById('mp-emoji-bar'),
  mpChatFeed: document.getElementById('mp-chat-feed'),
  mpChatForm: document.getElementById('mp-chat-form'),
  mpChatInput: document.getElementById('mp-chat-input'),

  mpLocalPanel: document.getElementById('mp-local-panel'),
  localWhiteName: document.getElementById('local-white-name'),
  localBlackName: document.getElementById('local-black-name'),
  localVariantSelector: document.getElementById('local-variant-selector'),
  localTimeSelector: document.getElementById('local-time-selector'),
  localAutoflipCheckbox: document.getElementById('local-autoflip-checkbox'),
  btnLocalStart: document.getElementById('btn-local-start'),
  btnLocalSwap: document.getElementById('btn-local-swap'),

  mpStatusIndicator: document.getElementById('mp-status-indicator'),
  mpStatusText: document.getElementById('mp-status-text'),
  mpOfferBanner: document.getElementById('mp-offer-banner'),
  mpOfferText: document.getElementById('mp-offer-text'),
  mpOfferActions: document.getElementById('mp-offer-actions'),
  btnMpOfferAccept: document.getElementById('btn-mp-offer-accept'),
  btnMpOfferDecline: document.getElementById('btn-mp-offer-decline'),
  mpHistoryNotice: document.getElementById('mp-history-notice'),
  btnMpJumpLatest: document.getElementById('btn-mp-jump-latest'),
  mpMoveList: document.getElementById('mp-move-list'),
  btnMpFirst: document.getElementById('btn-mp-first'),
  btnMpPrev: document.getElementById('btn-mp-prev'),
  btnMpNext: document.getElementById('btn-mp-next'),
  btnMpLast: document.getElementById('btn-mp-last'),
  btnMpDraw: document.getElementById('btn-mp-draw'),
  mpDrawLabel: document.getElementById('mp-draw-label'),
  btnMpSecondary: document.getElementById('btn-mp-secondary'),
  mpSecIcon: document.getElementById('mp-sec-icon'),
  mpSecLabel: document.getElementById('mp-sec-label'),
  btnMpFlip: document.getElementById('btn-mp-flip'),
  btnMpResign: document.getElementById('btn-mp-resign'),
  mpResignIcon: document.getElementById('mp-resign-icon'),
  mpResignLabel: document.getElementById('mp-resign-label'),

  // Academy DOM
  academyProgressLabel: document.getElementById('academy-progress-label'),
  academyProgressFill: document.getElementById('academy-progress-fill'),
  academyLessonList: document.getElementById('academy-lesson-list'),
  btnPracticeWithTeacher: document.getElementById('btn-practice-with-teacher'),
  lessonChapterPill: document.getElementById('lesson-chapter-pill'),
  lessonStepPill: document.getElementById('lesson-step-pill'),
  lessonIcon: document.getElementById('lesson-icon'),
  lessonTitle: document.getElementById('lesson-title'),
  lessonInstruction: document.getElementById('lesson-instruction'),
  lessonGoal: document.getElementById('lesson-goal'),
  lessonFeedback: document.getElementById('lesson-feedback'),
  btnLessonShow: document.getElementById('btn-lesson-show'),
  btnLessonReset: document.getElementById('btn-lesson-reset'),
  btnLessonPrev: document.getElementById('btn-lesson-prev'),
  btnLessonNext: document.getElementById('btn-lesson-next'),

  // Puzzle Rush DOM
  puzzleModeSelector: document.getElementById('puzzle-mode-selector'),
  puzzleBestBadge: document.getElementById('puzzle-best-badge'),
  puzzleScoreEl: document.getElementById('puzzle-score'),
  puzzleStrikesEl: document.getElementById('puzzle-strikes'),
  puzzleTrailEl: document.getElementById('puzzle-trail'),
  puzzleIndicator: document.getElementById('puzzle-indicator'),
  puzzleStatusText: document.getElementById('puzzle-status-text'),
  puzzleRating: document.getElementById('puzzle-rating'),
  puzzleTheme: document.getElementById('puzzle-theme'),
  puzzlePrompt: document.getElementById('puzzle-prompt'),
  puzzleFeedback: document.getElementById('puzzle-feedback'),
  btnPuzzleHint: document.getElementById('btn-puzzle-hint'),
  btnPuzzleRestart: document.getElementById('btn-puzzle-restart'),

  // Modals
  newGameModal: document.getElementById('new-game-modal'),
  modalLevelGrid: document.getElementById('modal-level-grid'),
  variantSelector: document.getElementById('variant-selector'),
  colorSelector: document.getElementById('color-selector'),
  timeSelector: document.getElementById('time-selector'),
  modalTeacherCheckbox: document.getElementById('modal-teacher-checkbox'),
  customFenInput: document.getElementById('custom-fen-input'),
  customFenError: document.getElementById('custom-fen-error'),
  btnCloseNewGame: document.getElementById('btn-close-new-game'),
  btnCancelNewGame: document.getElementById('btn-cancel-new-game'),
  btnStartMatch: document.getElementById('btn-start-match'),

  gameoverModal: document.getElementById('gameover-modal'),
  gameoverIcon: document.getElementById('gameover-icon'),
  gameoverTitle: document.getElementById('gameover-title'),
  gameoverSubtitle: document.getElementById('gameover-subtitle'),
  goMoves: document.getElementById('go-moves'),
  goAccuracy: document.getElementById('go-accuracy'),
  goOpponent: document.getElementById('go-opponent'),
  goRecord: document.getElementById('go-record'),
  goBreakdown: document.getElementById('go-breakdown'),
  gameoverEvalGraph: document.getElementById('gameover-eval-graph'),
  btnGoInspect: document.getElementById('btn-go-inspect'),
  btnGoCopyPgn: document.getElementById('btn-go-copy-pgn'),
  btnGoRematch: document.getElementById('btn-go-rematch'),
  btnGoNextLevel: document.getElementById('btn-go-next-level'),

  fenPgnModal: document.getElementById('fen-pgn-modal'),
  exportFenInput: document.getElementById('export-fen-input'),
  importFenInput: document.getElementById('import-fen-input'),
  importFenError: document.getElementById('import-fen-error'),
  exportPgnTextarea: document.getElementById('export-pgn-textarea'),
  btnCloseFenPgn: document.getElementById('btn-close-fen-pgn'),
  btnCopyFen: document.getElementById('btn-copy-fen'),
  btnLoadFen: document.getElementById('btn-load-fen'),
  btnCopyPgn: document.getElementById('btn-copy-pgn'),
  btnDownloadPgn: document.getElementById('btn-download-pgn'),

  toast: document.getElementById('toast'),
};

const squareEls = new Array(64);
function initBoardGrid() {
  dom.board.innerHTML = '';
  for (let visIdx = 0; visIdx < 64; visIdx++) {
    const sqEl = document.createElement('div');
    sqEl.className = 'square';
    sqEl.dataset.visIdx = String(visIdx);
    sqEl.setAttribute('role', 'gridcell');
    dom.board.appendChild(sqEl);
    squareEls[visIdx] = sqEl;
  }
}

function visToSq(visIdx) {
  return boardFlipped ? 63 - visIdx : visIdx;
}

function sqToVis(sq) {
  return boardFlipped ? 63 - sq : sq;
}

function clientPointToSq(clientX, clientY) {
  const rect = dom.board.getBoundingClientRect();
  if (
    clientX < rect.left ||
    clientX >= rect.right ||
    clientY < rect.top ||
    clientY >= rect.bottom
  ) {
    return -1;
  }
  const col = Math.min(7, Math.max(0, Math.floor(((clientX - rect.left) / rect.width) * 8)));
  const row = Math.min(7, Math.max(0, Math.floor(((clientY - rect.top) / rect.height) * 8)));
  return visToSq((row << 3) | col);
}

// ==================== BACKGROUND AI WORKER ====================
const aiWorker = new Worker(new URL('./ai/worker.js', import.meta.url), { type: 'module' });
const evalRequestPlyMap = new Map();

aiWorker.onmessage = (event) => {
  const msg = event.data;
  if (!msg || activeMode !== 'play') return;

  if (msg.type === 'evalResult') {
    msg.plyIndex = evalRequestPlyMap.get(msg.id);
    evalRequestPlyMap.delete(msg.id);
  }

  if (msg.type === 'progress' && msg.id === activeSearchId) {
    setTelemetry(true, `Thinking d=${msg.depth} · ${formatNodes(msg.nodes)} nodes`);
    updateEvalDisplay(msg.whiteScoreCp, msg.mateIn != null ? (game.turn === WHITE ? msg.mateIn : -msg.mateIn) : null);
    return;
  }

  if (msg.type === 'searchResult' && msg.id === activeSearchId) {
    handleAiSearchResult(msg);
    return;
  }

  if (msg.type === 'hintResult' && msg.id === activeHintId) {
    setTelemetry(false, 'Hint ready');
    if (msg.hint) {
      activeHint = msg.hint;
      dom.hintMove.textContent = msg.hint.san;
      dom.hintReason.textContent = msg.hint.reason;
      dom.hintBox.classList.remove('hidden');
      audio.playHint();
      renderOverlay();
    }
    return;
  }

  if (msg.type === 'evalResult' && msg.id === activeEvalId) {
    updateEvalDisplay(msg.whiteScoreCp, msg.mateIn);
    if (msg.plyIndex !== undefined) {
      evalByPly[msg.plyIndex] = msg.whiteScoreCp;
      if (pendingCoachGradePly === msg.plyIndex && appState.teacherCoachEnabled) {
        pendingCoachGradePly = -1;
        emitLiveTeacherFeedback(msg.plyIndex);
      }
      renderEvalGraphAndAccuracy();
    }
  }
};

function postEvalRequestForPly(plyIdx) {
  const reqId = ++activeEvalId;
  const uciMoves = game.history.slice(0, plyIdx).map((m) => m.uci);
  evalRequestPlyMap.set(reqId, plyIdx);
  aiWorker.postMessage({
    type: 'evaluate',
    id: reqId,
    initialFen: game.initialFen,
    uciMoves,
  });
}

function formatNodes(n) {
  if (n >= 1000000) return `${(n / 1000000).toFixed(2)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function setTelemetry(thinking, text) {
  dom.telemetryDot.classList.toggle('thinking', Boolean(thinking));
  dom.telemetryText.textContent = text;
}

let toastTimer = null;
function showToast(message) {
  dom.toast.textContent = message;
  dom.toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    dom.toast.classList.add('hidden');
  }, 2400);
}

function applyPreferences() {
  document.documentElement.setAttribute('data-board-theme', appState.theme);
  document.querySelectorAll('.theme-swatch').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.theme === appState.theme);
  });

  const showEval = activeMode === 'play' && appState.evalEnabled;
  dom.evalBar.classList.toggle('hidden', !showEval);
  dom.btnToggleEval.classList.toggle('active', appState.evalEnabled);
  dom.btnToggleEval.classList.toggle('hidden', activeMode !== 'play');

  dom.btnToggleTeacher.classList.toggle('active', Boolean(appState.teacherCoachEnabled));
  dom.btnToggleTeacher.classList.toggle('hidden', activeMode !== 'play');
  dom.btnNewGame.classList.toggle('hidden', activeMode !== 'play');

  dom.soundIcon.textContent = appState.muted ? '🔇' : '🔊';
  audio.setMuted(appState.muted);
}

// ==================== TOP-LEVEL MODE SWITCHING ====================
function switchMode(nextMode, options = {}) {
  if (!['play', 'multiplayer', 'learn', 'puzzle'].includes(nextMode)) return;

  activeSearchId++;
  activeEvalId++;
  activeHintId++;
  aiThinking = false;
  stopClockLoop();
  stopPuzzleTimer();
  clearLessonTimers();
  stopLocalMpTimers();
  if (nextMode !== 'multiplayer') {
    stopOnlineRoomTimers(true);
    clearRoomQueryParam();
  }
  closePromotionPicker();
  selectedSq = -1;
  legalMovesFromSelected = [];
  userArrows = [];
  userRings.clear();
  activeHint = null;
  dom.gameoverModal.classList.add('hidden');

  activeMode = nextMode;
  document.documentElement.setAttribute('data-app-mode', activeMode);

  dom.modeSwitcher.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.classList.toggle('active', tab.dataset.mode === activeMode);
  });

  dom.leftPlay.classList.toggle('hidden', activeMode !== 'play');
  dom.rightPlay.classList.toggle('hidden', activeMode !== 'play');

  dom.leftMultiplayer.classList.toggle('hidden', activeMode !== 'multiplayer');
  dom.rightMultiplayer.classList.toggle('hidden', activeMode !== 'multiplayer');

  dom.leftLearn.classList.toggle('hidden', activeMode !== 'learn');
  dom.rightLearn.classList.toggle('hidden', activeMode !== 'learn');

  dom.leftPuzzle.classList.toggle('hidden', activeMode !== 'puzzle');
  dom.rightPuzzle.classList.toggle('hidden', activeMode !== 'puzzle');

  applyPreferences();

  if (activeMode === 'play') {
    startNewMatch({
      levelId: currentLevel.id,
      variant: currentVariant,
      colorPref: appState.lastColorPref,
      timeKey: appState.lastTimeControl,
    });
  } else if (activeMode === 'multiplayer') {
    initMultiplayerMode(options.joinRoomCode || null);
  } else if (activeMode === 'learn') {
    startAcademyLesson(lessonIndex, 0);
  } else if (activeMode === 'puzzle') {
    startPuzzleRush(puzzleSubMode);
  }
}

// ==================== 1. SOLO PLAY MODE ====================
function parseTimeControl(key) {
  if (!key || key === 'none') {
    return { enabled: false, baseMs: 0, incMs: 0, key: 'none' };
  }
  const [secStr, incStr = '0'] = key.split('+');
  const baseMs = (parseInt(secStr, 10) || 300) * 1000;
  const incMs = (parseInt(incStr, 10) || 0) * 1000;
  return { enabled: true, baseMs, incMs, key };
}

function formatClockMs(ms) {
  const clamped = Math.max(0, ms);
  if (clamped < 10000) {
    const secs = Math.floor(clamped / 1000);
    const tenths = Math.floor((clamped % 1000) / 100);
    return `${secs}.${tenths}`;
  }
  const totalSecs = Math.ceil(clamped / 1000);
  const mins = Math.floor(totalSecs / 60);
  const secs = totalSecs % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function startClockLoop() {
  stopClockLoop();
  if (!timeConfig.enabled || activeMode !== 'play') return;
  lastClockTick = performance.now();
  clockInterval = setInterval(() => {
    if (matchOver || game.history.length === 0) {
      lastClockTick = performance.now();
      return;
    }
    const now = performance.now();
    const delta = now - lastClockTick;
    lastClockTick = now;

    const latestTurn = getLatestTurn();
    if (latestTurn === WHITE) {
      whiteTimeMs -= delta;
      if (whiteTimeMs <= 0) {
        whiteTimeMs = 0;
        renderPlayerBars();
        handleFlagTimeout(WHITE);
        return;
      }
    } else {
      blackTimeMs -= delta;
      if (blackTimeMs <= 0) {
        blackTimeMs = 0;
        renderPlayerBars();
        handleFlagTimeout(BLACK);
        return;
      }
    }
    renderClocksOnly();
  }, 100);
}

function stopClockLoop() {
  if (clockInterval) {
    clearInterval(clockInterval);
    clockInterval = null;
  }
}

function getLatestTurn() {
  if (game.isViewingLatest()) return game.turn;
  const lastMove = game.history[game.history.length - 1];
  return -lastMove.color;
}

function handleFlagTimeout(flaggedSide) {
  if (!game.isViewingLatest()) {
    game.goToMove(game.history.length);
  }
  activeSearchId++;
  aiThinking = false;

  const opponentColor = -flaggedSide;
  const hasMatingMaterial = sideHasMatingMaterial(opponentColor);
  if (!hasMatingMaterial) {
    concludeMatch({
      outcome: 'draw',
      reason: 'timeout-insufficient-material',
      winnerColor: 0,
      resultPgn: '1/2-1/2',
    });
  } else {
    concludeMatch({
      outcome: opponentColor === WHITE ? 'white' : 'black',
      reason: 'timeout',
      winnerColor: opponentColor,
      resultPgn: opponentColor === WHITE ? '1-0' : '0-1',
    });
  }
}

function sideHasMatingMaterial(color) {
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

export function startNewMatch({
  levelId = currentLevel.id,
  variant = 'standard',
  colorPref = 'white',
  timeKey = 'none',
  customFen = '',
} = {}) {
  activeSearchId++;
  activeEvalId++;
  activeHintId++;
  aiThinking = false;
  pendingPromotion = null;
  selectedSq = -1;
  legalMovesFromSelected = [];
  activeHint = null;
  pendingCoachGradePly = -1;
  userArrows = [];
  userRings.clear();
  dom.promoPopover.classList.add('hidden');
  dom.hintBox.classList.add('hidden');
  dom.teacherFeedbackBox.classList.add('hidden');
  dom.gameoverModal.classList.add('hidden');

  currentVariant = variant || 'standard';
  let fenToLoad = (customFen || '').trim();
  if (!fenToLoad) {
    if (currentVariant === 'chess960') {
      let generated = generateChess960Fen();
      if (generated.id === 518) generated = generateChess960Fen(421);
      current960Id = generated.id;
      fenToLoad = generated.fen;
    } else {
      current960Id = null;
      fenToLoad = START_FEN;
    }
  } else {
    current960Id = null;
  }

  game.loadFen(fenToLoad);
  evalByPly = [15];

  currentLevel = getLevelById(levelId);
  if (colorPref === 'random') {
    humanColor = Math.random() < 0.5 ? WHITE : BLACK;
  } else {
    humanColor = colorPref === 'black' ? BLACK : WHITE;
  }
  boardFlipped = humanColor === BLACK;

  appState.lastLevelId = currentLevel.id;
  appState.lastVariant = currentVariant;
  appState.lastColorPref = colorPref;
  appState.lastTimeControl = timeKey;
  saveAppState(appState);

  timeConfig = parseTimeControl(timeKey);
  whiteTimeMs = timeConfig.baseMs;
  blackTimeMs = timeConfig.baseMs;

  matchOver = false;
  matchEndInfo = null;

  aiWorker.postMessage({ type: 'clear', id: activeSearchId });
  setTelemetry(false, `${currentLevel.name} ready · max d=${currentLevel.maxDepth}`);
  updateEvalDisplay(0, null);

  startClockLoop();
  renderAll();
  audio.playStart();

  const initialStatus = game.getGameStatus();
  if (initialStatus.over) {
    concludeMatch({
      outcome: initialStatus.outcome,
      reason: initialStatus.reason,
      winnerColor: initialStatus.outcome === 'white' ? WHITE : initialStatus.outcome === 'black' ? BLACK : 0,
      resultPgn: initialStatus.resultPgn,
    });
    return;
  }

  if (game.turn !== humanColor) {
    triggerAiMove();
  } else {
    postEvalRequestForPly(0);
  }
}

function triggerAiMove() {
  if (activeMode !== 'play' || matchOver || !game.isViewingLatest() || game.turn === humanColor) return;

  aiThinking = true;
  const reqId = ++activeSearchId;
  const searchStartedAt = performance.now();
  const uciMoves = game.history.map((m) => m.uci);

  setTelemetry(true, `${currentLevel.name} calculating...`);
  renderStatusAndControls();

  aiWorker.postMessage({
    type: 'search',
    id: reqId,
    initialFen: game.initialFen,
    uciMoves,
    level: currentLevel.id,
  });

  aiWorker._lastSearchStartedAt = searchStartedAt;
}

function handleAiSearchResult(msg) {
  if (activeMode !== 'play' || matchOver || msg.id !== activeSearchId) return;

  const elapsed = performance.now() - (aiWorker._lastSearchStartedAt || 0);
  const remainingVisualDelay = Math.max(0, currentLevel.minThinkDelayMs - elapsed);

  setTimeout(() => {
    if (activeMode !== 'play' || matchOver || msg.id !== activeSearchId) return;
    aiThinking = false;

    if (!game.isViewingLatest()) {
      game.goToMove(game.history.length);
    }

    if (!msg.bestMoveUci) {
      checkAndHandleGameStatus();
      return;
    }

    const played = game.playMove(msg.bestMoveUci);
    if (!played) {
      setTelemetry(false, 'Engine idle');
      return;
    }

    if (timeConfig.enabled) {
      if (played.color === WHITE) whiteTimeMs += timeConfig.incMs;
      else blackTimeMs += timeConfig.incMs;
      lastClockTick = performance.now();
    }

    evalByPly[game.history.length] = msg.whiteScoreCp;

    if (msg.bookMove) {
      setTelemetry(false, `Book move (${played.san})`);
    } else {
      setTelemetry(
        false,
        `Played ${played.san} · d=${msg.depth} · ${formatNodes(msg.nodes)}n · ${msg.elapsedMs}ms`
      );
    }

    const whiteMate = msg.mateIn != null
      ? (played.color === WHITE ? msg.mateIn : -msg.mateIn)
      : null;
    updateEvalDisplay(msg.whiteScoreCp, whiteMate);

    playSoundForMove(played);
    renderAll(played);
    checkAndHandleGameStatus();
  }, remainingVisualDelay);
}

function emitLiveTeacherFeedback(plyAfterHumanMove) {
  if (!appState.teacherCoachEnabled || plyAfterHumanMove < 1) return;
  const moveVerbose = game.history[plyAfterHumanMove - 1];
  if (!moveVerbose || moveVerbose.color !== humanColor) return;

  const prevWhiteCp = evalByPly[plyAfterHumanMove - 1] ?? 0;
  const nextWhiteCp = evalByPly[plyAfterHumanMove] ?? prevWhiteCp;

  const snap = new ChessGame(moveVerbose.fenAfter);
  const feedback = classifyPlayerMove({
    prevWhiteCp,
    nextWhiteCp,
    humanColor,
    moveVerbose,
    plyCount: plyAfterHumanMove,
    gameAfter: snap,
  });

  dom.tfBadge.textContent = `${feedback.badge} (${moveVerbose.san})`;
  dom.tfBadge.style.color = feedback.color;
  dom.tfComment.textContent = feedback.comment;
  dom.teacherFeedbackBox.style.borderColor = `${feedback.color}66`;
  dom.teacherFeedbackBox.style.background = `${feedback.color}16`;
  dom.btnTfRetry.classList.toggle('hidden', !feedback.allowRetry);
  dom.teacherFeedbackBox.classList.remove('hidden');
}

function executePlayModeMove(moveInput, skipSlideForMover = false) {
  if (matchOver || aiThinking || game.turn !== humanColor) return false;
  if (!game.isViewingLatest()) {
    game.goToMove(game.history.length);
  }

  const played = game.playMove(moveInput);
  if (!played) return false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  pendingPromotion = null;
  activeHint = null;
  userArrows = [];
  userRings.clear();
  dom.promoPopover.classList.add('hidden');
  dom.hintBox.classList.add('hidden');

  if (timeConfig.enabled) {
    if (played.color === WHITE) whiteTimeMs += timeConfig.incMs;
    else blackTimeMs += timeConfig.incMs;
    lastClockTick = performance.now();
  }

  const humanPlyIndex = game.history.length;
  evalByPly[humanPlyIndex] = evalByPly[humanPlyIndex - 1] ?? 0;

  playSoundForMove(played);
  renderAll(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);

  if (!checkAndHandleGameStatus()) {
    pendingCoachGradePly = humanPlyIndex;
    postEvalRequestForPly(humanPlyIndex);
    triggerAiMove();
  } else if (appState.teacherCoachEnabled) {
    evalByPly[humanPlyIndex] = humanColor === WHITE ? 29000 : -29000;
    emitLiveTeacherFeedback(humanPlyIndex);
  }
  return true;
}

function checkAndHandleGameStatus() {
  const status = game.getGameStatus();
  if (!status.over) return false;

  const winnerColor = status.outcome === 'white' ? WHITE : status.outcome === 'black' ? BLACK : 0;
  concludeMatch({
    outcome: status.outcome,
    reason: status.reason,
    winnerColor,
    resultPgn: status.resultPgn,
  });
  return true;
}

function concludeMatch({ outcome, reason, winnerColor, resultPgn }) {
  matchOver = true;
  aiThinking = false;
  activeSearchId++;
  stopClockLoop();

  let resultForHuman = 'draw';
  if (winnerColor !== 0) {
    resultForHuman = winnerColor === humanColor ? 'win' : 'loss';
  }

  if (game.initialFen === START_FEN || currentVariant === 'chess960') {
    recordMatchOutcome(appState, currentLevel.id, resultForHuman);
  }

  if (reason === 'checkmate') {
    evalByPly[game.history.length] = winnerColor === WHITE ? 29000 : -29000;
    updateEvalDisplay(winnerColor === WHITE ? 29000 : -29000, 0);
  } else if (outcome === 'draw') {
    evalByPly[game.history.length] = 0;
    updateEvalDisplay(0, null);
  }

  matchEndInfo = { outcome, reason, winnerColor, resultPgn, resultForHuman };
  renderAll();
  showGameOverModal();
}

function showGameOverModal() {
  if (!matchEndInfo) return;
  const { reason, resultForHuman } = matchEndInfo;

  const reasonTextMap = {
    checkmate: 'by Checkmate',
    stalemate: 'by Stalemate',
    'threefold-repetition': 'by Threefold Repetition',
    'fifty-move-rule': 'by 50-Move Rule',
    'insufficient-material': 'by Insufficient Material',
    timeout: 'on Time',
    'timeout-insufficient-material': 'by Timeout vs Insufficient Material',
    resignation: 'by Resignation',
  };
  const reasonLabel = reasonTextMap[reason] || '';

  if (resultForHuman === 'win') {
    dom.gameoverIcon.textContent = '♔';
    dom.gameoverTitle.textContent = `Victory ${reasonLabel}!`;
    dom.gameoverSubtitle.textContent = `You defeated ${currentLevel.name} (${currentLevel.tier} · ${currentLevel.elo} Elo)`;
  } else if (resultForHuman === 'loss') {
    dom.gameoverIcon.textContent = '♚';
    dom.gameoverTitle.textContent = `Defeat ${reasonLabel}`;
    dom.gameoverSubtitle.textContent = `${currentLevel.name} (${currentLevel.tier} · ${currentLevel.elo} Elo) prevailed`;
  } else {
    dom.gameoverIcon.textContent = '½';
    dom.gameoverTitle.textContent = `Draw ${reasonLabel}`;
    dom.gameoverSubtitle.textContent = `Balanced battle against ${currentLevel.name} (${currentLevel.elo} Elo)`;
  }

  const fullMoves = Math.ceil(game.history.length / 2);
  const lvlStats = appState.stats[currentLevel.id] || { w: 0, d: 0, l: 0 };
  const accSummary = computeMatchAccuracy(evalByPly, game.history, humanColor);

  dom.goMoves.textContent = String(fullMoves);
  dom.goAccuracy.textContent = accSummary.humanAccuracy !== null ? `${accSummary.humanAccuracy}%` : '—';
  dom.goOpponent.textContent = `Lvl ${currentLevel.id} · ${currentLevel.name}`;
  dom.goRecord.textContent = `${lvlStats.w}W–${lvlStats.d}D–${lvlStats.l}L`;

  const c = accSummary.counts;
  dom.goBreakdown.textContent = `${c.best + c.good} good · ${c.inaccuracy} ?! · ${c.mistake} ? · ${c.blunder} ??`;
  dom.gameoverEvalGraph.innerHTML = renderEvalGraphSvg(evalByPly, game.history.length, 420, 70);

  const canAdvance = resultForHuman === 'win' && currentLevel.id < AI_LEVELS.length;
  dom.btnGoNextLevel.classList.toggle('hidden', !canAdvance);
  if (canAdvance) {
    const nextLvl = getLevelById(currentLevel.id + 1);
    dom.btnGoNextLevel.textContent = `Challenge Lvl ${nextLvl.id}: ${nextLvl.name} →`;
  }

  dom.gameoverModal.classList.remove('hidden');
}

// ==================== 2. MULTIPLAYER MODE (ONLINE LIVE + LOCAL PASS & PLAY) ====================
function getDisplayName() {
  const val = (dom.mpPlayerName.value || '').trim();
  if (val) {
    appState.playerName = val;
    saveAppState(appState);
    return val;
  }
  return appState.playerName || 'Challenger';
}

function setRoomQueryParam(code) {
  const url = new URL(window.location.href);
  url.searchParams.set('room', code);
  window.history.replaceState(null, '', url.toString());
}

function clearRoomQueryParam() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    window.history.replaceState(null, '', url.pathname + url.search);
  }
}

function stopOnlineRoomTimers(cancelQueueToo = false) {
  if (onlinePollTimer) {
    clearInterval(onlinePollTimer);
    onlinePollTimer = null;
  }
  if (onlineClockTimer) {
    clearInterval(onlineClockTimer);
    onlineClockTimer = null;
  }
  if (cancelQueueToo && quickMatchTimer) {
    clearInterval(quickMatchTimer);
    quickMatchTimer = null;
    dom.mpQueueStatus.classList.add('hidden');
    dom.btnMpQuickmatch.disabled = false;
    callMpApi({ action: 'cancelQuickmatch', playerName: getDisplayName() }).catch(() => {});
  }
}

function stopLocalMpTimers() {
  if (localClockTimer) {
    clearInterval(localClockTimer);
    localClockTimer = null;
  }
  if (localAutoFlipTimer) {
    clearTimeout(localAutoFlipTimer);
    localAutoFlipTimer = null;
  }
}

function initMultiplayerMode(joinRoomCode = null) {
  if (!dom.mpPlayerName.value) {
    dom.mpPlayerName.value = appState.playerName || `Player${Math.floor(100 + Math.random() * 900)}`;
  }

  if (joinRoomCode) {
    switchMpSubMode('online');
    joinOnlineRoomByCode(joinRoomCode);
    return;
  }

  switchMpSubMode(mpSubMode);
}

function switchMpSubMode(nextSub) {
  mpSubMode = nextSub === 'local' ? 'local' : 'online';
  syncSegmentedControl(dom.mpSubmodeSwitcher, 'mpsub', mpSubMode);

  if (mpSubMode === 'local') {
    stopOnlineRoomTimers(true);
    onlineRoom = null;
    clearRoomQueryParam();
    dom.mpOnlineLobby.classList.add('hidden');
    dom.mpOnlineRoom.classList.add('hidden');
    dom.mpLocalPanel.classList.remove('hidden');
    startLocalPassAndPlay();
  } else {
    stopLocalMpTimers();
    dom.mpLocalPanel.classList.add('hidden');
    if (onlineRoom) {
      dom.mpOnlineLobby.classList.add('hidden');
      dom.mpOnlineRoom.classList.remove('hidden');
      renderAll();
    } else {
      dom.mpOnlineLobby.classList.remove('hidden');
      dom.mpOnlineRoom.classList.add('hidden');
      game.loadFen(START_FEN);
      boardFlipped = false;
      renderAll();
    }
  }
}

async function createOnlineRoom() {
  try {
    dom.btnMpCreate.disabled = true;
    const res = await callMpApi({
      action: 'create',
      playerName: getDisplayName(),
      variant: mpLobbyVariant,
      timeKey: mpLobbyTimeKey,
      colorPref: 'random',
    });
    dom.btnMpCreate.disabled = false;
    if (!res.ok) {
      showToast(res.error || 'Could not create room');
      return;
    }
    enterOnlineRoom(res.room, true);
  } catch (err) {
    dom.btnMpCreate.disabled = false;
    showToast(`Connection error: ${err.message}`);
  }
}

async function joinOnlineRoomByCode(rawCode) {
  const code = String(rawCode || '').trim().toUpperCase();
  if (code.length < 4) {
    showToast('Enter a valid 6-character room code');
    return;
  }
  try {
    dom.btnMpJoin.disabled = true;
    const res = await callMpApi({
      action: 'join',
      code,
      playerName: getDisplayName(),
    });
    dom.btnMpJoin.disabled = false;
    if (!res.ok) {
      showToast(res.error || 'Room not found');
      clearRoomQueryParam();
      return;
    }
    enterOnlineRoom(res.room, true);
  } catch (err) {
    dom.btnMpJoin.disabled = false;
    showToast(`Connection error: ${err.message}`);
  }
}

async function startQuickMatchSearch() {
  stopOnlineRoomTimers(false);
  dom.btnMpQuickmatch.disabled = true;
  dom.mpQueueStatus.classList.remove('hidden');
  dom.mpQueueText.textContent = 'Searching for opponent...';

  const tickQueue = async () => {
    try {
      const res = await callMpApi({
        action: 'quickmatch',
        playerName: getDisplayName(),
        variant: mpLobbyVariant,
        timeKey: mpLobbyTimeKey,
      });
      if (activeMode !== 'multiplayer' || mpSubMode !== 'online') return;
      if (res.ok && res.status === 'matched' && res.room) {
        clearInterval(quickMatchTimer);
        quickMatchTimer = null;
        dom.mpQueueStatus.classList.add('hidden');
        dom.btnMpQuickmatch.disabled = false;
        enterOnlineRoom(res.room, true);
      } else if (res.ok) {
        dom.mpQueueText.textContent = `Searching queue (${res.queueSize || 1} online)...`;
      }
    } catch {
      // Keep retrying smoothly across brief network blips
    }
  };

  await tickQueue();
  if (!onlineRoom && activeMode === 'multiplayer' && mpSubMode === 'online') {
    quickMatchTimer = setInterval(tickQueue, 1100);
  }
}

function enterOnlineRoom(room, isInitialJoin = false) {
  stopOnlineRoomTimers(true);
  onlineRoom = room;
  currentOnlineGameNum = room.gameNumber || 1;
  setRoomQueryParam(room.code);

  // Seed seen reactions on initial join so past reactions don't burst at once
  if (isInitialJoin) {
    seenReactionIds = new Set((room.reactions || []).map((r) => r.id));
    lastRenderedChatSig = '';
  }

  game.loadFen(room.initialFen || START_FEN);
  for (const uci of room.uciMoves || []) {
    game.playMove(uci);
  }

  boardFlipped = room.role === 'black';
  onlineWhiteMs = room.clocks.whiteMs;
  onlineBlackMs = room.clocks.blackMs;
  onlineLastSyncPerf = performance.now();

  dom.mpOnlineLobby.classList.add('hidden');
  dom.mpOnlineRoom.classList.remove('hidden');

  audio.playStart();
  renderAll();
  renderOnlineChatAndReactions(room);

  // Start real-time room polling (900ms) + smooth 100ms clock display tick
  onlinePollTimer = setInterval(pollOnlineRoom, 900);
  onlineClockTimer = setInterval(() => {
    if (!onlineRoom || activeMode !== 'multiplayer' || mpSubMode !== 'online') return;
    renderClocksOnly();
  }, 100);
}

async function pollOnlineRoom() {
  if (!onlineRoom || activeMode !== 'multiplayer' || mpSubMode !== 'online') return;
  try {
    const res = await callMpApi({
      action: 'poll',
      code: onlineRoom.code,
      playerName: getDisplayName(),
    });
    if (!res.ok || !res.room) return;
    syncOnlineRoomState(res.room);
  } catch {
    // Transient network hiccup; next poll recovers cleanly
  }
}

function syncOnlineRoomState(nextRoom) {
  if (!onlineRoom) return;
  const prevStatus = onlineRoom.status;
  onlineRoom = nextRoom;
  onlineWhiteMs = nextRoom.clocks.whiteMs;
  onlineBlackMs = nextRoom.clocks.blackMs;
  onlineLastSyncPerf = performance.now();

  // Check if a Rematch started (gameNumber incremented)
  if ((nextRoom.gameNumber || 1) !== currentOnlineGameNum) {
    currentOnlineGameNum = nextRoom.gameNumber || 1;
    selectedSq = -1;
    legalMovesFromSelected = [];
    closePromotionPicker();
    game.loadFen(nextRoom.initialFen || START_FEN);
    for (const uci of nextRoom.uciMoves || []) {
      game.playMove(uci);
    }
    boardFlipped = nextRoom.role === 'black';
    audio.playStart();
    showToast(`Rematch #${currentOnlineGameNum} started — colors swapped!`);
    renderAll();
    renderOnlineChatAndReactions(nextRoom);
    return;
  }

  // Opponent joined a waiting room
  if (prevStatus === 'waiting' && nextRoom.status === 'playing') {
    audio.playStart();
    showToast('Opponent joined — Match started!');
  }

  // Reconcile any newly played moves
  let lastAnimated = null;
  if (nextRoom.uciMoves.length > game.history.length) {
    const wasLatest = game.isViewingLatest();
    const savedIdx = game.viewIndex;
    game.goToMove(game.history.length);

    for (let i = game.history.length; i < nextRoom.uciMoves.length; i++) {
      lastAnimated = game.playMove(nextRoom.uciMoves[i]);
    }

    if (lastAnimated) {
      playSoundForMove(lastAnimated);
    }
    if (!wasLatest) {
      game.goToMove(savedIdx);
      lastAnimated = null;
    }
  } else if (prevStatus === 'playing' && nextRoom.status === 'finished') {
    audio.playGameOverNeutral();
  }

  renderOnlineChatAndReactions(nextRoom);
  renderAll(lastAnimated);
}

function renderOnlineChatAndReactions(room) {
  // Spawn floating bubbles for any unseen emoji reactions
  for (const r of room.reactions || []) {
    if (!seenReactionIds.has(r.id)) {
      seenReactionIds.add(r.id);
      spawnFloatingReaction(r.emoji, r.senderName);
    }
  }

  const chatList = room.chat || [];
  const sig = chatList.map((c) => c.id).join(',');
  if (sig !== lastRenderedChatSig) {
    lastRenderedChatSig = sig;
    dom.mpChatFeed.innerHTML = chatList
      .map((c) => {
        if (c.senderRole === 'system') {
          return `<div class="chat-line system">${escapeHtml(c.text)}</div>`;
        }
        return `<div class="chat-line"><span class="chat-author ${escapeHtml(c.senderRole)}">${escapeHtml(c.senderName)}:</span><span>${escapeHtml(c.text)}</span></div>`;
      })
      .join('');
    dom.mpChatFeed.scrollTop = dom.mpChatFeed.scrollHeight;
  }
}

function spawnFloatingReaction(emoji, senderName) {
  const bubble = document.createElement('div');
  bubble.className = 'reaction-bubble';
  const leftPct = 16 + Math.random() * 64;
  bubble.style.left = `${leftPct.toFixed(1)}%`;
  bubble.innerHTML = `<span class="rb-emoji">${escapeHtml(emoji)}</span><span>${escapeHtml(senderName)}</span>`;
  dom.reactionFloats.appendChild(bubble);
  setTimeout(() => bubble.remove(), 2250);
}

function leaveOnlineRoom() {
  stopOnlineRoomTimers(true);
  onlineRoom = null;
  clearRoomQueryParam();
  dom.mpOnlineRoom.classList.add('hidden');
  dom.mpOnlineLobby.classList.remove('hidden');
  game.loadFen(START_FEN);
  boardFlipped = false;
  renderAll();
}

async function handleOnlinePlayerMove(moveInput, skipSlideForMover = false) {
  if (!onlineRoom || onlineRoom.status !== 'playing') return false;
  const myColor = onlineRoom.role === 'white' ? WHITE : onlineRoom.role === 'black' ? BLACK : 0;
  if (myColor === 0 || game.turn !== myColor || !game.isViewingLatest()) return false;

  const played = game.playMove(moveInput);
  if (!played) return false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  closePromotionPicker();
  playSoundForMove(played);
  renderAll(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);

  try {
    const res = await callMpApi({
      action: 'move',
      code: onlineRoom.code,
      playerName: getDisplayName(),
      uci: played.uci,
    });
    if (res.ok && res.room) {
      syncOnlineRoomState(res.room);
    } else if (!res.ok) {
      game.undo();
      renderAll();
      showToast(res.error || 'Move rejected by server');
    }
  } catch (err) {
    game.undo();
    renderAll();
    showToast(`Connection error: ${err.message}`);
  }

  return true;
}

// Local Pass-and-Play Lifecycle
function startLocalPassAndPlay(swapColors = false) {
  stopLocalMpTimers();
  if (swapColors) {
    const tmp = dom.localWhiteName.value;
    dom.localWhiteName.value = dom.localBlackName.value;
    dom.localBlackName.value = tmp;
  }

  let fenToLoad = START_FEN;
  if (localVariant === 'chess960') {
    let g = generateChess960Fen();
    if (g.id === 518) g = generateChess960Fen(421);
    fenToLoad = g.fen;
  }

  game.loadFen(fenToLoad);
  boardFlipped = false;
  selectedSq = -1;
  legalMovesFromSelected = [];
  userArrows = [];
  userRings.clear();
  closePromotionPicker();

  localTimeConfig = parseTimeControl(localTimeKey);
  localWhiteMs = localTimeConfig.baseMs;
  localBlackMs = localTimeConfig.baseMs;
  localMatchOver = false;
  localEndInfo = null;

  if (localTimeConfig.enabled) {
    localLastTick = performance.now();
    localClockTimer = setInterval(() => {
      if (localMatchOver || game.history.length === 0 || activeMode !== 'multiplayer' || mpSubMode !== 'local') {
        localLastTick = performance.now();
        return;
      }
      const now = performance.now();
      const delta = now - localLastTick;
      localLastTick = now;

      const latestTurn = getLatestTurn();
      if (latestTurn === WHITE) {
        localWhiteMs -= delta;
        if (localWhiteMs <= 0) {
          localWhiteMs = 0;
          localMatchOver = true;
          localEndInfo = { outcome: 'black', reason: 'timeout', resultPgn: '0-1' };
          audio.playGameOverNeutral();
          renderAll();
          return;
        }
      } else {
        localBlackMs -= delta;
        if (localBlackMs <= 0) {
          localBlackMs = 0;
          localMatchOver = true;
          localEndInfo = { outcome: 'white', reason: 'timeout', resultPgn: '1-0' };
          audio.playGameOverNeutral();
          renderAll();
          return;
        }
      }
      renderClocksOnly();
    }, 100);
  }

  audio.playStart();
  renderAll();
}

function handleLocalPassAndPlayMove(moveInput, skipSlideForMover = false) {
  if (localMatchOver || !game.isViewingLatest()) return false;
  clearTimeout(localAutoFlipTimer);

  const played = game.playMove(moveInput);
  if (!played) return false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  userArrows = [];
  userRings.clear();
  closePromotionPicker();

  if (localTimeConfig.enabled) {
    if (played.color === WHITE) localWhiteMs += localTimeConfig.incMs;
    else localBlackMs += localTimeConfig.incMs;
    localLastTick = performance.now();
  }

  const status = game.getGameStatus();
  if (status.over) {
    localMatchOver = true;
    localEndInfo = {
      outcome: status.outcome,
      reason: status.reason,
      resultPgn: status.resultPgn,
    };
    if (status.outcome === 'draw') audio.playGameOverNeutral();
    else audio.playVictory();
    renderAll(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);
    return true;
  }

  playSoundForMove(played);
  renderAll(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);

  if (dom.localAutoflipCheckbox.checked) {
    localAutoFlipTimer = setTimeout(() => {
      if (activeMode === 'multiplayer' && mpSubMode === 'local' && !localMatchOver) {
        boardFlipped = game.turn === BLACK;
        renderAll();
      }
    }, 420);
  }

  return true;
}

function renderMultiplayerPanels() {
  // Move list shared across Online & Local
  renderMoveListInto(dom.mpMoveList);

  const viewingPast = !game.isViewingLatest();
  dom.mpHistoryNotice.classList.toggle('hidden', !viewingPast);
  dom.btnMpFirst.disabled = game.viewIndex === 0;
  dom.btnMpPrev.disabled = game.viewIndex === 0;
  dom.btnMpNext.disabled = game.viewIndex >= game.history.length;
  dom.btnMpLast.disabled = game.viewIndex >= game.history.length;

  if (mpSubMode === 'local') {
    dom.mpOfferBanner.classList.add('hidden');
    dom.mpSecIcon.textContent = '↩';
    dom.mpSecLabel.textContent = 'Takeback';
    dom.btnMpSecondary.disabled = game.history.length === 0;

    const wName = (dom.localWhiteName.value || 'Player 1').trim();
    const bName = (dom.localBlackName.value || 'Player 2').trim();

    if (localMatchOver && localEndInfo) {
      dom.mpStatusIndicator.className = 'status-indicator over';
      if (localEndInfo.outcome === 'draw') {
        dom.mpStatusText.textContent = `Draw (${localEndInfo.reason})`;
      } else {
        const winnerName = localEndInfo.outcome === 'white' ? wName : bName;
        dom.mpStatusText.textContent = `${winnerName} wins (${localEndInfo.reason})!`;
      }
      dom.btnMpDraw.disabled = true;
      dom.mpResignIcon.textContent = '🔄';
      dom.mpResignLabel.textContent = 'Rematch';
      dom.btnMpResign.disabled = false;
    } else {
      const inCheck = game.inCheck(game.turn);
      const activeName = game.turn === WHITE ? wName : bName;
      dom.mpStatusIndicator.className = `status-indicator ${inCheck ? 'check' : game.turn === BLACK ? 'black' : 'white'}`;
      dom.mpStatusText.textContent = inCheck
        ? `Check! · ${activeName}'s turn`
        : `${activeName}'s turn (${game.turn === WHITE ? 'White' : 'Black'})`;
      dom.mpDrawLabel.textContent = 'Agree Draw';
      dom.btnMpDraw.disabled = game.history.length === 0;
      dom.mpResignIcon.textContent = '🏳';
      dom.mpResignLabel.textContent = 'Resign';
      dom.btnMpResign.disabled = false;
    }
    return;
  }

  // Online Sub-Mode
  dom.mpSecIcon.textContent = '📋';
  dom.mpSecLabel.textContent = 'Copy PGN';
  dom.btnMpSecondary.disabled = !onlineRoom;

  if (!onlineRoom) {
    dom.mpOfferBanner.classList.add('hidden');
    dom.mpStatusIndicator.className = 'status-indicator white';
    dom.mpStatusText.textContent = 'Online Lobby · Quick Match or Private Room';
    dom.btnMpDraw.disabled = true;
    dom.btnMpResign.disabled = true;
    return;
  }

  dom.mpRoomCodePill.textContent = `ROOM ${onlineRoom.code}`;
  dom.mpBigCode.textContent = onlineRoom.code;
  dom.mpWaitingCard.classList.toggle('hidden', onlineRoom.status !== 'waiting');

  if (onlineRoom.role === 'white') dom.mpRoleBadge.textContent = '♔ Playing White';
  else if (onlineRoom.role === 'black') dom.mpRoleBadge.textContent = '♚ Playing Black';
  else dom.mpRoleBadge.textContent = '👁 Spectator';

  dom.mpSpecBadge.textContent = `👁 ${onlineRoom.spectatorCount || 0}`;
  dom.mpSpecBadge.title =
    onlineRoom.spectatorNames && onlineRoom.spectatorNames.length > 0
      ? `Spectating: ${onlineRoom.spectatorNames.join(', ')}`
      : 'No spectators currently watching';

  const isSeatedPlayer = onlineRoom.role === 'white' || onlineRoom.role === 'black';

  // Offer Banner (Draw or Rematch)
  dom.mpOfferBanner.classList.add('hidden');
  if (isSeatedPlayer && onlineRoom.status === 'playing' && onlineRoom.drawOfferBy) {
    dom.mpOfferBanner.classList.remove('hidden');
    if (onlineRoom.drawOfferBy !== onlineRoom.role) {
      dom.mpOfferText.textContent = '🤝 Opponent offered a draw';
      dom.mpOfferActions.classList.remove('hidden');
      dom.btnMpOfferDecline.classList.remove('hidden');
    } else {
      dom.mpOfferText.textContent = '⏳ Draw offer sent — waiting for opponent...';
      dom.mpOfferActions.classList.add('hidden');
    }
  } else if (isSeatedPlayer && onlineRoom.status === 'finished') {
    const myRole = onlineRoom.role;
    const oppRole = myRole === 'white' ? 'black' : 'white';
    if (onlineRoom.rematchVotes[oppRole] && !onlineRoom.rematchVotes[myRole]) {
      dom.mpOfferBanner.classList.remove('hidden');
      dom.mpOfferText.textContent = '🔄 Opponent wants a rematch (colors swap!)';
      dom.mpOfferActions.classList.remove('hidden');
      dom.btnMpOfferDecline.classList.add('hidden');
    } else if (onlineRoom.rematchVotes[myRole] && !onlineRoom.rematchVotes[oppRole]) {
      dom.mpOfferBanner.classList.remove('hidden');
      dom.mpOfferText.textContent = '⏳ Rematch requested — waiting for opponent...';
      dom.mpOfferActions.classList.add('hidden');
    }
  }

  // Status Banner & Action Buttons
  if (onlineRoom.status === 'waiting') {
    dom.mpStatusIndicator.className = 'status-indicator over';
    dom.mpStatusText.textContent = 'Waiting for opponent to join room...';
    dom.btnMpDraw.disabled = true;
    dom.btnMpResign.disabled = true;
  } else if (onlineRoom.status === 'finished' && onlineRoom.result) {
    dom.mpStatusIndicator.className = 'status-indicator over';
    const r = onlineRoom.result;
    if (r.outcome === 'draw') {
      dom.mpStatusText.textContent = `Match Drawn (${r.reason})`;
    } else {
      const winPlayer = r.outcome === 'white' ? onlineRoom.players.white : onlineRoom.players.black;
      dom.mpStatusText.textContent = `${winPlayer ? winPlayer.name : r.outcome} wins (${r.reason})!`;
    }
    dom.btnMpDraw.disabled = true;
    dom.mpResignIcon.textContent = '🔄';
    dom.mpResignLabel.textContent = 'Rematch';
    dom.btnMpResign.disabled = !isSeatedPlayer || Boolean(onlineRoom.rematchVotes[onlineRoom.role]);
  } else {
    const inCheck = game.inCheck(game.turn);
    const turnRole = game.turn === WHITE ? 'white' : 'black';
    const activePlayer = onlineRoom.players[turnRole];
    const activeLabel =
      onlineRoom.role === turnRole
        ? 'Your turn'
        : `${activePlayer ? activePlayer.name : turnRole}'s turn`;
    dom.mpStatusIndicator.className = `status-indicator ${inCheck ? 'check' : game.turn === BLACK ? 'black' : 'white'}`;
    dom.mpStatusText.textContent = inCheck ? `Check! · ${activeLabel}` : activeLabel;

    dom.mpDrawLabel.textContent = 'Offer Draw';
    dom.btnMpDraw.disabled = !isSeatedPlayer || onlineRoom.drawOfferBy === onlineRoom.role;
    dom.mpResignIcon.textContent = '🏳';
    dom.mpResignLabel.textContent = 'Resign';
    dom.btnMpResign.disabled = !isSeatedPlayer;
  }
}

// ==================== 3. LEARN MODE (INTERACTIVE CHESS ACADEMY) ====================
function clearLessonTimers() {
  lessonTimers.forEach((t) => clearTimeout(t));
  lessonTimers = [];
}

function startAcademyLesson(lIdx, sIdx = 0) {
  clearLessonTimers();
  lessonIndex = Math.max(0, Math.min(ACADEMY_LESSONS.length - 1, lIdx));
  const lesson = ACADEMY_LESSONS[lessonIndex];
  lessonStepIndex = Math.max(0, Math.min(lesson.steps.length - 1, sIdx));
  const step = lesson.steps[lessonStepIndex];

  showLessonGuide = lessonIndex === 0 && lessonStepIndex === 0;
  lessonBusy = Boolean(step.preMoveUci);

  selectedSq = -1;
  legalMovesFromSelected = [];
  userArrows = [];
  userRings.clear();
  closePromotionPicker();

  game.loadFen(step.fen);
  humanColor = WHITE;
  boardFlipped = false;

  dom.lessonFeedback.classList.add('hidden');
  renderAcademySidebar();
  renderAcademyStepCard();
  renderBoard();
  renderOverlay();
  renderPlayerBars();

  if (step.preMoveUci) {
    const timer = setTimeout(() => {
      if (activeMode !== 'learn') return;
      const prePlayed = game.playMove(step.preMoveUci);
      lessonBusy = false;
      if (prePlayed) {
        audio.playMove();
        renderBoard(prePlayed);
        renderOverlay();
      }
    }, 450);
    lessonTimers.push(timer);
  }
}

function handleAcademyMove(moveInput, skipSlideForMover = false) {
  if (lessonBusy || game.turn !== humanColor) return false;
  const lesson = ACADEMY_LESSONS[lessonIndex];
  const step = lesson.steps[lessonStepIndex];

  const played = game.playMove(moveInput);
  if (!played) return false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  closePromotionPicker();

  const isAccepted = step.acceptedMoves.includes(played.uci);

  if (!isAccepted) {
    lessonBusy = true;
    audio.playGameOverNeutral();
    renderBoard(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);
    renderOverlay();

    dom.lessonFeedback.textContent = `💡 ${step.wrongMoveHint}`;
    dom.lessonFeedback.className = 'lesson-feedback warn';
    dom.lessonFeedback.classList.remove('hidden');

    const t = setTimeout(() => {
      if (activeMode !== 'learn') return;
      game.undo();
      lessonBusy = false;
      renderBoard();
      renderOverlay();
    }, 650);
    lessonTimers.push(t);
    return true;
  }

  playSoundForMove(played);
  renderBoard(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);
  showLessonGuide = false;
  renderOverlay();

  if (lessonStepIndex + 1 < lesson.steps.length) {
    lessonBusy = true;
    dom.lessonFeedback.textContent = `✓ Spot on (${played.san})! Loading next step...`;
    dom.lessonFeedback.className = 'lesson-feedback good';
    dom.lessonFeedback.classList.remove('hidden');

    const t = setTimeout(() => {
      if (activeMode !== 'learn') return;
      startAcademyLesson(lessonIndex, lessonStepIndex + 1);
    }, 850);
    lessonTimers.push(t);
  } else {
    markLessonCompleted(appState, lesson.id);
    audio.playVictory();
    renderAcademySidebar();
    const isLast = lessonIndex === ACADEMY_LESSONS.length - 1;
    dom.lessonFeedback.textContent = isLast
      ? `🏆 Congratulations! You completed "${lesson.title}" and graduated the Academy!`
      : `★ Lesson Mastered (${played.san})! Click "Next Lesson →" to continue.`;
    dom.lessonFeedback.className = 'lesson-feedback good';
    dom.lessonFeedback.classList.remove('hidden');
  }

  return true;
}

function renderAcademySidebar() {
  const doneSet = new Set(appState.completedLessons);
  const doneCount = ACADEMY_LESSONS.filter((l) => doneSet.has(l.id)).length;
  dom.academyProgressLabel.textContent = `${doneCount} / ${ACADEMY_LESSONS.length} Done`;
  dom.academyProgressFill.style.width = `${(doneCount / ACADEMY_LESSONS.length) * 100}%`;

  let html = '';
  let lastChapter = '';
  ACADEMY_LESSONS.forEach((lesson, idx) => {
    if (lesson.chapter !== lastChapter) {
      lastChapter = lesson.chapter;
      html += `<div class="chapter-heading">${lesson.chapter}</div>`;
    }
    const isDone = doneSet.has(lesson.id);
    const isActive = idx === lessonIndex;
    html += `
      <button type="button" class="academy-item${isActive ? ' active' : ''}" data-lesson-idx="${idx}">
        <div class="ai-left">
          <span class="ai-icon">${lesson.icon}</span>
          <span class="ai-title">${lesson.title}</span>
        </div>
        <span class="ai-check">${isDone ? '✓' : ''}</span>
      </button>
    `;
  });

  dom.academyLessonList.innerHTML = html;
  dom.academyLessonList.querySelectorAll('.academy-item').forEach((btn) => {
    btn.addEventListener('click', () => {
      startAcademyLesson(Number(btn.dataset.lessonIdx), 0);
    });
  });
}

function renderAcademyStepCard() {
  const lesson = ACADEMY_LESSONS[lessonIndex];
  const step = lesson.steps[lessonStepIndex];

  dom.lessonChapterPill.textContent = lesson.chapter;
  dom.lessonStepPill.textContent = `Step ${lessonStepIndex + 1} of ${lesson.steps.length}`;
  dom.lessonIcon.textContent = lesson.icon;
  dom.lessonTitle.textContent = lesson.title;
  dom.lessonInstruction.textContent = step.instruction;
  dom.lessonGoal.textContent = step.goalPrompt;

  dom.btnLessonPrev.disabled = lessonIndex === 0;
  dom.btnLessonNext.disabled = lessonIndex >= ACADEMY_LESSONS.length - 1;
}

// ==================== 4. PUZZLE RUSH MODE ====================
function buildShuffledPuzzleQueue() {
  const copy = [...PUZZLE_BANK];
  for (let band = 0; band < copy.length; band += 4) {
    const end = Math.min(copy.length, band + 4);
    for (let i = end - 1; i > band; i--) {
      const j = band + Math.floor(Math.random() * (i - band + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
  }
  return copy;
}

function stopPuzzleTimer() {
  if (puzzleTimer) {
    clearInterval(puzzleTimer);
    puzzleTimer = null;
  }
}

function startPuzzleRush(subMode = puzzleSubMode) {
  stopPuzzleTimer();
  puzzleSubMode = subMode;
  syncSegmentedControl(dom.puzzleModeSelector, 'puzzlemode', puzzleSubMode);

  puzzleQueue = buildShuffledPuzzleQueue();
  puzzleCursor = 0;
  puzzleScore = 0;
  puzzleStrikes = 0;
  puzzleTrail = [];
  puzzleOver = false;
  puzzleBusy = false;
  puzzleHintSq = -1;
  puzzleTimeMs = 180000;

  if (puzzleSubMode === 'rush') {
    puzzleLastTick = performance.now();
    puzzleTimer = setInterval(() => {
      if (puzzleOver || activeMode !== 'puzzle') return;
      const now = performance.now();
      puzzleTimeMs -= now - puzzleLastTick;
      puzzleLastTick = now;
      if (puzzleTimeMs <= 0) {
        puzzleTimeMs = 0;
        renderClocksOnly();
        endPuzzleRun('Time’s Up!');
        return;
      }
      renderClocksOnly();
    }, 100);
  }

  audio.playStart();
  loadCurrentPuzzle();
}

function loadCurrentPuzzle() {
  if (puzzleCursor >= puzzleQueue.length) {
    puzzleQueue.push(...PUZZLE_BANK.slice(12));
  }
  currentPuzzle = puzzleQueue[puzzleCursor];
  puzzleSolIdx = 0;
  puzzleHintSq = -1;
  puzzleBusy = false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  userArrows = [];
  userRings.clear();
  closePromotionPicker();

  game.loadFen(currentPuzzle.fen);
  humanColor = game.turn;
  boardFlipped = humanColor === BLACK;

  dom.puzzleFeedback.classList.add('hidden');
  renderPuzzlePanels();
  renderBoard();
  renderOverlay();
  renderPlayerBars();
}

function handlePuzzleMove(moveInput, skipSlideForMover = false) {
  if (puzzleOver || puzzleBusy || !currentPuzzle || game.turn !== humanColor) return false;

  const played = game.playMove(moveInput);
  if (!played) return false;

  selectedSq = -1;
  legalMovesFromSelected = [];
  puzzleHintSq = -1;
  closePromotionPicker();

  const expectedUci = currentPuzzle.solution[puzzleSolIdx];
  const isMateAlternative = played.san.endsWith('#');

  if (played.uci !== expectedUci && !isMateAlternative) {
    puzzleStrikes++;
    puzzleBusy = true;
    audio.playGameOverNeutral();
    renderBoard(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);
    renderPuzzlePanels();

    if (puzzleStrikes >= 3) {
      puzzleTrail.push({ rating: currentPuzzle.rating, solved: false });
      endPuzzleRun('Three Strikes — Rush Complete!');
      return true;
    }

    dom.puzzleFeedback.textContent = `✕ Not quite (${played.san})! Strike ${puzzleStrikes}/3 — look for a more forcing tactic.`;
    dom.puzzleFeedback.className = 'lesson-feedback warn';
    dom.puzzleFeedback.classList.remove('hidden');

    setTimeout(() => {
      if (activeMode !== 'puzzle' || puzzleOver) return;
      game.undo();
      puzzleBusy = false;
      renderBoard();
      renderOverlay();
    }, 650);
    return true;
  }

  playSoundForMove(played);
  renderBoard(skipSlideForMover ? { ...played, skipMainPieceAnim: true } : played);
  renderOverlay();
  puzzleSolIdx++;

  if (puzzleSolIdx >= currentPuzzle.solution.length || isMateAlternative) {
    puzzleScore++;
    puzzleTrail.push({ rating: currentPuzzle.rating, solved: true });
    updatePuzzleHighScore();
    puzzleBusy = true;
    audio.playVictory();

    dom.puzzleFeedback.textContent = `✓ Solved (${currentPuzzle.theme})! +1 Score`;
    dom.puzzleFeedback.className = 'lesson-feedback good';
    dom.puzzleFeedback.classList.remove('hidden');
    renderPuzzlePanels();

    setTimeout(() => {
      if (activeMode !== 'puzzle' || puzzleOver) return;
      puzzleCursor++;
      loadCurrentPuzzle();
    }, 680);
  } else {
    puzzleBusy = true;
    const replyUci = currentPuzzle.solution[puzzleSolIdx];
    setTimeout(() => {
      if (activeMode !== 'puzzle' || puzzleOver) return;
      const replyPlayed = game.playMove(replyUci);
      puzzleSolIdx++;
      puzzleBusy = false;
      if (replyPlayed) {
        audio.playMove();
        renderBoard(replyPlayed);
        renderOverlay();
      }
      dom.puzzleFeedback.textContent = 'Good! Keep going—finish the combination!';
      dom.puzzleFeedback.className = 'lesson-feedback good';
      dom.puzzleFeedback.classList.remove('hidden');
    }, 360);
  }

  return true;
}

function updatePuzzleHighScore() {
  if (puzzleSubMode === 'rush' && puzzleScore > (appState.puzzleBestRush || 0)) {
    appState.puzzleBestRush = puzzleScore;
    saveAppState(appState);
  } else if (puzzleSubMode === 'zen' && puzzleScore > (appState.puzzleBestZen || 0)) {
    appState.puzzleBestZen = puzzleScore;
    saveAppState(appState);
  }
}

function endPuzzleRun(headline) {
  puzzleOver = true;
  puzzleBusy = false;
  stopPuzzleTimer();
  updatePuzzleHighScore();
  renderPuzzlePanels();

  dom.puzzleStatusText.textContent = headline;
  dom.puzzleIndicator.className = 'status-indicator over';
  dom.puzzleFeedback.textContent = `Final Score: ${puzzleScore} puzzles solved! Click "⚡ Start Fresh Rush" to play again.`;
  dom.puzzleFeedback.className = 'lesson-feedback good';
  dom.puzzleFeedback.classList.remove('hidden');
}

function renderPuzzlePanels() {
  const best = puzzleSubMode === 'rush' ? appState.puzzleBestRush || 0 : appState.puzzleBestZen || 0;
  dom.puzzleBestBadge.textContent = `Best: ${best}`;
  dom.puzzleScoreEl.textContent = String(puzzleScore);

  let strikesHtml = '';
  for (let i = 0; i < 3; i++) {
    const lost = i < puzzleStrikes;
    strikesHtml += `<span class="life-dot ${lost ? 'lost' : 'intact'}">${lost ? '✕' : '●'}</span>`;
  }
  dom.puzzleStrikesEl.innerHTML = strikesHtml;

  if (puzzleTrail.length === 0) {
    dom.puzzleTrailEl.innerHTML = `<span class="muted-note">Solve tactical sequences in order—three strikes ends the run!</span>`;
  } else {
    dom.puzzleTrailEl.innerHTML = puzzleTrail
      .map(
        (t) => `<span class="trail-pill ${t.solved ? 'solved' : 'failed'}">${t.solved ? '✓' : '✕'} ${t.rating}</span>`
      )
      .join('');
  }

  if (currentPuzzle) {
    dom.puzzleRating.textContent = `${currentPuzzle.rating} ELO`;
    dom.puzzleTheme.textContent = puzzleOver ? currentPuzzle.theme : currentPuzzle.title;
    if (!puzzleOver) {
      const sideStr = humanColor === WHITE ? 'White' : 'Black';
      dom.puzzleIndicator.className = `status-indicator ${humanColor === BLACK ? 'black' : 'white'}`;
      dom.puzzleStatusText.textContent = `${sideStr} to move · Find the best move!`;
    }
  }
  dom.btnPuzzleHint.disabled = puzzleOver || puzzleBusy;
}

// ==================== SHARED RENDERING PIPELINE ====================
function playSoundForMove(played) {
  const status = game.getGameStatus();
  if (status.over && activeMode === 'play') {
    if (status.outcome === (humanColor === WHITE ? 'white' : 'black')) {
      audio.playVictory();
    } else {
      audio.playGameOverNeutral();
    }
    return;
  }
  if (played.inCheckAfter) {
    audio.playCheck();
  } else if (played.isPromotion) {
    audio.playPromotion();
  } else if (played.isCastle) {
    audio.playCastle();
  } else if (played.isCapture) {
    audio.playCapture();
  } else {
    audio.playMove();
  }
}

function renderAll(animatedMove = null) {
  if (activeMode === 'play') {
    renderOpponentAndLadder();
    renderOpeningBanner();
    renderMoveListInto(dom.moveList);
    renderEvalGraphAndAccuracy();
    renderStatusAndControls();
  } else if (activeMode === 'multiplayer') {
    renderMultiplayerPanels();
  } else if (activeMode === 'learn') {
    renderAcademySidebar();
    renderAcademyStepCard();
  } else if (activeMode === 'puzzle') {
    renderPuzzlePanels();
  }
  renderBoard(animatedMove);
  renderOverlay();
  renderPlayerBars();
}

function renderOpponentAndLadder() {
  dom.oppCrest.textContent = currentLevel.monogram;
  dom.oppCrest.style.color = currentLevel.accent;
  dom.oppCrest.style.borderColor = `${currentLevel.accent}77`;
  dom.oppCrest.style.background = `${currentLevel.accent}24`;

  dom.oppName.textContent = currentLevel.name;
  dom.oppBadge.textContent = `LVL ${currentLevel.id} · ${currentLevel.elo}`;
  dom.oppTier.textContent = `${currentLevel.tier} — ${currentLevel.tagline}`;
  dom.oppDesc.textContent = currentLevel.description;

  let masteredCount = 0;
  dom.levelLadder.innerHTML = '';

  for (const lvl of AI_LEVELS) {
    const st = appState.stats[lvl.id] || { w: 0, d: 0, l: 0 };
    if (st.w > 0) masteredCount++;

    const item = document.createElement('button');
    item.type = 'button';
    item.className = `ladder-item${lvl.id === currentLevel.id ? ' active' : ''}`;
    item.innerHTML = `
      <div class="ladder-left">
        <span class="ladder-num" style="color:${lvl.accent}">${lvl.id}</span>
        <div class="ladder-info">
          <span class="ladder-name">
            ${lvl.name}
            ${st.w > 0 ? '<span class="mastery-star" title="Defeated!">★</span>' : ''}
          </span>
          <span class="ladder-sub">${lvl.tier} · ${lvl.elo} Elo</span>
        </div>
      </div>
      <span class="ladder-record">${st.w}W ${st.d}D ${st.l}L</span>
    `;
    item.addEventListener('click', () => {
      if (lvl.id === currentLevel.id && game.history.length === 0 && !matchOver) return;
      if (!matchOver && game.history.length > 0) {
        draftLevelId = lvl.id;
        openNewGameModal();
        return;
      }
      startNewMatch({
        levelId: lvl.id,
        variant: currentVariant,
        colorPref: appState.lastColorPref,
        timeKey: appState.lastTimeControl,
      });
    });
    dom.levelLadder.appendChild(item);
  }

  dom.careerSummary.textContent = `${masteredCount} / ${AI_LEVELS.length} Mastered`;
}

function renderOpeningBanner() {
  if (currentVariant === 'chess960' || game.chess960) {
    dom.openingEco.textContent = current960Id !== null ? `960 #${current960Id}` : '960';
    dom.openingName.textContent = 'Fischer Random (Chess960)';
    return;
  }

  const uciPrefix = game.history.slice(0, game.viewIndex).map((m) => m.uci);
  const opening = detectOpening(uciPrefix, game.initialFen === START_FEN);
  if (opening) {
    dom.openingEco.textContent = opening.eco;
    dom.openingName.textContent = opening.name;
  } else if (game.initialFen !== START_FEN) {
    dom.openingEco.textContent = 'FEN';
    dom.openingName.textContent = 'Custom Starting Position';
  } else {
    dom.openingEco.textContent = 'START';
    dom.openingName.textContent = 'Standard Starting Position';
  }
}

function renderEvalGraphAndAccuracy() {
  dom.liveEvalGraph.innerHTML = renderEvalGraphSvg(evalByPly, game.viewIndex, 280, 58);
  const summary = computeMatchAccuracy(evalByPly, game.history, humanColor);
  dom.liveAccuracyPill.textContent =
    summary.humanAccuracy !== null ? `Acc: ${summary.humanAccuracy}%` : 'Acc: —';
}

function renderBoard(animatedMove = null) {
  dom.evalBar.classList.toggle('flipped', boardFlipped);

  const lastMove = game.viewIndex > 0 ? game.history[game.viewIndex - 1] : null;
  const checkedKingSq = game.inCheck(game.turn)
    ? (game.turn === WHITE ? game.wKingSq : game.bKingSq)
    : -1;

  const legalDestMap = new Map();
  for (const m of legalMovesFromSelected) {
    if (m.to !== m.from) {
      legalDestMap.set(m.to, { isCapture: m.isCapture });
    }
    if (m.isCastle && m.castleRookFrom >= 0 && (game.chess960 || m.to === m.from)) {
      legalDestMap.set(m.castleRookFrom, { isCapture: true });
    }
  }

  const animSlides = [];

  for (let visIdx = 0; visIdx < 64; visIdx++) {
    const sqEl = squareEls[visIdx];
    const sq = visToSq(visIdx);
    const r = sq >> 3;
    const f = sq & 7;
    const isLight = ((r + f) & 1) === 0;

    let cls = `square ${isLight ? 'light' : 'dark'}`;
    if (lastMove && (sq === lastMove.from || sq === lastMove.to)) {
      cls += ' last-move';
    }
    if (sq === selectedSq) {
      cls += ' selected';
    }
    if (sq === checkedKingSq) {
      cls += ' in-check';
    }

    const legalTarget = legalDestMap.get(sq);
    if (legalTarget) {
      cls += legalTarget.isCapture ? ' legal-capture' : ' legal-quiet';
    }
    sqEl.className = cls;
    sqEl.dataset.sq = String(sq);

    let html = '';
    const visRow = visIdx >> 3;
    const visCol = visIdx & 7;
    if (visCol === 0) {
      html += `<span class="coord-rank">${RANKS[r]}</span>`;
    }
    if (visRow === 7) {
      html += `<span class="coord-file">${FILES[f]}</span>`;
    }

    const piece = game.board[sq];
    if (piece !== EMPTY) {
      const isDraggingThis = dragState && dragState.active && dragState.sq === sq;
      html += `<div class="piece${isDraggingThis ? ' dragging-source' : ''}" data-piece="${piece}">${getPieceSvg(piece)}</div>`;
    }

    sqEl.innerHTML = html;

    if (animatedMove && piece !== EMPTY) {
      if (!animatedMove.skipMainPieceAnim && sq === animatedMove.to && animatedMove.from !== animatedMove.to) {
        animSlides.push({ sqEl, fromSq: animatedMove.from, toSq: animatedMove.to });
      }
      if (animatedMove.isCastle && animatedMove.castleRookTo === sq && animatedMove.castleRookFrom !== sq) {
        animSlides.push({ sqEl, fromSq: animatedMove.castleRookFrom, toSq: animatedMove.castleRookTo });
      }
    }
  }

  if (animSlides.length > 0) {
    const boardPx = dom.board.clientWidth || 560;
    const cellPx = boardPx / 8;
    for (const item of animSlides) {
      const pieceEl = item.sqEl.querySelector('.piece');
      if (!pieceEl) continue;
      const fromVis = sqToVis(item.fromSq);
      const toVis = sqToVis(item.toSq);
      const dx = ((fromVis & 7) - (toVis & 7)) * cellPx;
      const dy = ((fromVis >> 3) - (toVis >> 3)) * cellPx;
      pieceEl.style.transition = 'none';
      pieceEl.style.transform = `translate(${dx}px, ${dy}px)`;
      pieceEl.getBoundingClientRect();
      pieceEl.style.transition = 'transform 170ms cubic-bezier(0.2, 0.85, 0.25, 1)';
      pieceEl.style.transform = 'translate(0, 0)';
    }
  }
}

function sqCenterSvg(sq) {
  const vis = sqToVis(sq);
  return [(vis & 7) * 100 + 50, (vis >> 3) * 100 + 50];
}

function buildSvgArrow(fromSq, toSq, color, markerId) {
  const [x1, y1] = sqCenterSvg(fromSq);
  const [x2, y2] = sqCenterSvg(toSq);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const sx = x1 + (dx / len) * 14;
  const sy = y1 + (dy / len) * 14;
  const ex = x2 - (dx / len) * 24;
  const ey = y2 - (dy / len) * 24;
  return `<line x1="${sx}" y1="${sy}" x2="${ex}" y2="${ey}" stroke="${color}" stroke-width="15" stroke-linecap="round" marker-end="url(#${markerId})" />`;
}

function renderOverlay() {
  let svgHtml = '';

  if (
    activeMode === 'play' &&
    appState.teacherCoachEnabled &&
    !matchOver &&
    game.isViewingLatest() &&
    game.turn === humanColor
  ) {
    const threats = findThreatenedPlayerPieces(game, humanColor);
    for (const th of threats) {
      const [cx, cy] = sqCenterSvg(th.sq);
      svgHtml += `<circle cx="${cx}" cy="${cy}" r="43" fill="rgba(224, 90, 104, 0.14)" stroke="rgba(224, 90, 104, 0.85)" stroke-width="6" stroke-dasharray="10 6" />`;
    }
  }

  if (activeMode === 'learn') {
    const lesson = ACADEMY_LESSONS[lessonIndex];
    const step = lesson.steps[lessonStepIndex];
    const isCompletedView = game.history.length > (step.preMoveUci ? 1 : 0);
    if (!isCompletedView && step.highlightSquares) {
      for (const alg of step.highlightSquares) {
        const sq = algebraicToSq(alg);
        if (sq >= 0) {
          const [cx, cy] = sqCenterSvg(sq);
          svgHtml += `
            <circle cx="${cx}" cy="${cy}" r="38" fill="rgba(235, 184, 78, 0.22)" stroke="rgba(235, 184, 78, 0.92)" stroke-width="6" />
            <circle cx="${cx}" cy="${cy}" r="11" fill="rgba(235, 184, 78, 0.9)" />
          `;
        }
      }
    }
    if (!isCompletedView && showLessonGuide && step.guideArrows) {
      for (const ga of step.guideArrows) {
        const fSq = algebraicToSq(ga.from);
        const tSq = algebraicToSq(ga.to);
        if (fSq >= 0 && tSq >= 0) {
          svgHtml += buildSvgArrow(fSq, tSq, 'rgba(235, 184, 78, 0.92)', 'arrow-gold');
        }
      }
    }
  }

  if (activeMode === 'puzzle' && puzzleHintSq >= 0 && !puzzleOver) {
    const [cx, cy] = sqCenterSvg(puzzleHintSq);
    svgHtml += `<circle cx="${cx}" cy="${cy}" r="43" fill="rgba(235, 184, 78, 0.18)" stroke="rgba(235, 184, 78, 0.95)" stroke-width="7" />`;
  }

  for (const sq of userRings) {
    const [cx, cy] = sqCenterSvg(sq);
    svgHtml += `<circle cx="${cx}" cy="${cy}" r="42" fill="none" stroke="rgba(94, 198, 145, 0.82)" stroke-width="7" />`;
  }
  for (const arr of userArrows) {
    svgHtml += buildSvgArrow(arr.from, arr.to, 'rgba(94, 198, 145, 0.82)', 'arrow-plan');
  }

  if (activeMode === 'play' && activeHint && game.isViewingLatest()) {
    const [cx, cy] = sqCenterSvg(activeHint.from);
    svgHtml += `<circle cx="${cx}" cy="${cy}" r="42" fill="none" stroke="rgba(235, 184, 78, 0.88)" stroke-width="6" stroke-dasharray="12 8" />`;
    svgHtml += buildSvgArrow(activeHint.from, activeHint.to, 'rgba(235, 184, 78, 0.92)', 'arrow-gold');
  }

  dom.overlayShapes.innerHTML = svgHtml;
}

function updateEvalDisplay(whiteScoreCp, whiteMateIn = null) {
  let whitePct = 50;
  let label = '0.0';

  if (whiteMateIn != null) {
    if (whiteMateIn === 0) {
      whitePct = whiteScoreCp >= 0 ? 100 : 0;
      label = whiteScoreCp >= 0 ? '1-0' : '0-1';
    } else if (whiteMateIn > 0) {
      whitePct = 97;
      label = `M${whiteMateIn}`;
    } else {
      whitePct = 3;
      label = `M${Math.abs(whiteMateIn)}`;
    }
  } else {
    const pawns = (whiteScoreCp || 0) / 100;
    whitePct = 50 + 46 * (2 / (1 + Math.exp(-0.34 * pawns)) - 1);
    whitePct = Math.max(4, Math.min(96, whitePct));
    const sign = pawns > 0.04 ? '+' : '';
    label = `${sign}${pawns.toFixed(1)}`;
  }

  dom.evalFill.style.height = `${whitePct.toFixed(1)}%`;
  dom.evalLabel.textContent = label;
  dom.evalBar.classList.toggle('black-winning', whitePct < 48);
}

function renderPlayerBars() {
  const mat = game.getMaterialAndCaptures();
  const topColor = boardFlipped ? WHITE : BLACK;
  const bottomColor = -topColor;

  populateSingleBar(topColor, {
    avatar: dom.topAvatar,
    name: dom.topName,
    rating: dom.topRating,
    captures: dom.topCaptures,
    advantage: dom.topAdvantage,
  }, mat);

  populateSingleBar(bottomColor, {
    avatar: dom.bottomAvatar,
    name: dom.bottomName,
    rating: dom.bottomRating,
    captures: dom.bottomCaptures,
    advantage: dom.bottomAdvantage,
  }, mat);

  renderClocksOnly();
}

function populateSingleBar(sideColor, els, mat) {
  if (activeMode === 'multiplayer') {
    if (mpSubMode === 'local') {
      const pName = sideColor === WHITE
        ? (dom.localWhiteName.value || 'Player 1').trim()
        : (dom.localBlackName.value || 'Player 2').trim();
      els.avatar.textContent = sideColor === WHITE ? 'P1' : 'P2';
      els.avatar.className = `player-avatar ${sideColor === WHITE ? 'human' : 'opp'}`;
      els.name.textContent = pName;
      els.rating.textContent = sideColor === WHITE ? '(White)' : '(Black)';
    } else if (onlineRoom) {
      const seat = sideColor === WHITE ? onlineRoom.players.white : onlineRoom.players.black;
      const isMe =
        (sideColor === WHITE && onlineRoom.role === 'white') ||
        (sideColor === BLACK && onlineRoom.role === 'black');
      els.avatar.textContent = isMe ? 'YOU' : sideColor === WHITE ? '♔' : '♚';
      els.avatar.className = `player-avatar ${isMe ? 'human' : 'opp'}`;
      els.name.textContent = seat ? seat.name : 'Waiting for player...';
      els.rating.textContent = sideColor === WHITE ? '(White)' : '(Black)';
    } else {
      els.avatar.textContent = sideColor === WHITE ? '♔' : '♚';
      els.avatar.className = 'player-avatar opp';
      els.name.textContent = sideColor === WHITE ? 'White Seat' : 'Black Seat';
      els.rating.textContent = '';
    }
  } else if (activeMode === 'learn') {
    const isHuman = sideColor === humanColor;
    els.avatar.textContent = isHuman ? 'YOU' : '🎓';
    els.avatar.className = `player-avatar ${isHuman ? 'human' : 'opp'}`;
    els.name.textContent = isHuman ? 'Student' : 'Chess Teacher';
    els.rating.textContent = isHuman ? '(Academy)' : '(Demonstration)';
    els.captures.innerHTML = '';
    els.advantage.classList.add('hidden');
    return;
  } else if (activeMode === 'puzzle') {
    const isHuman = sideColor === humanColor;
    els.avatar.textContent = isHuman ? 'YOU' : '⚡';
    els.avatar.className = `player-avatar ${isHuman ? 'human' : 'opp'}`;
    els.name.textContent = isHuman ? 'Solver' : 'Tactical Puzzle';
    els.rating.textContent = isHuman
      ? `(${humanColor === WHITE ? 'White' : 'Black'})`
      : currentPuzzle ? `(${currentPuzzle.rating})` : '';
    els.captures.innerHTML = '';
    els.advantage.classList.add('hidden');
    return;
  } else {
    const isHuman = sideColor === humanColor;
    if (isHuman) {
      els.avatar.textContent = 'YOU';
      els.avatar.className = 'player-avatar human';
      els.name.textContent = 'You';
      els.rating.textContent = sideColor === WHITE ? '(White)' : '(Black)';
    } else {
      els.avatar.textContent = currentLevel.monogram;
      els.avatar.className = 'player-avatar opp';
      els.name.textContent = currentLevel.name;
      els.rating.textContent = `(${currentLevel.elo})`;
    }
  }

  const capturedList = sideColor === WHITE ? mat.capturedByWhite : mat.capturedByBlack;
  const capturedSign = sideColor === WHITE ? -1 : 1;
  els.captures.innerHTML = capturedList
    .map((pieceType) => `<span class="captured-piece-icon">${getPieceSvg(capturedSign * pieceType)}</span>`)
    .join('');

  const adv = sideColor === WHITE ? mat.whiteAdvantage : -mat.whiteAdvantage;
  if (adv > 0) {
    els.advantage.textContent = `+${adv}`;
    els.advantage.classList.remove('hidden');
  } else {
    els.advantage.classList.add('hidden');
  }
}

function renderClocksOnly() {
  const topColor = boardFlipped ? WHITE : BLACK;
  const bottomColor = -topColor;

  if (activeMode === 'multiplayer') {
    if (mpSubMode === 'local') {
      if (!localTimeConfig.enabled) {
        dom.topClock.textContent = '∞';
        dom.topClock.className = 'chess-clock untimed';
        dom.bottomClock.textContent = '∞';
        dom.bottomClock.className = 'chess-clock untimed';
        return;
      }
      const updateLoc = (el, col) => {
        const ms = col === WHITE ? localWhiteMs : localBlackMs;
        el.textContent = formatClockMs(ms);
        const isAct = !localMatchOver && game.history.length > 0 && getLatestTurn() === col;
        el.className = `chess-clock${isAct ? ' active' : ''}${ms <= 20000 ? ' low-time' : ''}`;
      };
      updateLoc(dom.topClock, topColor);
      updateLoc(dom.bottomClock, bottomColor);
      return;
    }

    // Online Room Clocks
    if (!onlineRoom || !onlineRoom.timeEnabled) {
      dom.topClock.textContent = '∞';
      dom.topClock.className = 'chess-clock untimed';
      dom.bottomClock.textContent = '∞';
      dom.bottomClock.className = 'chess-clock untimed';
      return;
    }
    const drift =
      onlineRoom.status === 'playing' && onlineRoom.uciMoves.length > 0
        ? Math.max(0, performance.now() - onlineLastSyncPerf)
        : 0;
    const activeTurn = onlineRoom.uciMoves.length % 2 === 0 ? WHITE : BLACK;
    const wLive = activeTurn === WHITE ? Math.max(0, onlineWhiteMs - drift) : onlineWhiteMs;
    const bLive = activeTurn === BLACK ? Math.max(0, onlineBlackMs - drift) : onlineBlackMs;

    const updateOnl = (el, col) => {
      const ms = col === WHITE ? wLive : bLive;
      el.textContent = formatClockMs(ms);
      const isAct = onlineRoom.status === 'playing' && onlineRoom.uciMoves.length > 0 && activeTurn === col;
      el.className = `chess-clock${isAct ? ' active' : ''}${ms <= 20000 ? ' low-time' : ''}`;
    };
    updateOnl(dom.topClock, topColor);
    updateOnl(dom.bottomClock, bottomColor);
    return;
  }

  if (activeMode === 'puzzle') {
    dom.topClock.textContent = '—';
    dom.topClock.className = 'chess-clock untimed';
    if (puzzleSubMode === 'rush') {
      dom.bottomClock.textContent = formatClockMs(puzzleTimeMs);
      dom.bottomClock.className = `chess-clock active${puzzleTimeMs <= 20000 ? ' low-time' : ''}`;
    } else {
      dom.bottomClock.textContent = '∞';
      dom.bottomClock.className = 'chess-clock untimed';
    }
    return;
  }

  if (activeMode === 'learn' || !timeConfig.enabled) {
    dom.topClock.textContent = '∞';
    dom.topClock.className = 'chess-clock untimed';
    dom.bottomClock.textContent = '∞';
    dom.bottomClock.className = 'chess-clock untimed';
    return;
  }

  updatePlayClockEl(dom.topClock, topColor);
  updatePlayClockEl(dom.bottomClock, bottomColor);
}

function updatePlayClockEl(clockEl, sideColor) {
  const ms = sideColor === WHITE ? whiteTimeMs : blackTimeMs;
  clockEl.textContent = formatClockMs(ms);
  const isActive = !matchOver && game.history.length > 0 && getLatestTurn() === sideColor;
  const isLow = ms <= 20000;
  clockEl.className = `chess-clock${isActive ? ' active' : ''}${isLow ? ' low-time' : ''}`;
}

function renderMoveListInto(containerEl) {
  if (game.history.length === 0) {
    containerEl.innerHTML =
      activeMode === 'multiplayer'
        ? `<div class="empty-moves">Waiting for opening move...</div>`
        : `<div class="empty-moves">Make a move on the board (click or drag), or toggle <strong>Teacher</strong> in the top bar for live threat alerts &amp; move coaching.</div>`;
    return;
  }

  const rows = [];
  for (let i = 0; i < game.history.length; i++) {
    const rec = game.history[i];
    const plyNumber = i + 1;
    if (rec.color === WHITE || rows.length === 0) {
      rows.push({
        moveNum: rec.moveNumber,
        white: rec.color === WHITE ? { san: rec.san, ply: plyNumber } : null,
        black: rec.color === BLACK ? { san: rec.san, ply: plyNumber } : null,
      });
    } else {
      rows[rows.length - 1].black = { san: rec.san, ply: plyNumber };
    }
  }

  containerEl.innerHTML = rows
    .map((r) => {
      const wCell = r.white
        ? `<div class="move-cell${game.viewIndex === r.white.ply ? ' active' : ''}" data-ply="${r.white.ply}">${r.white.san}</div>`
        : `<div class="move-cell">...</div>`;
      const bCell = r.black
        ? `<div class="move-cell${game.viewIndex === r.black.ply ? ' active' : ''}" data-ply="${r.black.ply}">${r.black.san}</div>`
        : `<div></div>`;
      return `<div class="move-row"><span class="move-num">${r.moveNum}.</span>${wCell}${bCell}</div>`;
    })
    .join('');

  const activeCell = containerEl.querySelector('.move-cell.active');
  if (activeCell) {
    activeCell.scrollIntoView({ block: 'nearest' });
  }
}

function renderStatusAndControls() {
  const viewingPast = !game.isViewingLatest();
  dom.historyNotice.classList.toggle('hidden', !viewingPast);

  if (matchOver && matchEndInfo) {
    dom.statusIndicator.className = 'status-indicator over';
    const { resultForHuman, reason } = matchEndInfo;
    if (resultForHuman === 'win') {
      dom.statusText.textContent = `Match Complete · You Won (${reason})`;
    } else if (resultForHuman === 'loss') {
      dom.statusText.textContent = `Match Complete · ${currentLevel.name} Won (${reason})`;
    } else {
      dom.statusText.textContent = `Match Drawn (${reason})`;
    }
  } else if (aiThinking) {
    dom.statusIndicator.className = `status-indicator ${game.turn === BLACK ? 'black' : 'white'}`;
    dom.statusText.textContent = `${currentLevel.name} is thinking...`;
  } else {
    const inCheck = game.inCheck(game.turn);
    const sideWord = game.turn === WHITE ? 'White' : 'Black';
    const turnOwner = game.turn === humanColor ? 'Your turn' : `${currentLevel.name}'s turn`;
    dom.statusIndicator.className = `status-indicator ${inCheck ? 'check' : game.turn === BLACK ? 'black' : 'white'}`;
    dom.statusText.textContent = inCheck
      ? `Check! · ${sideWord} to move (${turnOwner})`
      : `${sideWord} to move · ${turnOwner}`;
  }

  dom.btnFirst.disabled = game.viewIndex === 0;
  dom.btnPrev.disabled = game.viewIndex === 0;
  dom.btnNext.disabled = game.viewIndex >= game.history.length;
  dom.btnLast.disabled = game.viewIndex >= game.history.length;

  dom.btnHint.disabled = matchOver || aiThinking || !game.isViewingLatest() || game.turn !== humanColor;
  dom.btnUndo.disabled = game.history.length === 0;
  dom.resignLabel.textContent = matchOver ? 'Rematch' : 'Resign';
}

// ==================== BOARD INTERACTION & MOVE DISPATCH ====================
function getControllableColor() {
  if (activeMode === 'multiplayer') {
    if (mpSubMode === 'local') return localMatchOver ? 0 : game.turn;
    if (!onlineRoom || onlineRoom.status !== 'playing') return 0;
    if (onlineRoom.role === 'white') return WHITE;
    if (onlineRoom.role === 'black') return BLACK;
    return 0; // Spectators cannot move pieces
  }
  return humanColor;
}

function canInteractWithBoard() {
  const cColor = getControllableColor();
  if (cColor === 0 || game.turn !== cColor) return false;
  if (activeMode === 'play') {
    return !matchOver && !aiThinking && game.isViewingLatest();
  }
  if (activeMode === 'multiplayer') {
    return game.isViewingLatest();
  }
  if (activeMode === 'learn') {
    return !lessonBusy;
  }
  if (activeMode === 'puzzle') {
    return !puzzleOver && !puzzleBusy;
  }
  return false;
}

function dispatchHumanMove(moveInput, skipSlideForMover = false) {
  if (activeMode === 'play') return executePlayModeMove(moveInput, skipSlideForMover);
  if (activeMode === 'multiplayer') {
    return mpSubMode === 'local'
      ? handleLocalPassAndPlayMove(moveInput, skipSlideForMover)
      : handleOnlinePlayerMove(moveInput, skipSlideForMover);
  }
  if (activeMode === 'learn') return handleAcademyMove(moveInput, skipSlideForMover);
  if (activeMode === 'puzzle') return handlePuzzleMove(moveInput, skipSlideForMover);
  return false;
}

function findMatchingLegalMovesForTarget(targetSq) {
  return legalMovesFromSelected.filter((m) => {
    if (m.isCastle) {
      return (m.to === targetSq && targetSq !== m.from) || m.castleRookFrom === targetSq;
    }
    return m.to === targetSq;
  });
}

function openPromotionPicker(fromSq, toSq) {
  pendingPromotion = { from: fromSq, to: toSq };
  const moverSign = getControllableColor() || game.turn;
  const toVis = sqToVis(toSq);
  const visCol = toVis & 7;
  const visRow = toVis >> 3;

  dom.promoPopover.style.left = `${visCol * 12.5}%`;
  if (visRow === 0) {
    dom.promoPopover.style.top = '0';
    dom.promoPopover.style.bottom = 'auto';
  } else {
    dom.promoPopover.style.bottom = '0';
    dom.promoPopover.style.top = 'auto';
  }

  const options = [QUEEN, KNIGHT, ROOK, BISHOP];
  dom.promoPopover.innerHTML = options
    .map(
      (pieceType) => `
      <button type="button" class="promo-option" data-promo="${pieceType}" title="Promote to ${PIECE_NAMES[pieceType]}">
        ${getPieceSvg(moverSign * pieceType)}
      </button>
    `
    )
    .join('');

  dom.promoPopover.querySelectorAll('.promo-option').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const promoPiece = Number(btn.dataset.promo);
      if (pendingPromotion) {
        dispatchHumanMove({
          from: pendingPromotion.from,
          to: pendingPromotion.to,
          promotion: promoPiece,
        });
      }
    });
  });

  dom.promoPopover.classList.remove('hidden');
}

function closePromotionPicker() {
  pendingPromotion = null;
  dom.promoPopover.classList.add('hidden');
}

function bindBoardEvents() {
  dom.board.addEventListener('contextmenu', (e) => e.preventDefault());

  dom.board.addEventListener('pointerdown', (e) => {
    if (pendingPromotion) {
      closePromotionPicker();
      return;
    }

    const sq = clientPointToSq(e.clientX, e.clientY);
    if (sq < 0) return;

    if (e.button === 2) {
      rightDragStartSq = sq;
      return;
    }
    if (e.button !== 0) return;

    if (userArrows.length > 0 || userRings.size > 0) {
      userArrows = [];
      userRings.clear();
      renderOverlay();
    }

    if (!canInteractWithBoard()) return;

    const matchingMoves = selectedSq >= 0 ? findMatchingLegalMovesForTarget(sq) : [];
    if (selectedSq >= 0 && matchingMoves.length > 0) {
      if (matchingMoves.some((m) => m.isPromotion)) {
        openPromotionPicker(selectedSq, sq);
      } else {
        dispatchHumanMove(matchingMoves[0].raw, false);
      }
      return;
    }

    const piece = game.board[sq];
    const cColor = getControllableColor();
    if (piece !== EMPTY && cColor !== 0 && piece * cColor > 0) {
      const wasAlreadySelected = selectedSq === sq;
      selectedSq = sq;
      legalMovesFromSelected = game.getLegalMovesFrom(sq);
      renderBoard();

      dragState = {
        sq,
        piece,
        startX: e.clientX,
        startY: e.clientY,
        active: false,
        wasAlreadySelected,
        hoverSq: sq,
      };
      dom.board.setPointerCapture(e.pointerId);
    } else {
      selectedSq = -1;
      legalMovesFromSelected = [];
      renderBoard();
    }
  });

  dom.board.addEventListener('pointermove', (e) => {
    if (!dragState) return;
    const dist = Math.hypot(e.clientX - dragState.startX, e.clientY - dragState.startY);

    if (!dragState.active && dist > 5) {
      dragState.active = true;
      const cellPx = (dom.board.clientWidth || 560) / 8;
      dom.dragGhost.style.width = `${cellPx * 0.94}px`;
      dom.dragGhost.style.height = `${cellPx * 0.94}px`;
      dom.dragGhost.innerHTML = getPieceSvg(dragState.piece);
      dom.dragGhost.classList.remove('hidden');
      renderBoard();
    }

    if (dragState.active) {
      dom.dragGhost.style.left = `${e.clientX}px`;
      dom.dragGhost.style.top = `${e.clientY}px`;

      const hoverSq = clientPointToSq(e.clientX, e.clientY);
      if (hoverSq !== dragState.hoverSq) {
        if (dragState.hoverSq >= 0) {
          squareEls[sqToVis(dragState.hoverSq)].classList.remove('drag-target');
        }
        dragState.hoverSq = hoverSq;
        if (hoverSq >= 0 && findMatchingLegalMovesForTarget(hoverSq).length > 0) {
          squareEls[sqToVis(hoverSq)].classList.add('drag-target');
        }
      }
    }
  });

  dom.board.addEventListener('pointerup', (e) => {
    if (e.button === 2 && rightDragStartSq >= 0) {
      const endSq = clientPointToSq(e.clientX, e.clientY);
      if (endSq >= 0) {
        if (endSq === rightDragStartSq) {
          if (userRings.has(endSq)) userRings.delete(endSq);
          else userRings.add(endSq);
        } else {
          const existingIdx = userArrows.findIndex(
            (a) => a.from === rightDragStartSq && a.to === endSq
          );
          if (existingIdx >= 0) userArrows.splice(existingIdx, 1);
          else userArrows.push({ from: rightDragStartSq, to: endSq });
        }
        renderOverlay();
      }
      rightDragStartSq = -1;
      return;
    }

    if (!dragState) return;
    const finishedDrag = dragState;
    dragState = null;
    dom.dragGhost.classList.add('hidden');
    if (finishedDrag.hoverSq >= 0) {
      squareEls[sqToVis(finishedDrag.hoverSq)].classList.remove('drag-target');
    }

    const dropSq = clientPointToSq(e.clientX, e.clientY);
    if (finishedDrag.active) {
      const matchingMoves = dropSq >= 0 ? findMatchingLegalMovesForTarget(dropSq) : [];
      if (dropSq >= 0 && matchingMoves.length > 0) {
        if (matchingMoves.some((m) => m.isPromotion)) {
          renderBoard();
          openPromotionPicker(finishedDrag.sq, dropSq);
        } else {
          dispatchHumanMove(matchingMoves[0].raw, true);
        }
      } else {
        renderBoard();
      }
    } else if (finishedDrag.wasAlreadySelected && dropSq === finishedDrag.sq) {
      selectedSq = -1;
      legalMovesFromSelected = [];
      renderBoard();
    }
  });
}

// ==================== CONTROLS, MODALS & HOTKEYS ====================
function handleTakeback() {
  if (activeMode !== 'play' || game.history.length === 0) return;

  activeSearchId++;
  aiThinking = false;
  closePromotionPicker();
  selectedSq = -1;
  legalMovesFromSelected = [];
  activeHint = null;
  dom.hintBox.classList.add('hidden');
  dom.teacherFeedbackBox.classList.add('hidden');

  if (matchOver) {
    matchOver = false;
    matchEndInfo = null;
    startClockLoop();
  }

  game.goToMove(game.history.length);
  game.undo();
  if (game.history.length > 0 && game.turn !== humanColor) {
    game.undo();
  }
  evalByPly = evalByPly.slice(0, game.history.length + 1);

  setTelemetry(false, 'Takeback applied');
  audio.playMove();
  renderAll();
  postEvalRequestForPly(game.history.length);

  if (game.turn !== humanColor && !matchOver) {
    triggerAiMove();
  }
}

function handleHintRequest() {
  if (activeMode !== 'play' || matchOver || aiThinking || !game.isViewingLatest() || game.turn !== humanColor) return;
  const reqId = ++activeHintId;
  const uciMoves = game.history.map((m) => m.uci);
  setTelemetry(true, 'Coach analyzing best move...');
  aiWorker.postMessage({
    type: 'hint',
    id: reqId,
    initialFen: game.initialFen,
    uciMoves,
  });
}

function navigateHistory(targetIdx) {
  if (activeMode !== 'play' && activeMode !== 'multiplayer') return;
  closePromotionPicker();
  selectedSq = -1;
  legalMovesFromSelected = [];
  const prevIdx = game.viewIndex;
  const nextIdx = game.goToMove(targetIdx);
  if (nextIdx !== prevIdx) {
    const animMove = nextIdx === prevIdx + 1 ? game.history[nextIdx - 1] : null;
    audio.playMove();
    if (activeMode === 'play') {
      const cachedCp = evalByPly[nextIdx];
      if (cachedCp !== undefined) updateEvalDisplay(cachedCp, null);
    }
    renderAll(animMove);
  }
}

function openNewGameModal() {
  draftLevelId = currentLevel.id;
  draftVariant = currentVariant || 'standard';
  draftColorPref = appState.lastColorPref || 'white';
  draftTimeKey = appState.lastTimeControl || 'none';
  dom.modalTeacherCheckbox.checked = Boolean(appState.teacherCoachEnabled);
  dom.customFenError.classList.add('hidden');

  renderModalLevelCards();
  syncSegmentedControl(dom.variantSelector, 'variant', draftVariant);
  syncSegmentedControl(dom.colorSelector, 'color', draftColorPref);
  syncSegmentedControl(dom.timeSelector, 'time', draftTimeKey);
  dom.newGameModal.classList.remove('hidden');
}

function renderModalLevelCards() {
  dom.modalLevelGrid.innerHTML = AI_LEVELS.map((lvl) => {
    const st = appState.stats[lvl.id] || { w: 0, d: 0, l: 0 };
    return `
      <button type="button" class="level-card-btn${lvl.id === draftLevelId ? ' selected' : ''}" data-level="${lvl.id}">
        <div class="lc-top">
          <span class="lc-badge" style="color:${lvl.accent}">LVL ${lvl.id}</span>
          <span class="lc-elo">${lvl.elo} ELO ${st.w > 0 ? '★' : ''}</span>
        </div>
        <div class="lc-name">${lvl.name}</div>
        <div class="lc-tier">${lvl.tier}</div>
      </button>
    `;
  }).join('');

  dom.modalLevelGrid.querySelectorAll('.level-card-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      draftLevelId = Number(btn.dataset.level);
      renderModalLevelCards();
    });
  });
}

function syncSegmentedControl(container, dataAttr, activeVal) {
  container.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset[dataAttr] === activeVal);
  });
}

function openFenPgnModal() {
  dom.exportFenInput.value = game.toFen();
  dom.importFenInput.value = '';
  dom.importFenError.classList.add('hidden');
  dom.exportPgnTextarea.value = generateCurrentPgn();
  dom.fenPgnModal.classList.remove('hidden');
}

function generateCurrentPgn() {
  if (activeMode === 'multiplayer') {
    if (mpSubMode === 'local') {
      return game.toPgn({
        Event: 'Atelier Local Pass & Play',
        White: (dom.localWhiteName.value || 'Player 1').trim(),
        Black: (dom.localBlackName.value || 'Player 2').trim(),
        Result: localEndInfo ? localEndInfo.resultPgn : undefined,
      });
    }
    if (onlineRoom) {
      return game.toPgn({
        Event: `Atelier Online Room ${onlineRoom.code}`,
        White: onlineRoom.players.white ? onlineRoom.players.white.name : 'White',
        Black: onlineRoom.players.black ? onlineRoom.players.black.name : 'Black',
        Result: onlineRoom.result ? onlineRoom.result.resultPgn : undefined,
        TimeControl: onlineRoom.timeEnabled ? onlineRoom.timeKey : '-',
      });
    }
  }

  const whiteName = humanColor === WHITE ? 'Player' : `${currentLevel.name} (Lvl ${currentLevel.id} · ${currentLevel.elo})`;
  const blackName = humanColor === BLACK ? 'Player' : `${currentLevel.name} (Lvl ${currentLevel.id} · ${currentLevel.elo})`;
  return game.toPgn({
    White: whiteName,
    Black: blackName,
    Result: matchEndInfo ? matchEndInfo.resultPgn : undefined,
    TimeControl: timeConfig.enabled ? timeConfig.key : '-',
  });
}

function bindUiControls() {
  dom.modeSwitcher.addEventListener('click', (e) => {
    const tab = e.target.closest('.mode-tab[data-mode]');
    if (!tab || tab.dataset.mode === activeMode) return;
    switchMode(tab.dataset.mode);
  });

  document.querySelectorAll('.theme-swatch').forEach((btn) => {
    btn.addEventListener('click', () => {
      appState.theme = btn.dataset.theme;
      saveAppState(appState);
      applyPreferences();
    });
  });

  dom.btnToggleTeacher.addEventListener('click', () => {
    appState.teacherCoachEnabled = !appState.teacherCoachEnabled;
    saveAppState(appState);
    applyPreferences();
    if (!appState.teacherCoachEnabled) {
      dom.teacherFeedbackBox.classList.add('hidden');
    }
    renderOverlay();
    showToast(
      appState.teacherCoachEnabled
        ? 'Teacher Coach ON — threat radar & move grading active'
        : 'Teacher Coach OFF'
    );
  });

  dom.btnTfRetry.addEventListener('click', handleTakeback);

  dom.btnToggleEval.addEventListener('click', () => {
    appState.evalEnabled = !appState.evalEnabled;
    saveAppState(appState);
    applyPreferences();
    if (appState.evalEnabled) postEvalRequestForPly(game.viewIndex);
  });

  dom.btnToggleSound.addEventListener('click', () => {
    appState.muted = !appState.muted;
    saveAppState(appState);
    applyPreferences();
  });

  dom.btnFenPgn.addEventListener('click', openFenPgnModal);
  dom.btnNewGame.addEventListener('click', openNewGameModal);

  // Move list & Interactive Eval Graph scrubbing
  [dom.moveList, dom.mpMoveList].forEach((listEl) => {
    listEl.addEventListener('click', (e) => {
      const cell = e.target.closest('.move-cell[data-ply]');
      if (!cell) return;
      navigateHistory(Number(cell.dataset.ply));
    });
  });

  dom.liveEvalGraph.addEventListener('click', (e) => {
    if (evalByPly.length <= 1) return;
    const rect = dom.liveEvalGraph.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetPly = Math.round(ratio * Math.min(game.history.length, evalByPly.length - 1));
    navigateHistory(targetPly);
  });

  dom.btnFirst.addEventListener('click', () => navigateHistory(0));
  dom.btnPrev.addEventListener('click', () => navigateHistory(game.viewIndex - 1));
  dom.btnNext.addEventListener('click', () => navigateHistory(game.viewIndex + 1));
  dom.btnLast.addEventListener('click', () => navigateHistory(game.history.length));
  dom.btnJumpLatest.addEventListener('click', () => navigateHistory(game.history.length));

  dom.btnHint.addEventListener('click', handleHintRequest);
  dom.btnUndo.addEventListener('click', handleTakeback);
  dom.btnFlip.addEventListener('click', () => {
    boardFlipped = !boardFlipped;
    closePromotionPicker();
    renderAll();
  });

  dom.btnResign.addEventListener('click', () => {
    if (matchOver) {
      startNewMatch({
        levelId: currentLevel.id,
        variant: currentVariant,
        colorPref: appState.lastColorPref,
        timeKey: appState.lastTimeControl,
      });
      return;
    }
    const aiColor = -humanColor;
    audio.playGameOverNeutral();
    concludeMatch({
      outcome: aiColor === WHITE ? 'white' : 'black',
      reason: 'resignation',
      winnerColor: aiColor,
      resultPgn: aiColor === WHITE ? '1-0' : '0-1',
    });
  });

  // ==================== MULTIPLAYER CONTROLS ====================
  dom.mpSubmodeSwitcher.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-mpsub]');
    if (!btn || btn.dataset.mpsub === mpSubMode) return;
    switchMpSubMode(btn.dataset.mpsub);
  });

  dom.mpLobbyVariant.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-mpvar]');
    if (!btn) return;
    mpLobbyVariant = btn.dataset.mpvar;
    syncSegmentedControl(dom.mpLobbyVariant, 'mpvar', mpLobbyVariant);
  });

  dom.mpLobbyTime.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-mptime]');
    if (!btn) return;
    mpLobbyTimeKey = btn.dataset.mptime;
    syncSegmentedControl(dom.mpLobbyTime, 'mptime', mpLobbyTimeKey);
  });

  dom.btnMpQuickmatch.addEventListener('click', startQuickMatchSearch);
  dom.btnMpCancelQueue.addEventListener('click', () => stopOnlineRoomTimers(true));
  dom.btnMpCreate.addEventListener('click', createOnlineRoom);

  dom.btnMpJoin.addEventListener('click', () => {
    joinOnlineRoomByCode(dom.mpJoinCodeInput.value);
  });
  dom.mpJoinCodeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') joinOnlineRoomByCode(dom.mpJoinCodeInput.value);
  });

  dom.btnMpCopyLink.addEventListener('click', async () => {
    if (!onlineRoom) return;
    await navigator.clipboard.writeText(buildRoomInviteUrl(onlineRoom.code));
    showToast(`Invite link copied for Room ${onlineRoom.code}!`);
  });

  dom.btnMpLeave.addEventListener('click', leaveOnlineRoom);

  dom.mpEmojiBar.addEventListener('click', async (e) => {
    const btn = e.target.closest('.emoji-btn[data-emoji]');
    if (!btn || !onlineRoom) return;
    const emoji = btn.dataset.emoji;
    try {
      const res = await callMpApi({
        action: 'react',
        code: onlineRoom.code,
        playerName: getDisplayName(),
        emoji,
      });
      if (res.ok && res.room) renderOnlineChatAndReactions(res.room);
    } catch {
      // ignore transient error
    }
  });

  dom.mpChatForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!onlineRoom) return;
    const text = dom.mpChatInput.value.trim();
    if (!text) return;
    dom.mpChatInput.value = '';
    try {
      const res = await callMpApi({
        action: 'chat',
        code: onlineRoom.code,
        playerName: getDisplayName(),
        text,
      });
      if (res.ok && res.room) renderOnlineChatAndReactions(res.room);
    } catch (err) {
      showToast(`Chat error: ${err.message}`);
    }
  });

  // Local Pass & Play Controls
  dom.localVariantSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-locvar]');
    if (!btn) return;
    localVariant = btn.dataset.locvar;
    syncSegmentedControl(dom.localVariantSelector, 'locvar', localVariant);
  });

  dom.localTimeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-loctime]');
    if (!btn) return;
    localTimeKey = btn.dataset.loctime;
    syncSegmentedControl(dom.localTimeSelector, 'loctime', localTimeKey);
  });

  [dom.localWhiteName, dom.localBlackName].forEach((inp) => {
    inp.addEventListener('input', () => {
      if (activeMode === 'multiplayer' && mpSubMode === 'local') {
        renderPlayerBars();
        renderMultiplayerPanels();
      }
    });
  });

  dom.btnLocalStart.addEventListener('click', () => startLocalPassAndPlay(false));
  dom.btnLocalSwap.addEventListener('click', () => startLocalPassAndPlay(true));

  // Right Rail Multiplayer Scrubber & Actions
  dom.btnMpFirst.addEventListener('click', () => navigateHistory(0));
  dom.btnMpPrev.addEventListener('click', () => navigateHistory(game.viewIndex - 1));
  dom.btnMpNext.addEventListener('click', () => navigateHistory(game.viewIndex + 1));
  dom.btnMpLast.addEventListener('click', () => navigateHistory(game.history.length));
  dom.btnMpJumpLatest.addEventListener('click', () => navigateHistory(game.history.length));

  dom.btnMpFlip.addEventListener('click', () => {
    boardFlipped = !boardFlipped;
    closePromotionPicker();
    renderAll();
  });

  dom.btnMpDraw.addEventListener('click', async () => {
    if (mpSubMode === 'local') {
      if (localMatchOver) return;
      localMatchOver = true;
      localEndInfo = { outcome: 'draw', reason: 'agreement', resultPgn: '1/2-1/2' };
      audio.playGameOverNeutral();
      renderAll();
      return;
    }
    if (!onlineRoom || onlineRoom.status !== 'playing') return;
    try {
      const res = await callMpApi({
        action: 'offerDraw',
        code: onlineRoom.code,
        playerName: getDisplayName(),
      });
      if (res.ok && res.room) syncOnlineRoomState(res.room);
    } catch (err) {
      showToast(err.message);
    }
  });

  dom.btnMpOfferAccept.addEventListener('click', async () => {
    if (!onlineRoom) return;
    try {
      if (onlineRoom.status === 'playing' && onlineRoom.drawOfferBy) {
        const res = await callMpApi({
          action: 'respondDraw',
          code: onlineRoom.code,
          playerName: getDisplayName(),
          accept: true,
        });
        if (res.ok && res.room) syncOnlineRoomState(res.room);
      } else if (onlineRoom.status === 'finished') {
        const res = await callMpApi({
          action: 'rematch',
          code: onlineRoom.code,
          playerName: getDisplayName(),
        });
        if (res.ok && res.room) syncOnlineRoomState(res.room);
      }
    } catch (err) {
      showToast(err.message);
    }
  });

  dom.btnMpOfferDecline.addEventListener('click', async () => {
    if (!onlineRoom || onlineRoom.status !== 'playing') return;
    try {
      const res = await callMpApi({
        action: 'respondDraw',
        code: onlineRoom.code,
        playerName: getDisplayName(),
        accept: false,
      });
      if (res.ok && res.room) syncOnlineRoomState(res.room);
    } catch (err) {
      showToast(err.message);
    }
  });

  dom.btnMpSecondary.addEventListener('click', async () => {
    if (mpSubMode === 'local') {
      if (game.history.length === 0) return;
      clearTimeout(localAutoFlipTimer);
      localMatchOver = false;
      localEndInfo = null;
      game.goToMove(game.history.length);
      game.undo();
      if (dom.localAutoflipCheckbox.checked) {
        boardFlipped = game.turn === BLACK;
      }
      audio.playMove();
      renderAll();
      return;
    }
    await navigator.clipboard.writeText(generateCurrentPgn());
    showToast('Match PGN copied to clipboard');
  });

  dom.btnMpResign.addEventListener('click', async () => {
    if (mpSubMode === 'local') {
      if (localMatchOver) {
        startLocalPassAndPlay(true);
        return;
      }
      const winner = game.turn === WHITE ? 'black' : 'white';
      localMatchOver = true;
      localEndInfo = {
        outcome: winner,
        reason: 'resignation',
        resultPgn: winner === 'white' ? '1-0' : '0-1',
      };
      audio.playGameOverNeutral();
      renderAll();
      return;
    }
    if (!onlineRoom) return;
    try {
      const action = onlineRoom.status === 'finished' ? 'rematch' : 'resign';
      const res = await callMpApi({
        action,
        code: onlineRoom.code,
        playerName: getDisplayName(),
      });
      if (res.ok && res.room) syncOnlineRoomState(res.room);
    } catch (err) {
      showToast(err.message);
    }
  });

  // ==================== ACADEMY & PUZZLE CONTROLS ====================
  dom.btnLessonShow.addEventListener('click', () => {
    showLessonGuide = true;
    audio.playHint();
    renderOverlay();
  });

  dom.btnLessonReset.addEventListener('click', () => {
    startAcademyLesson(lessonIndex, lessonStepIndex);
  });

  dom.btnLessonPrev.addEventListener('click', () => {
    if (lessonIndex > 0) startAcademyLesson(lessonIndex - 1, 0);
  });

  dom.btnLessonNext.addEventListener('click', () => {
    if (lessonIndex + 1 < ACADEMY_LESSONS.length) startAcademyLesson(lessonIndex + 1, 0);
  });

  dom.btnPracticeWithTeacher.addEventListener('click', () => {
    appState.teacherCoachEnabled = true;
    currentLevel = getLevelById(1);
    currentVariant = 'standard';
    saveAppState(appState);
    switchMode('play');
    showToast('Guided Practice started vs Pip with Teacher Coach enabled!');
  });

  dom.puzzleModeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-puzzlemode]');
    if (!btn || btn.dataset.puzzlemode === puzzleSubMode) return;
    startPuzzleRush(btn.dataset.puzzlemode);
  });

  dom.btnPuzzleHint.addEventListener('click', () => {
    if (!currentPuzzle || puzzleOver) return;
    const expectedUci = currentPuzzle.solution[puzzleSolIdx];
    if (expectedUci) {
      puzzleHintSq = algebraicToSq(expectedUci.slice(0, 2));
      audio.playHint();
      renderOverlay();
    }
  });

  dom.btnPuzzleRestart.addEventListener('click', () => {
    startPuzzleRush(puzzleSubMode);
  });

  // ==================== MODALS & GLOBAL HOTKEYS ====================
  dom.variantSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-variant]');
    if (!btn) return;
    draftVariant = btn.dataset.variant;
    syncSegmentedControl(dom.variantSelector, 'variant', draftVariant);
  });

  dom.colorSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-color]');
    if (!btn) return;
    draftColorPref = btn.dataset.color;
    syncSegmentedControl(dom.colorSelector, 'color', draftColorPref);
  });

  dom.timeSelector.addEventListener('click', (e) => {
    const btn = e.target.closest('.seg-btn[data-time]');
    if (!btn) return;
    draftTimeKey = btn.dataset.time;
    syncSegmentedControl(dom.timeSelector, 'time', draftTimeKey);
  });

  document.querySelectorAll('.preset-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      dom.customFenInput.value = chip.dataset.fen || '';
      dom.customFenError.classList.add('hidden');
    });
  });

  const closeNewGame = () => dom.newGameModal.classList.add('hidden');
  dom.btnCloseNewGame.addEventListener('click', closeNewGame);
  dom.btnCancelNewGame.addEventListener('click', closeNewGame);

  dom.btnStartMatch.addEventListener('click', () => {
    const customFen = dom.customFenInput.value.trim();
    if (customFen) {
      try {
        new ChessGame(customFen);
      } catch (err) {
        dom.customFenError.textContent = err.message;
        dom.customFenError.classList.remove('hidden');
        return;
      }
    }
    appState.teacherCoachEnabled = dom.modalTeacherCheckbox.checked;
    saveAppState(appState);
    dom.newGameModal.classList.add('hidden');
    if (activeMode !== 'play') {
      currentLevel = getLevelById(draftLevelId);
      currentVariant = draftVariant;
      appState.lastColorPref = draftColorPref;
      appState.lastTimeControl = draftTimeKey;
      switchMode('play');
      return;
    }
    applyPreferences();
    startNewMatch({
      levelId: draftLevelId,
      variant: draftVariant,
      colorPref: draftColorPref,
      timeKey: draftTimeKey,
      customFen,
    });
  });

  dom.btnGoInspect.addEventListener('click', () => {
    dom.gameoverModal.classList.add('hidden');
  });

  dom.btnGoCopyPgn.addEventListener('click', async () => {
    await navigator.clipboard.writeText(generateCurrentPgn());
    showToast('PGN copied to clipboard');
  });

  dom.btnGoRematch.addEventListener('click', () => {
    startNewMatch({
      levelId: currentLevel.id,
      variant: currentVariant,
      colorPref: appState.lastColorPref,
      timeKey: appState.lastTimeControl,
    });
  });

  dom.btnGoNextLevel.addEventListener('click', () => {
    const nextId = Math.min(AI_LEVELS.length, currentLevel.id + 1);
    startNewMatch({
      levelId: nextId,
      variant: currentVariant,
      colorPref: appState.lastColorPref,
      timeKey: appState.lastTimeControl,
    });
  });

  dom.btnCloseFenPgn.addEventListener('click', () => dom.fenPgnModal.classList.add('hidden'));

  dom.btnCopyFen.addEventListener('click', async () => {
    await navigator.clipboard.writeText(dom.exportFenInput.value);
    showToast('FEN copied to clipboard');
  });

  dom.btnLoadFen.addEventListener('click', () => {
    const fen = dom.importFenInput.value.trim();
    if (!fen) return;
    try {
      const probe = new ChessGame(fen);
      dom.fenPgnModal.classList.add('hidden');
      if (activeMode !== 'play') switchMode('play');
      startNewMatch({
        levelId: currentLevel.id,
        variant: probe.chess960 ? 'chess960' : 'standard',
        colorPref: probe.turn === BLACK ? 'black' : 'white',
        timeKey: appState.lastTimeControl,
        customFen: fen,
      });
      showToast('Custom FEN position loaded');
    } catch (err) {
      dom.importFenError.textContent = err.message;
      dom.importFenError.classList.remove('hidden');
    }
  });

  dom.btnCopyPgn.addEventListener('click', async () => {
    await navigator.clipboard.writeText(dom.exportPgnTextarea.value);
    showToast('PGN copied to clipboard');
  });

  dom.btnDownloadPgn.addEventListener('click', () => {
    const blob = new Blob([dom.exportPgnTextarea.value], { type: 'application/x-chess-pgn' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atelier-chess-${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  });

  [dom.newGameModal, dom.gameoverModal, dom.fenPgnModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.add('hidden');
    });
  });

  window.addEventListener('keydown', (e) => {
    if (document.documentElement.dataset.activeGame !== 'chess') return;
    if (e.target.matches('input, textarea')) return;

    if (e.key === 'Escape') {
      closePromotionPicker();
      dom.newGameModal.classList.add('hidden');
      dom.gameoverModal.classList.add('hidden');
      dom.fenPgnModal.classList.add('hidden');
      return;
    }

    const modalOpen =
      !dom.newGameModal.classList.contains('hidden') ||
      !dom.fenPgnModal.classList.contains('hidden');
    if (modalOpen) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      navigateHistory(game.viewIndex - 1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      navigateHistory(game.viewIndex + 1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      navigateHistory(0);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      navigateHistory(game.history.length);
    } else if (e.key.toLowerCase() === 'f' && !e.metaKey && !e.ctrlKey) {
      boardFlipped = !boardFlipped;
      closePromotionPicker();
      renderAll();
    } else if (e.key.toLowerCase() === 'h' && !e.metaKey && !e.ctrlKey && activeMode === 'play') {
      handleHintRequest();
    } else if (e.key.toLowerCase() === 'z' && activeMode === 'play') {
      e.preventDefault();
      handleTakeback();
    } else if (e.key.toLowerCase() === 'm' && !e.metaKey && !e.ctrlKey) {
      appState.muted = !appState.muted;
      saveAppState(appState);
      applyPreferences();
      showToast(appState.muted ? 'Sound muted' : 'Sound enabled');
    } else if (e.key.toLowerCase() === 'n' && !e.metaKey && !e.ctrlKey && activeMode === 'play') {
      openNewGameModal();
    }
  });
}

// ==================== BOOTSTRAP ====================
initBoardGrid();
applyPreferences();
bindBoardEvents();
bindUiControls();

const initialRoomParam = new URLSearchParams(window.location.search).get('room');
if (initialRoomParam) {
  switchMode('multiplayer', { joinRoomCode: initialRoomParam });
} else {
  startNewMatch({
    levelId: appState.lastLevelId || 2,
    variant: appState.lastVariant || 'standard',
    colorPref: 'white',
    timeKey: appState.lastTimeControl || 'none',
  });
}
