import { createTileLockState, createWorldLockState } from './WorldLock.js';
import { createVendingMachineState } from './VendingMachine.js';
import { normalizeDroppedItems } from './DroppedItems.js';

const WORLD_NAME_PATTERN = /^[A-Z0-9_]{1,18}$/;

export function normalizeWorldName(value) {
  const name = String(value ?? 'START').trim().toUpperCase().slice(0, 18);
  if (!WORLD_NAME_PATTERN.test(name)) throw new TypeError('Nama world pada save tidak valid.');
  return name;
}

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function normalizeLockMap(value) {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new TypeError('Data Tile Lock tidak valid.');
  const entries = Object.entries(value);
  if (entries.length > 2000) throw new RangeError('Jumlah Tile Lock pada save melebihi batas.');
  const result = {};
  for (const [key, raw] of entries) {
    if (!/^\d{1,3}:\d{1,3}$/.test(key) || !isRecord(raw)) continue;
    const lock = createTileLockState(raw);
    if (key !== lock.x + ':' + lock.y) continue;
    result[key] = lock;
  }
  return result;
}

function normalizeVendingMap(value) {
  if (value === undefined || value === null) return {};
  if (!isRecord(value)) throw new TypeError('Data Vending Machine tidak valid.');
  const entries = Object.entries(value);
  if (entries.length > 2000) throw new RangeError('Jumlah Vending Machine pada save melebihi batas.');
  const result = {};
  for (const [key, raw] of entries) {
    if (!/^\d{1,3}:\d{1,3}$/.test(key)) continue;
    result[key] = createVendingMachineState(raw);
  }
  return result;
}

function normalizeBlockDamage(value) {
  if (value === undefined || value === null) return [];
  if (!Array.isArray(value)) throw new TypeError('Data damage block tidak valid.');
  return value.filter(entry =>
    Array.isArray(entry) && entry.length === 2 &&
    typeof entry[0] === 'string' && /^(fg|bg):\d{1,3}:\d{1,3}$/.test(entry[0]) &&
    Number.isInteger(entry[1]) && entry[1] >= 1 && entry[1] <= 3
  ).slice(0, 6000);
}

export function createWorldSaveEnvelope(input = {}) {
  const worldName = normalizeWorldName(input.worldName);
  if (!isRecord(input.worldDocument) || normalizeWorldName(input.worldDocument.name) !== worldName) {
    throw new TypeError('Dokumen save tidak cocok dengan world aktif.');
  }
  const lockState = input.worldLockState ? createWorldLockState(input.worldLockState) : null;
  const tileLockStates = normalizeLockMap(input.tileLockStates);
  const vendingMachines = normalizeVendingMap(input.vendingMachines);
  const blockDamage = normalizeBlockDamage(input.blockDamage);
  const droppedItems = normalizeDroppedItems(input.droppedItems);
  return {
    schemaVersion: 2,
    worldName,
    worldDocument: input.worldDocument,
    worldLockedBy: input.worldLockedBy ?? null,
    worldLockState: lockState,
    tileLockStates,
    vendingMachines,
    droppedItems,
    blockDamage
  };
}

export function validateWorldSaveEnvelope(raw, expectedWorldName) {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw)) throw new TypeError('Format save world tidak valid.');
  const expected = normalizeWorldName(expectedWorldName);
  if (raw.worldName !== undefined && normalizeWorldName(raw.worldName) !== expected) {
    throw new Error('Save world tidak cocok dengan world yang sedang dibuka.');
  }
  if (raw.worldDocument) {
    if (!isRecord(raw.worldDocument) || normalizeWorldName(raw.worldDocument.name) !== expected) {
      throw new Error('Dokumen save berasal dari world yang berbeda.');
    }
  }
  const tileLockStates = normalizeLockMap(raw.tileLockStates);
  const vendingMachines = normalizeVendingMap(raw.vendingMachines);
  const blockDamage = normalizeBlockDamage(raw.blockDamage);
  const droppedItems = normalizeDroppedItems(raw.droppedItems);
  return {
    ...raw,
    worldLockState: raw.worldLockState ? createWorldLockState(raw.worldLockState) : null,
    schemaVersion: raw.schemaVersion ?? 1,
    worldName: expected,
    tileLockStates,
    vendingMachines,
    droppedItems,
    blockDamage
  };
}
