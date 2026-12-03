// Persistent career stats, academy progress, puzzle high scores, and preferences in localStorage.

const STORAGE_KEY = 'atelier_chess_state_v2';

function createDefaultState() {
  return {
    theme: 'walnut',
    evalEnabled: true,
    teacherCoachEnabled: false,
    muted: false,
    lastLevelId: 2,
    lastColorPref: 'white',
    lastTimeControl: 'none',
    lastVariant: 'standard',
    playerName: '',
    completedLessons: [],
    puzzleBestRush: 0,
    puzzleBestZen: 0,
    stats: {
      1: { w: 0, d: 0, l: 0 },
      2: { w: 0, d: 0, l: 0 },
      3: { w: 0, d: 0, l: 0 },
      4: { w: 0, d: 0, l: 0 },
      5: { w: 0, d: 0, l: 0 },
      6: { w: 0, d: 0, l: 0 },
    },
  };
}

export function loadAppState() {
  const defaults = createDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('atelier_chess_state_v1');
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      ...defaults,
      ...parsed,
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      stats: {
        ...defaults.stats,
        ...(parsed.stats || {}),
      },
    };
  } catch {
    return defaults;
  }
}

export function saveAppState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in restricted browsing
  }
}

export function recordMatchOutcome(state, levelId, resultForHuman) {
  if (!state.stats[levelId]) {
    state.stats[levelId] = { w: 0, d: 0, l: 0 };
  }
  if (resultForHuman === 'win') state.stats[levelId].w++;
  else if (resultForHuman === 'draw') state.stats[levelId].d++;
  else if (resultForHuman === 'loss') state.stats[levelId].l++;
  saveAppState(state);
}

export function markLessonCompleted(state, lessonId) {
  if (!state.completedLessons.includes(lessonId)) {
    state.completedLessons.push(lessonId);
    saveAppState(state);
  }
}
