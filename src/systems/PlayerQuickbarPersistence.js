const PREFIX = 'grow-world-player-quickbar-v1:';
const SLOT_COUNT = 4;

function playerKey(value) {
  const id = String(value ?? '').trim().toLowerCase();
  if (!id || id.length > 80 || /[\\u0000-\\u001f\\u007f]/.test(id)) {
    throw new TypeError('Player quickbar key is invalid.');
  }
  return id;
}

function normalizeSlots(raw, fallback, inventory) {
  const source = Array.isArray(raw) ? raw : fallback;
  const counts = inventory && typeof inventory === 'object' && !Array.isArray(inventory) ? inventory : {};
  return Array.from({ length: SLOT_COUNT }, (_, index) => {
    const id = source?.[index];
    if (typeof id !== 'string' || !id || id.length > 100 ||
        ['__proto__', 'constructor', 'prototype'].includes(id)) return null;
    // Native hand tools are permanent quick actions; stack items must exist.
    if (id !== 'fist' && id !== 'wrench' && !(Number.isSafeInteger(Number(counts[id])) && Number(counts[id]) > 0)) return null;
    return id;
  });
}

function normalizeSelectedSlot(value) {
  const index = Number(value);
  return Number.isInteger(index) && index >= 0 && index < SLOT_COUNT ? index : 0;
}

export function playerQuickbarStorageKey(playerId) {
  return PREFIX + encodeURIComponent(playerKey(playerId));
}

export function normalizePlayerQuickbar(raw, fallbackSlots = [], fallbackSelectedSlot = 0, inventory = {}) {
  const data = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    quickSlots: normalizeSlots(data.quickSlots, fallbackSlots, inventory),
    selectedSlot: normalizeSelectedSlot(data.selectedSlot ?? fallbackSelectedSlot)
  };
}

export function loadPlayerQuickbar(storage, playerId, fallbackSlots = [], inventory = {}) {
  try {
    const id = playerKey(playerId);
    const raw = JSON.parse(storage.getItem(PREFIX + encodeURIComponent(id)) || 'null');
    if (!raw || raw.schemaVersion !== 1 || raw.playerId !== id) {
      return normalizePlayerQuickbar(null, fallbackSlots, 0, inventory);
    }
    return normalizePlayerQuickbar(raw, fallbackSlots, 0, inventory);
  } catch {
    return normalizePlayerQuickbar(null, fallbackSlots, 0, inventory);
  }
}

export function savePlayerQuickbar(storage, playerId, quickSlots, selectedSlot = 0, inventory = {}) {
  const id = playerKey(playerId);
  const state = normalizePlayerQuickbar({ quickSlots, selectedSlot }, [], 0, inventory);
  storage.setItem(PREFIX + encodeURIComponent(id), JSON.stringify({
    schemaVersion: 1,
    playerId: id,
    quickSlots: state.quickSlots,
    selectedSlot: state.selectedSlot,
    updatedAt: Date.now()
  }));
  return state;
}
