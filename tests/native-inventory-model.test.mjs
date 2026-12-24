import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPP_DEFAULT_QUICK_SLOT_COUNT, createNativeInventoryState, nativeToolEntityName,
  normalizeNativeQuickSlots, selectNativeQuickSlot, assignNativeQuickSlot,
  consumeNativeQuickSlotItem, removeNativeQuickSlots, fillBlankNativeQuickSlots,
  updateNativeQuickSlotsWithUsedItem
} from '../src/systems/NativeInventoryModel.js';

test('native quick tool starts with four empty slots and Tool entity names', () => {
  const state = createNativeInventoryState();
  assert.equal(state.slotCount, CPP_DEFAULT_QUICK_SLOT_COUNT);
  assert.deepEqual(state.quickSlots, [null, null, null, null]);
  assert.equal(nativeToolEntityName(0), 'Tool0');
  assert.equal(nativeToolEntityName(3), 'Tool3');
});

test('quick slot selection and assignment are immutable', () => {
  const initial = createNativeInventoryState();
  const assigned = assignNativeQuickSlot(initial, 'dirt', 2);
  const selected = selectNativeQuickSlot(assigned, 2);
  assert.equal(initial.quickSlots[2], null);
  assert.equal(selected.quickSlots[2], 'dirt');
  assert.equal(selected.selectedSlot, 2);
});

test('legacy or expanded quick slots normalize without losing items', () => {
  const state = normalizeNativeQuickSlots({ slotCount: 6, selectedSlot: 9, quickSlots: ['dirt', null, 'rock', null, 'lava'] });
  assert.equal(state.quickSlots.length, 6);
  assert.equal(state.selectedSlot, 5);
  assert.equal(state.quickSlots[4], 'lava');
  assert.equal(state.quickSlots[5], null);
});

test('removing an item clears matching slots but preserves fixed slot positions', () => {
  const state = assignNativeQuickSlot(assignNativeQuickSlot(createNativeInventoryState(), 'dirt', 0), 'dirt', 2);
  const next = removeNativeQuickSlots(state, 'dirt');
  assert.deepEqual(next.quickSlots, [null, null, null, null]);
  assert.equal(next.slotCount, 4);
});

test('blank quick slots fill only from available caller-ordered candidates', () => {
  const state = assignNativeQuickSlot(createNativeInventoryState(4, { dirt: 10, rock: 3 }), 'dirt', 0);
  const next = fillBlankNativeQuickSlots(state, ['missing', 'rock', 'dirt']);
  assert.deepEqual(next.quickSlots, ['dirt', 'rock', 'dirt', null]);
});

test('using the last item clears its quick slot without shifting other slots', () => {
  const state = assignNativeQuickSlot(createNativeInventoryState(4, { dirt: 1, rock: 2 }), 'dirt', 0);
  const next = consumeNativeQuickSlotItem(state, 0);
  assert.equal(next.itemCounts.dirt, 0);
  assert.deepEqual(next.quickSlots, [null, null, null, null]);
});

test('non-empty stack update keeps the assigned quick slot', () => {
  const state = assignNativeQuickSlot(createNativeInventoryState(4, { dirt: 4 }), 'dirt', 1);
  const next = updateNativeQuickSlotsWithUsedItem(state, 'dirt', 3);
  assert.equal(next.quickSlots[1], 'dirt');
  assert.equal(next.itemCounts.dirt, 3);
});

test('invalid slot indexes are rejected', () => {
  assert.throws(() => selectNativeQuickSlot(createNativeInventoryState(), 4), RangeError);
});
