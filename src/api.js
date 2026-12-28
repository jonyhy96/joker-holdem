// Lightweight client API & per-room seat storage (no login required)

const PLAYER_ID_KEY = 'joker_holdem_player_id';
const NICKNAME_KEY = 'joker_holdem_nickname';
const AVATAR_KEY = 'joker_holdem_avatar';
const SEAT_KEYS_KEY = 'joker_holdem_seat_keys';

export const PRESET_AVATARS = [
  '🃏',
  '👑',
  '😎',
  '🦊',
  '🐱',
  '🐶',
  '🐼',
  '🦁',
  '🐉',
  '🦄',
  '👻',
  '🎩',
  '💎',
  '🔥',
  '🍀',
  '🤠',
  '🧙',
  '🦈',
];

export function isImageAvatar(val) {
  return typeof val === 'string' && (val.startsWith('data:image/') || val.startsWith('https://'));
}

function randomId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `p_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `p_${Math.random().toString(36).slice(2, 12)}${Date.now().toString(36).slice(-4)}`;
}

export function getOrCreatePlayerId() {
  try {
    let id = localStorage.getItem(PLAYER_ID_KEY);
    if (!id || id.length < 8) {
      id = randomId();
      localStorage.setItem(PLAYER_ID_KEY, id);
    }
    return id;
  } catch {
    return randomId();
  }
}

export function getSavedNickname() {
  try {
    return localStorage.getItem(NICKNAME_KEY) || '';
  } catch {
    return '';
  }
}

export function saveNickname(name) {
  try {
    const clean = String(name || '').trim().slice(0, 20);
    if (clean) localStorage.setItem(NICKNAME_KEY, clean);
  } catch {
    // ignore storage errors
  }
}

export function getSavedAvatar() {
  try {
    return localStorage.getItem(AVATAR_KEY) || '';
  } catch {
    return '';
  }
}

export function saveAvatar(avatar) {
  try {
    const val = String(avatar || '').trim();
    if (val) {
      localStorage.setItem(AVATAR_KEY, val);
    } else {
      localStorage.removeItem(AVATAR_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function getSeatKeyForRoom(code) {
  try {
    const map = JSON.parse(localStorage.getItem(SEAT_KEYS_KEY) || '{}');
    return map[code] || '';
  } catch {
    return '';
  }
}

export function saveSeatKeyForRoom(code, seatKey) {
  try {
    const map = JSON.parse(localStorage.getItem(SEAT_KEYS_KEY) || '{}');
    map[code] = seatKey;
    localStorage.setItem(SEAT_KEYS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function clearSeatKeyForRoom(code) {
  try {
    const map = JSON.parse(localStorage.getItem(SEAT_KEYS_KEY) || '{}');
    delete map[code];
    localStorage.setItem(SEAT_KEYS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
  const res = await fetch(path, {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `请求失败 (${res.status})`);
  }
  return data;
}
