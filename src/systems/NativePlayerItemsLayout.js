/**
 * Data-layout adapter for the public C++ PlayerItems definition.
 * Native item IDs are signed 16-bit integers; stack counts and flags are bytes.
 * This module does not map project string keys to native IDs without an
 * authoritative item database.
 */
export const CPP_INVENTORY_ITEM_ID_MIN = -32768;
export const CPP_INVENTORY_ITEM_ID_MAX = 32767;
export const CPP_INVENTORY_BYTE_MAX = 255;
export const CPP_PLAYER_ITEMS_QUICK_SLOT_COUNT = 4;
export const CPP_PLAYER_ITEMS_CLOTHING_CACHE_COUNT = 9;

function integerInRange(value, min, max, field) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new RangeError(field + ' di luar rentang tipe data C++.');
  }
  return number;
}

function normalizeShortArray(values, length, field) {
  const source = Array.isArray(values) ? values : [];
  return Array.from({ length }, (_, index) =>
    integerInRange(source[index] ?? 0, CPP_INVENTORY_ITEM_ID_MIN, CPP_INVENTORY_ITEM_ID_MAX, field)
  );
}

export function normalizeNativeInventoryItem(item = {}) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw new TypeError('InventoryItem harus berupa object.');
  }
  return {
    m_itemID: integerInRange(item.m_itemID ?? 0, CPP_INVENTORY_ITEM_ID_MIN, CPP_INVENTORY_ITEM_ID_MAX, 'm_itemID'),
    m_count: integerInRange(item.m_count ?? 0, 0, CPP_INVENTORY_BYTE_MAX, 'm_count'),
    m_flags: integerInRange(item.m_flags ?? 0, 0, CPP_INVENTORY_BYTE_MAX, 'm_flags')
  };
}

export function createNativePlayerItemsState(overrides = {}) {
  return normalizeNativePlayerItemsState(overrides);
}

export function normalizeNativePlayerItemsState(state = {}) {
  if (!state || typeof state !== 'object' || Array.isArray(state)) {
    throw new TypeError('PlayerItems state harus berupa object.');
  }
  const normalizeList = (value, field) => {
    if (value == null) return [];
    if (!Array.isArray(value)) throw new TypeError(field + ' harus berupa array.');
    return value.map(normalizeNativeInventoryItem);
  };
  return {
    m_version: integerInRange(state.m_version ?? 0, 0, CPP_INVENTORY_BYTE_MAX, 'm_version'),
    m_clothingCache: normalizeShortArray(state.m_clothingCache, CPP_PLAYER_ITEMS_CLOTHING_CACHE_COUNT, 'm_clothingCache'),
    m_items: normalizeList(state.m_items, 'm_items'),
    m_quickSlots: normalizeShortArray(state.m_quickSlots, CPP_PLAYER_ITEMS_QUICK_SLOT_COUNT, 'm_quickSlots'),
    m_backpackSize: integerInRange(state.m_backpackSize ?? 0, -2147483648, 2147483647, 'm_backpackSize'),
    m_FilterItems: normalizeList(state.m_FilterItems, 'm_FilterItems'),
    m_IsDirty: Boolean(state.m_IsDirty ?? false),
    m_DungeonItemCount: integerInRange(state.m_DungeonItemCount ?? 0, -2147483648, 2147483647, 'm_DungeonItemCount')
  };
}
