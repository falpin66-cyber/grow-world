const PREFIX = 'grow-world-player-inventory-v1:';
const MAX_STACK = 2_000_000_000;

function safePlayerKey(value) {
  const name = String(value ?? '').trim().toLowerCase();
  if (!name || name.length > 80 || name.split('').some(character => { const code = character.charCodeAt(0); return code < 32 || code === 127; })) {
    throw new TypeError('Player inventory key is invalid.');
  }
  return name;
}

export function playerInventoryStorageKey(playerId) {
  return PREFIX + encodeURIComponent(safePlayerKey(playerId));
}

export function normalizePlayerInventory(raw, fallback = {}) {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const result = {};
  for (const [id, value] of Object.entries(source)) {
    if (!id || id.length > 100 || id === '__proto__' || id === 'constructor') continue;
    const count = Number(value);
    if (!Number.isSafeInteger(count) || count < 0 || count > MAX_STACK) continue;
    if (count > 0) result[id] = count;
  }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return result;
  const seed = fallback && typeof fallback === 'object' && !Array.isArray(fallback) ? fallback : {};
  for (const [id, value] of Object.entries(seed)) {
    const count = Number(value);
    if (id && id.length <= 100 && Number.isSafeInteger(count) && count > 0 && count <= MAX_STACK) result[id] = count;
  }
  return result;
}

export function loadPlayerInventory(storage, playerId, fallback = {}) {
  try {
    const normalizedPlayerId = safePlayerKey(playerId);
    const key = PREFIX + encodeURIComponent(normalizedPlayerId);
    const raw = JSON.parse(storage.getItem(key) || 'null');
    if (!raw || raw.schemaVersion !== 1 || raw.playerId !== normalizedPlayerId) {
      return normalizePlayerInventory(null, fallback);
    }
    return normalizePlayerInventory(raw.items, fallback);
  } catch {
    return normalizePlayerInventory(null, fallback);
  }
}

export function savePlayerInventory(storage, playerId, inventory) {
  const normalized = normalizePlayerInventory(inventory);
  const key = playerInventoryStorageKey(playerId);
  storage.setItem(key, JSON.stringify({
    schemaVersion: 1,
    playerId: safePlayerKey(playerId),
    items: normalized,
    updatedAt: Date.now()
  }));
  return normalized;
}
