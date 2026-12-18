// Browser client helper for Atelier Monopoly Online Multiplayer (/api/mp-monopoly).

const TAB_ID_KEY = 'atelier_mono_mp_tab_player_id';

export function getMonoPlayerId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = 'mp_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return 'mp_' + Math.random().toString(36).slice(2, 11);
  }
}

export async function monoMpCall(payload) {
  const res = await fetch('/api/mp-monopoly', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerId: getMonoPlayerId(),
      ...payload,
    }),
  });

  if (!res.ok) {
    throw new Error(`Network error (${res.status})`);
  }
  return await res.json();
}

export function buildMonoInviteUrl(code) {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('monoRoom', code);
  url.hash = '#monopoly';
  return url.toString();
}
