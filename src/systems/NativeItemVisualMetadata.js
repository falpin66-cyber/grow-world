/**
 * Verified subset of the public C++ ItemInfo layout used by the renderer.
 * This is a metadata projection, not a byte-for-byte ABI mirror.
 * Numeric database IDs are uint32; PlayerItems inventory IDs are a separate
 * signed-short field and must not be conflated.
 */
export const CPP_ITEM_ID_MAX = 0xFFFFFFFF;
export const CPP_ITEM_FRAME_MAX = 0xFF;
export const CPP_ITEM_LAYER_MIN = -128;
export const CPP_ITEM_LAYER_MAX = 127;
export const CPP_ITEM_FLAGS_MIN = -32768;
export const CPP_ITEM_FLAGS_MAX = 32767;
export const CPP_ITEM_SERVER_FLAGS_MAX = 0xFFFF;

function int(value, min, max, field) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new RangeError(field + ' di luar rentang field ItemInfo C++.');
  }
  return n;
}
function finite(value, field) {
  const n = Number(value);
  if (!Number.isFinite(n)) throw new TypeError(field + ' harus angka finite.');
  return n;
}
function string(value) {
  return value == null ? '' : String(value);
}

/** Normalize the verified ItemInfo fields relevant to catalog/render linkage. */
export function normalizeNativeItemVisualMetadata(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new TypeError('ItemInfo harus berupa object.');
  }
  const coords = raw.m_layer2Coords ?? {};
  if (typeof coords !== 'object' || Array.isArray(coords)) {
    throw new TypeError('m_layer2Coords harus berupa object.');
  }
  return Object.freeze({
    m_itemID: int(raw.m_itemID ?? 0, 0, CPP_ITEM_ID_MAX, 'm_itemID'),
    m_displayName: string(raw.m_displayName),
    m_checksumOfFile: int(raw.m_checksumOfFile ?? 0, 0, CPP_ITEM_ID_MAX, 'm_checksumOfFile'),
    m_fileName: string(raw.m_fileName),
    m_frameX: int(raw.m_frameX ?? 0, 0, CPP_ITEM_FRAME_MAX, 'm_frameX'),
    m_frameY: int(raw.m_frameY ?? 0, 0, CPP_ITEM_FRAME_MAX, 'm_frameY'),
    m_imageStorage: int(raw.m_imageStorage ?? 0, 0, CPP_ITEM_ID_MAX, 'm_imageStorage'),
    m_layer: int(raw.m_layer ?? 0, CPP_ITEM_LAYER_MIN, CPP_ITEM_LAYER_MAX, 'm_layer'),
    m_collisionType: int(raw.m_collisionType ?? 0, -2147483648, 2147483647, 'm_collisionType'),
    m_hp: int(raw.m_hp ?? 0, -128, 127, 'm_hp'),
    m_flags: int(raw.m_flags ?? 0, CPP_ITEM_FLAGS_MIN, CPP_ITEM_FLAGS_MAX, 'm_flags'),
    m_flags2: int(raw.m_flags2 ?? 0, -2147483648, 2147483647, 'm_flags2'),
    m_serverFlags: int(raw.m_serverFlags ?? 0, 0, CPP_ITEM_SERVER_FLAGS_MAX, 'm_serverFlags'),
    m_rarity: int(raw.m_rarity ?? 0, CPP_ITEM_FLAGS_MIN, CPP_ITEM_FLAGS_MAX, 'm_rarity'),
    m_maxCanHold: int(raw.m_maxCanHold ?? 0, 0, CPP_ITEM_FRAME_MAX, 'm_maxCanHold'),
    m_description: string(raw.m_description),
    m_secondaryTexture: string(raw.m_secondaryTexture),
    m_layer2Coords: Object.freeze({
      x: finite(coords.x ?? 0, 'm_layer2Coords.x'),
      y: finite(coords.y ?? 0, 'm_layer2Coords.y')
    })
  });
}

/**
 * Join a native ItemInfo record to an existing local catalog item by the
 * catalog's verified numericId. Never creates a catalog entry or guesses IDs.
 */
export function resolveNativeItemInfoForCatalog(catalog, raw) {
  if (!catalog || typeof catalog.get !== 'function') {
    throw new TypeError('ItemCatalog tidak valid.');
  }
  const info = normalizeNativeItemVisualMetadata(raw);
  const item = catalog.get(info.m_itemID);
  if (!item) {
    return Object.freeze({ status: 'unmapped_numeric_id', numericId: info.m_itemID, item: null, nativeInfo: info });
  }
  return Object.freeze({ status: 'matched', numericId: info.m_itemID, item, nativeInfo: info });
}
