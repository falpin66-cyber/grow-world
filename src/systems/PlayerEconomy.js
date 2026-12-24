const PREFIX = 'grow-world-player-economy-v1:';
const MAX_BALANCE = 2_000_000_000;

function normalizePlayerId(value) {
  const id = String(value ?? '').trim().toLowerCase();
  if (!id || id.length > 80 || /[\\u0000-\\u001f\\u007f]/.test(id)) {
    throw new TypeError('Player economy key is invalid.');
  }
  return id;
}

function normalizeBalance(value, fallback = 0) {
  const balance = Number(value);
  if (Number.isSafeInteger(balance) && balance >= 0 && balance <= MAX_BALANCE) return balance;
  const safeFallback = Number(fallback);
  return Number.isSafeInteger(safeFallback) && safeFallback >= 0 && safeFallback <= MAX_BALANCE
    ? safeFallback : 0;
}

export function playerEconomyStorageKey(playerId) {
  return PREFIX + encodeURIComponent(normalizePlayerId(playerId));
}

export function loadPlayerGems(storage, playerId, firstLoginGrant = 0) {
  const id = normalizePlayerId(playerId);
  const key = PREFIX + encodeURIComponent(id);
  const initial = normalizeBalance(firstLoginGrant, 0);
  try {
    const raw = JSON.parse(storage.getItem(key) || 'null');
    if (!raw || raw.schemaVersion !== 1 || raw.playerId !== id) {
      const wallet = { schemaVersion: 1, playerId: id, gems: initial, updatedAt: Date.now() };
      storage.setItem(key, JSON.stringify(wallet));
      return initial;
    }
    return normalizeBalance(raw.gems, 0);
  } catch {
    return 0;
  }
}

export function savePlayerGems(storage, playerId, gems) {
  const id = normalizePlayerId(playerId);
  const balance = Number(gems);
  if (!Number.isSafeInteger(balance) || balance < 0 || balance > MAX_BALANCE) {
    throw new RangeError('Gem balance is invalid.');
  }
  storage.setItem(PREFIX + encodeURIComponent(id), JSON.stringify({
    schemaVersion: 1, playerId: id, gems: balance, updatedAt: Date.now()
  }));
  return balance;
}

export function purchaseShopItem(wallet, price, quantity = 1) {
  const balance = Number(wallet);
  const cost = Number(price), count = Number(quantity);
  if (!Number.isSafeInteger(balance) || balance < 0 || balance > MAX_BALANCE ||
      !Number.isSafeInteger(cost) || cost <= 0 ||
      !Number.isSafeInteger(count) || count <= 0) throw new RangeError('Invalid shop purchase.');
  const total = cost * count;
  if (!Number.isSafeInteger(total) || total > MAX_BALANCE) throw new RangeError('Purchase total is too large.');
  if (balance < total) throw new Error('Not enough Gems.');
  return Object.freeze({ balance: balance - total, total });
}
