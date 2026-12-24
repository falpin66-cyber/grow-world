/**
 * Native-reference inventory primitives for GROW WORLD.
 *
 * OSGT-QOL Android exposes ToolSelectMenu/ToolN and PlayerItems quick-slot
 * entry points. Their native implementations are hidden in the original
 * client binary, so this module provides explicit local semantics without
 * claiming to reproduce undisclosed native algorithms.
 */
export const CPP_DEFAULT_QUICK_SLOT_COUNT = 4;
export const CPP_TOOL_ENTITY_PREFIX = 'Tool';

function slotCountOf(value, fallback = CPP_DEFAULT_QUICK_SLOT_COUNT) {
  const count = Math.trunc(Number(value));
  return Math.max(CPP_DEFAULT_QUICK_SLOT_COUNT, Number.isFinite(count) && count > 0 ? count : fallback);
}

export function createNativeInventoryState(slotCount = CPP_DEFAULT_QUICK_SLOT_COUNT, items = {}) {
  const count = slotCountOf(slotCount);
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
  const count = slotCountOf(state.slotCount, state.quickSlots.length);
  const quickSlots = Array.from({ length: count }, (_, index) => {
    const id = state.quickSlots[index];
    return typeof id === 'string' && id.length ? id : null;
  });
  const selected = Math.trunc(Number(state.selectedSlot));
  const selectedSlot = Math.min(count - 1, Math.max(0, Number.isFinite(selected) ? selected : 0));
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

/** Local counterpart for the exposed PlayerItems::SetQuickSlotItem boundary. */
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

/** Local counterpart for PlayerItems::RemoveFromQuickSlots; clears every match. */
export function removeNativeQuickSlots(state, itemId) {
  const next = normalizeNativeQuickSlots(state);
  if (typeof itemId !== 'string' || !itemId) return next;
  next.quickSlots = next.quickSlots.map(id => id === itemId ? null : id);
  return next;
}

/**
 * Explicit fill policy for the exposed FillBlankQuickToolSlotsWithStuff hook.
 * Candidate ordering is supplied by the caller because the native selection
 * priority is not present in the public C++ hook source.
 */
export function fillBlankNativeQuickSlots(state, candidateItemIds = []) {
  const next = normalizeNativeQuickSlots(state);
  if (!Array.isArray(candidateItemIds)) throw new TypeError('Daftar kandidat item harus array.');
  let candidateIndex = 0;
  for (let slot = 0; slot < next.slotCount && candidateIndex < candidateItemIds.length; slot++) {
    if (next.quickSlots[slot] !== null) continue;
    while (candidateIndex < candidateItemIds.length) {
      const itemId = candidateItemIds[candidateIndex++];
      if (typeof itemId === 'string' && itemId.length && Number(next.itemCounts[itemId]) > 0) {
        next.quickSlots[slot] = itemId;
        break;
      }
    }
  }
  return next;
}

/**
 * Local used-item update. The native method is known to exist, but its exact
 * internal policy is unavailable; this adapter only updates the supplied
 * count and clears a slot item when its stack reaches zero.
 */
export function updateNativeQuickSlotsWithUsedItem(state, itemId, remainingCount) {
  const next = normalizeNativeQuickSlots(state);
  if (typeof itemId !== 'string' || !itemId) return next;
  const count = Math.max(0, Math.trunc(Number(remainingCount) || 0));
  next.itemCounts[itemId] = count;
  return count === 0 ? removeNativeQuickSlots(next, itemId) : next;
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
  return updateNativeQuickSlotsWithUsedItem(next, itemId, remaining);
}
