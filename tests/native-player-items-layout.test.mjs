import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPP_PLAYER_ITEMS_CLOTHING_CACHE_COUNT,
  CPP_PLAYER_ITEMS_QUICK_SLOT_COUNT,
  createNativePlayerItemsState,
  normalizeNativeInventoryItem,
  normalizeNativePlayerItemsState
} from '../src/systems/NativePlayerItemsLayout.js';

test('PlayerItems defaults match fixed C++ array lengths', () => {
  const state = createNativePlayerItemsState();
  assert.equal(state.m_quickSlots.length, CPP_PLAYER_ITEMS_QUICK_SLOT_COUNT);
  assert.equal(state.m_clothingCache.length, CPP_PLAYER_ITEMS_CLOTHING_CACHE_COUNT);
  assert.deepEqual(state.m_quickSlots, [0, 0, 0, 0]);
  assert.deepEqual(state.m_items, []);
  assert.deepEqual(state.m_FilterItems, []);
});

test('InventoryItem preserves signed-short ID and byte count/flags', () => {
  assert.deepEqual(normalizeNativeInventoryItem({ m_itemID: 32767, m_count: 255, m_flags: 3 }), {
    m_itemID: 32767, m_count: 255, m_flags: 3
  });
  assert.equal(normalizeNativeInventoryItem({ m_itemID: -1 }).m_itemID, -1);
});

test('PlayerItems preserves ordered inventory and filter entries', () => {
  const state = normalizeNativePlayerItemsState({
    m_version: 2,
    m_items: [{ m_itemID: 10, m_count: 25, m_flags: 1 }, { m_itemID: 11, m_count: 4, m_flags: 0 }],
    m_quickSlots: [10, 11],
    m_FilterItems: [{ m_itemID: 11, m_count: 1, m_flags: 2 }],
    m_backpackSize: 200,
    m_IsDirty: true,
    m_DungeonItemCount: 7
  });
  assert.deepEqual(state.m_quickSlots, [10, 11, 0, 0]);
  assert.deepEqual(state.m_items.map(item => item.m_itemID), [10, 11]);
  assert.equal(state.m_items[0].m_count, 25);
  assert.equal(state.m_FilterItems[0].m_flags, 2);
  assert.equal(state.m_backpackSize, 200);
  assert.equal(state.m_IsDirty, true);
  assert.equal(state.m_DungeonItemCount, 7);
});

test('native short and byte fields reject out-of-range values', () => {
  assert.throws(() => normalizeNativeInventoryItem({ m_itemID: 32768 }), RangeError);
  assert.throws(() => normalizeNativeInventoryItem({ m_count: 256 }), RangeError);
  assert.throws(() => normalizeNativeInventoryItem({ m_flags: -1 }), RangeError);
  assert.throws(() => normalizeNativePlayerItemsState({ m_version: 256 }), RangeError);
});

test('normalization always returns four quick slots and nine clothing entries', () => {
  const state = normalizeNativePlayerItemsState({ m_quickSlots: [5, 6, 7, 8, 9], m_clothingCache: [1] });
  assert.deepEqual(state.m_quickSlots, [5, 6, 7, 8]);
  assert.equal(state.m_clothingCache.length, 9);
  assert.equal(state.m_clothingCache[0], 1);
  assert.equal(state.m_clothingCache[8], 0);
});
