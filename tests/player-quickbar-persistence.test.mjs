import test from 'node:test';
import assert from 'node:assert/strict';
import {
  loadPlayerQuickbar,
  normalizePlayerQuickbar,
  playerQuickbarStorageKey,
  savePlayerQuickbar
} from '../src/systems/PlayerQuickbarPersistence.js';

function memoryStorage() {
  const data = new Map();
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value))
  };
}

test('quickbar defaults to four slots and keeps native hand tools', () => {
  assert.deepEqual(normalizePlayerQuickbar(null, ['fist','wrench','dirt','cave_bg'], 0, { dirt: 4 }), {
    quickSlots: ['fist','wrench','dirt',null], selectedSlot: 0
  });
});

test('quickbar persists selected slot and item assignment per player', () => {
  const storage = memoryStorage();
  const inventory = { dirt: 12, grass: 5 };
  const saved = savePlayerQuickbar(storage, 'Player One', ['fist','grass','dirt',null], 2, inventory);
  assert.deepEqual(saved, { quickSlots: ['fist','grass','dirt',null], selectedSlot: 2 });
  assert.deepEqual(loadPlayerQuickbar(storage, 'PLAYER ONE', [], inventory), saved);
  assert.notDeepEqual(loadPlayerQuickbar(storage, 'another-player', ['fist','wrench'], inventory), saved);
});

test('missing stack items and unsafe slot values are cleared during restore', () => {
  const state = normalizePlayerQuickbar({
    quickSlots: ['fist','unknown','__proto__',42],
    selectedSlot: 99
  }, [], 0, {});
  assert.deepEqual(state, { quickSlots: ['fist',null,null,null], selectedSlot: 0 });
});

test('malformed or wrong-version storage falls back safely', () => {
  const storage = memoryStorage();
  storage.setItem(playerQuickbarStorageKey('p'), JSON.stringify({
    schemaVersion: 99, playerId: 'p', quickSlots: ['grass'], selectedSlot: 3
  }));
  assert.deepEqual(loadPlayerQuickbar(storage, 'p', ['fist','wrench','dirt','cave_bg'], { dirt: 2, cave_bg: 1 }), {
    quickSlots: ['fist','wrench','dirt','cave_bg'], selectedSlot: 0
  });
});

test('invalid player keys are rejected by direct persistence operations', () => {
  assert.throws(() => playerQuickbarStorageKey(''), TypeError);
  assert.throws(() => savePlayerQuickbar(memoryStorage(), 'p', [], 0, {}), TypeError);
});
