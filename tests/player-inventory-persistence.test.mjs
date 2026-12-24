import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlayerInventory, savePlayerInventory, playerInventoryStorageKey, normalizePlayerInventory } from '../src/systems/PlayerInventoryPersistence.js';

function memoryStorage() {
  const values = new Map();
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value))
  };
}

test('saves and restores inventory separately for each player', () => {
  const storage = memoryStorage();
  savePlayerInventory(storage, 'Alice', { dirt: 14, world_lock: 3 });
  savePlayerInventory(storage, 'Bob', { grass: 8 });
  assert.deepEqual(loadPlayerInventory(storage, 'Alice'), { dirt: 14, world_lock: 3 });
  assert.deepEqual(loadPlayerInventory(storage, 'Bob'), { grass: 8 });
});

test('uses starter inventory only when no valid save exists', () => {
  const storage = memoryStorage();
  const starter = { fist: 1, dirt: 50 };
  assert.deepEqual(loadPlayerInventory(storage, 'Alice', starter), starter);
  savePlayerInventory(storage, 'Alice', { dirt: 4 });
  assert.deepEqual(loadPlayerInventory(storage, 'Alice', starter), { dirt: 4 });
});

test('filters invalid counts and dangerous object keys', () => {
  assert.deepEqual(normalizePlayerInventory({
    dirt: 4, negative: -1, fractional: 1.5, huge: Number.MAX_SAFE_INTEGER,
    __proto__: 99, zero: 0
  }), { dirt: 4 });
});

test('rejects invalid player identifiers for storage isolation', () => {
  assert.throws(() => playerInventoryStorageKey('../shared'), /invalid/);
});

test('falls back safely when stored JSON is malformed', () => {
  const storage = { getItem: () => '{bad json' };
  assert.deepEqual(loadPlayerInventory(storage, 'Alice', { fist: 1 }), { fist: 1 });
});
