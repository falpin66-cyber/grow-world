/**
 * GROW WORLD — World Lock domain model
 *
 * Independent JavaScript implementation of lock concepts observed in
 * open-source Growtopia server projects. This module does not copy their
 * protocol/server code and is safe to use from the browser game.
 *
 * The game UI and persistence layer should call these pure functions.
 */

const DEFAULT_WORLD_SETTINGS = Object.freeze({
  isPublic: false,
  noMusic: false,
  tempo: 100,
  invisibleMusic: false,
  entryLevel: 1,
  timerSeconds: 0
});

const DEFAULT_TILE_SETTINGS = Object.freeze({
  areaPublic: false,
  ignoreEmptyAir: false,
  airOnly: false,
  buildingOnly: false,
  restrictAdmins: false
});

function asId(value) {
  return String(value ?? '').trim();
}

function uniqueIds(values = []) {
  return [...new Set(values.map(asId).filter(Boolean))];
}

function clampInteger(value, min, max, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.max(min, Math.min(max, Math.trunc(number)));
}

function actorCanAdmin(actor) {
  return actor?.role === 'admin' || actor?.isAdmin === true;
}

export function createWorldLockState(input = {}) {
  const ownerId = asId(input.ownerId);
  if (!ownerId) throw new TypeError('World Lock harus memiliki ownerId.');

  return {
    kind: 'world',
    ownerId,
    worldName: asId(input.worldName),
    settings: {
      ...DEFAULT_WORLD_SETTINGS,
      ...input.settings,
      entryLevel: clampInteger(input.settings?.entryLevel, 1, 125, 1),
      tempo: clampInteger(input.settings?.tempo, 0, 1000, 100),
      timerSeconds: clampInteger(input.settings?.timerSeconds, 0, 2147483647, 0)
    },
    access: uniqueIds(input.access),
    offers: uniqueIds(input.offers)
  };
}

export function createTileLockState(input = {}) {
  const ownerId = asId(input.ownerId);
  if (!ownerId) throw new TypeError('Tile Lock harus memiliki ownerId.');

  return {
    kind: 'tile',
    ownerId,
    itemId: input.itemId ?? null,
    x: Number.isInteger(input.x) ? input.x : 0,
    y: Number.isInteger(input.y) ? input.y : 0,
    settings: { ...DEFAULT_TILE_SETTINGS, ...input.settings },
    access: uniqueIds(input.access),
    offers: uniqueIds(input.offers)
  };
}

export function hasLockAccess(lock, actor) {
  const actorId = asId(actor?.id);
  if (!actorId || !lock) return false;
  return actorId === lock.ownerId ||
    actorCanAdmin(actor) ||
    lock.access.includes(actorId);
}

export function canManageLock(lock, actor) {
  return hasLockAccess(lock, actor);
}

export function canEnterWorld(lock, actor = {}) {
  if (!lock || lock.kind !== 'world') return false;
  if (hasLockAccess(lock, actor)) return true;

  const level = clampInteger(actor.level, 0, 125, 0);
  if (level < lock.settings.entryLevel) return false;
  return lock.settings.isPublic;
}

export function updateWorldLockSettings(lock, actor, patch = {}) {
  if (!lock || lock.kind !== 'world') {
    throw new TypeError('State World Lock tidak valid.');
  }
  if (!canManageLock(lock, actor)) {
    throw new Error('Tidak memiliki izin untuk mengubah World Lock.');
  }

  const next = structuredClone(lock);
  const allowed = ['isPublic', 'noMusic', 'invisibleMusic'];
  for (const key of allowed) {
    if (Object.hasOwn(patch, key)) next.settings[key] = Boolean(patch[key]);
  }
  if (Object.hasOwn(patch, 'entryLevel')) {
    next.settings.entryLevel = clampInteger(patch.entryLevel, 1, 125, next.settings.entryLevel);
  }
  if (Object.hasOwn(patch, 'tempo')) {
    next.settings.tempo = clampInteger(patch.tempo, 0, 1000, next.settings.tempo);
  }
  if (Object.hasOwn(patch, 'timerSeconds')) {
    next.settings.timerSeconds = clampInteger(patch.timerSeconds, 0, 2147483647, next.settings.timerSeconds);
  }
  return next;
}

export function updateTileLockSettings(lock, actor, patch = {}) {
  if (!lock || lock.kind !== 'tile') {
    throw new TypeError('State Tile Lock tidak valid.');
  }
  if (!canManageLock(lock, actor)) {
    throw new Error('Tidak memiliki izin untuk mengubah Tile Lock.');
  }

  const next = structuredClone(lock);
  for (const key of Object.keys(DEFAULT_TILE_SETTINGS)) {
    if (Object.hasOwn(patch, key)) next.settings[key] = Boolean(patch[key]);
  }
  return next;
}

export function offerLockAccess(lock, actor, targetId) {
  if (!canManageLock(lock, actor)) {
    throw new Error('Tidak memiliki izin untuk memberi akses.');
  }
  const id = asId(targetId);
  if (!id) throw new TypeError('Target akses tidak valid.');
  if (id === lock.ownerId || lock.access.includes(id)) return structuredClone(lock);

  const next = structuredClone(lock);
  if (!next.offers.includes(id)) next.offers.push(id);
  return next;
}

export function acceptLockAccess(lock, actor) {
  const id = asId(actor?.id);
  if (!id || !lock?.offers?.includes(id)) {
    throw new Error('Tidak ada tawaran akses untuk pemain ini.');
  }
  const next = structuredClone(lock);
  next.offers = next.offers.filter(value => value !== id);
  if (!next.access.includes(id)) next.access.push(id);
  return next;
}

export function revokeLockAccess(lock, actor, targetId) {
  const actorId = asId(actor?.id);
  const target = asId(targetId);
  if (!target) throw new TypeError('Target akses tidak valid.');

  const mayRevoke = actorId === lock?.ownerId ||
    actorCanAdmin(actor) ||
    (actorId === target && lock.access.includes(actorId));
  if (!mayRevoke) throw new Error('Tidak memiliki izin untuk mencabut akses.');

  const next = structuredClone(lock);
  next.access = next.access.filter(value => value !== target);
  next.offers = next.offers.filter(value => value !== target);
  return next;
}

export function canBuildInTileLock(lock, actor, tile = {}) {
  if (!lock || lock.kind !== 'tile') return true;

  const actorId = asId(actor?.id);
  if (actorId && actorId === lock.ownerId) return true;
  if (actorCanAdmin(actor) && lock.settings.restrictAdmins) return false;

  if (lock.settings.buildingOnly && actor?.canBuild !== true) return false;
  if (lock.settings.airOnly && tile.layer !== 'background') return false;

  if (actorCanAdmin(actor) || lock.access.includes(actorId)) return true;
  if (lock.settings.areaPublic) return true;
  if (lock.settings.ignoreEmptyAir && tile.isEmpty === true) return true;
  return false;
}

export const WorldLockDefaults = Object.freeze({
  world: DEFAULT_WORLD_SETTINGS,
  tile: DEFAULT_TILE_SETTINGS
});
