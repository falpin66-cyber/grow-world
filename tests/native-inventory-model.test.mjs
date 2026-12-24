import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPP_DEFAULT_QUICK_SLOT_COUNT, createNativeInventoryState, nativeToolEntityName,
  normalizeNativeQuickSlots, selectNativeQuickSlot, assignNativeQuickSlot, consumeNativeQuickSlotItem
} from '../src/systems/NativeInventoryModel.js';

test('native quick tool starts with four slots and Tool entity names', () => {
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

test('consuming the last stack clears every quick slot referencing that item', () => {
  const state = assignNativeQuickSlot(createNativeInventoryState(4, { dirt: 1 }), 'dirt', 0);
  const duplicate = assignNativeQuickSlot(state, 'dirt', 2);
  const next = consumeNativeQuickSlotItem(duplicate, 0);
  assert.equal(next.itemCounts.dirt, 0);
  assert.deepEqual(next.quickSlots, [null, null, null, null]);
});

test('invalid slot indexes are rejected', () => {
  assert.throws(() => selectNativeQuickSlot(createNativeInventoryState(), 4), RangeError);
});
