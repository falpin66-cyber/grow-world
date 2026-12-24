const MAX_DROPS = 500;
const MAX_STACK = 2_000_000_000;
const WORLD_PIXEL_LIMIT = 100_000;

function validItemId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 100 &&
    !['__proto__', 'constructor', 'prototype'].includes(value);
}

function normalizeDrop(raw, index = 0) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (!validItemId(raw.itemId)) return null;
  const quantity = Number(raw.quantity);
  const x = Number(raw.x), y = Number(raw.y);
  const vx = Number(raw.vx ?? 0), vy = Number(raw.vy ?? 0);
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_STACK) return null;
  if (![x,y,vx,vy].every(Number.isFinite) || Math.abs(x) > WORLD_PIXEL_LIMIT || Math.abs(y) > WORLD_PIXEL_LIMIT) return null;
  return {
    id: typeof raw.id === 'string' && raw.id.length <= 80 ? raw.id : 'drop-' + index,
    itemId: raw.itemId, quantity, x, y,
    vx: Math.max(-4, Math.min(4, vx)),
    vy: Math.max(-12, Math.min(12, vy)),
    age: Math.max(0, Math.min(86400, Number.isFinite(Number(raw.age)) ? Number(raw.age) : 0)),
    pickupDelay: Math.max(0, Math.min(300, Math.trunc(Number(raw.pickupDelay) || 0)))
  };
}

export function normalizeDroppedItems(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new TypeError('Data dropped item tidak valid.');
  return raw.slice(0, MAX_DROPS).map(normalizeDrop).filter(Boolean);
}

export function createDroppedItem({ itemId, quantity = 1, x, y, vx = 0, vy = -2, pickupDelay = 0, id } = {}) {
  const drop = normalizeDrop({ itemId, quantity, x, y, vx, vy, pickupDelay, id: id ?? 'drop-' + Date.now() });
  if (!drop) throw new TypeError('Data item yang dijatuhkan tidak valid.');
  return drop;
}

export function addDroppedItem(items, input) {
  const list = normalizeDroppedItems(items);
  const drop = createDroppedItem(input);
  const merge = list.find(entry => entry.itemId === drop.itemId &&
    Math.hypot(entry.x-drop.x, entry.y-drop.y) <= 12 &&
    entry.quantity + drop.quantity <= MAX_STACK);
  if (merge) merge.quantity += drop.quantity;
  else {
    if (list.length >= MAX_DROPS) throw new RangeError('World sudah memiliki terlalu banyak item jatuh.');
    list.push(drop);
  }
  return list;
}

export function stepDroppedItems(items, { gravity = 0.35, maxY = WORLD_PIXEL_LIMIT, isSolid = () => false } = {}) {
  return normalizeDroppedItems(items).map(drop => {
    drop.pickupDelay = Math.max(0, drop.pickupDelay - 1);
    const nextY = Math.min(maxY, drop.y + drop.vy);
    if (drop.vy >= 0 && isSolid(drop.x, nextY + 5)) {
      drop.vy = 0;
      drop.vx *= 0.72;
    } else {
      drop.y = nextY;
      drop.vy = Math.min(8, drop.vy + gravity);
      drop.x += drop.vx;
      drop.vx *= 0.96;
    }
    drop.age = Math.min(86400, drop.age + 1/60);
    return drop;
  });
}

export function collectNearbyDroppedItems(items, x, y, radius = 24) {
  const remaining = [];
  const collected = [];
  for (const drop of normalizeDroppedItems(items)) {
    if (drop.pickupDelay <= 0 && Math.hypot(drop.x-x, drop.y-y) <= radius) collected.push(drop);
    else remaining.push(drop);
  }
  return { remaining, collected };
}
