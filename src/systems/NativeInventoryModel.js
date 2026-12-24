/**
 * Native-reference inventory primitives for GROW WORLD.
 *
 * OSGT-QOL Android exposes the client entity path ToolSelectMenu/Tool0... and
 * the PlayerItems quick-slot APIs. This module models only that verified
 * quick-slot boundary; it does not pretend to reproduce the proprietary
 * inventory window layout or its hidden item-selection rules.
 */
export const CPP_DEFAULT_QUICK_SLOT_COUNT = 4;
export const CPP_TOOL_ENTITY_PREFIX = 'Tool';

export function createNativeInventoryState(slotCount = CPP_DEFAULT_QUICK_SLOT_COUNT, items = {}) {
  const count = Math.max(CPP_DEFAULT_QUICK_SLOT_COUNT, Math.trunc(Number(slotCount) || CPP_DEFAULT_QUICK_SLOT_COUNT));
  return {
    slotCount: count,
    selectedSlot: 0,
    quickSlots: Array.from({ length: count }, () => null),
    itemCounts: { ...items }
  };
}

export function nativeToolEntityName(slotIndex) {
  if (!Number.isInteger(slotIndex) || slotIndex < 0) throw new RangeError('Indeks Tool harus bilangan bulat non-negatif.');
  return CPP_TOOL_ENTITY_PREFIX + slotIndex;
}

export function normalizeNativeQuickSlots(state) {
  if (!state || !Array.isArray(state.quickSlots)) throw new TypeError('State quick-slot tidak valid.');
  const count = Math.max(CPP_DEFAULT_QUICK_SLOT_COUNT, Math.trunc(Number(state.slotCount) || state.quickSlots.length));
  const quickSlots = Array.from({ length: count }, (_, index) => state.quickSlots[index] ?? null);
  const selectedSlot = Math.min(count - 1, Math.max(0, Math.trunc(Number(state.selectedSlot) || 0)));
  return { ...state, slotCount: count, selectedSlot, quickSlots, itemCounts: { ...(state.itemCounts || {}) } };
}

export function selectNativeQuickSlot(state, slotIndex) {
  const next = normalizeNativeQuickSlots(state);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= next.slotCount) {
    throw new RangeError('Slot quick-tool berada di luar batas.');
  }
  next.selectedSlot = slotIndex;
  return next;
}

export function assignNativeQuickSlot(state, itemId, slotIndex = state?.selectedSlot ?? 0) {
  const next = normalizeNativeQuickSlots(state);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= next.slotCount) {
    throw new RangeError('Slot quick-tool berada di luar batas.');
  }
  if (itemId !== null && (typeof itemId !== 'string' || itemId.length === 0)) {
    throw new TypeError('ID item harus string non-kosong atau null.');
  }
  next.quickSlots[slotIndex] = itemId;
  next.selectedSlot = slotIndex;
  return next;
}

export function consumeNativeQuickSlotItem(state, slotIndex = state?.selectedSlot ?? 0, amount = 1) {
  const next = normalizeNativeQuickSlots(state);
  if (!Number.isInteger(slotIndex) || slotIndex < 0 || slotIndex >= next.slotCount) {
    throw new RangeError('Slot quick-tool berada di luar batas.');
  }
  const itemId = next.quickSlots[slotIndex];
  const count = Math.max(1, Math.trunc(Number(amount) || 1));
  if (!itemId || !Number.isFinite(Number(next.itemCounts[itemId]))) return next;
  const remaining = Math.max(0, Number(next.itemCounts[itemId]) - count);
  next.itemCounts[itemId] = remaining;
  if (remaining === 0) next.quickSlots = next.quickSlots.map(id => id === itemId ? null : id);
  return next;
}
