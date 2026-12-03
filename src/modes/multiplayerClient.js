// Client helper for Atelier Chess Online Multiplayer (/api/mp) & XSS-safe formatting.

const TAB_ID_KEY = 'atelier_mp_tab_player_id';

export function getTabPlayerId() {
  try {
    let id = sessionStorage.getItem(TAB_ID_KEY);
    if (!id) {
      id = 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
      sessionStorage.setItem(TAB_ID_KEY, id);
    }
    return id;
  } catch {
    return 'p_' + Math.random().toString(36).slice(2, 11);
  }
}

export async function callMpApi(payload) {
  const res = await fetch('/api/mp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      playerId: getTabPlayerId(),
      ...payload,
    }),
  });

  if (!res.ok) {
    throw new Error(`Network error (${res.status})`);
  }
  return await res.json();
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildRoomInviteUrl(code) {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  return url.toString();
}
