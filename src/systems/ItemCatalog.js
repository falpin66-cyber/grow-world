/**
 * GROW WORLD — Item catalog
 * Metadata is independent from texture decoding/rendering.
 */

const VALID_CATEGORIES = new Set([
  'block', 'background', 'lock', 'clothing', 'accessory',
  'tool', 'consumable', 'seed', 'door', 'other'
]);

function normalizeId(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, '_');
}

export function normalizeItemDefinition(raw = {}) {
  const id = normalizeId(raw.id ?? raw.key ?? raw.localItemId);
  if (!id) throw new TypeError('Item wajib memiliki id.');
  const category = VALID_CATEGORIES.has(raw.category) ? raw.category : 'other';
  const numericId = raw.numericId === null || raw.numericId === undefined || raw.numericId === ''
    ? null : Number(raw.numericId);
  if (numericId !== null && (!Number.isSafeInteger(numericId) || numericId < 0 || numericId > 0xFFFFFFFF)) {
    throw new TypeError('numericId harus berupa integer unsigned 32-bit atau null.');
  }
  const texture = typeof raw.texture === 'string' && raw.texture.trim() ? raw.texture.trim() : null;
  const price = raw.price === null || raw.price === undefined ? null : Number(raw.price);
  if (price !== null && (!Number.isFinite(price) || price < 0)) throw new TypeError('price harus angka non-negatif.');
  return Object.freeze({
    id, numericId, name: String(raw.name ?? raw.displayName ?? id),
    category, type: String(raw.type ?? category),
    description: String(raw.description ?? ''), texture,
    textureKey: normalizeId(raw.textureKey ?? id), icon: raw.icon ? String(raw.icon) : null,
    stackable: raw.stackable !== false,
    maxStack: Number.isInteger(raw.maxStack) && raw.maxStack > 0 ? raw.maxStack : 200,
    breakable: raw.breakable !== false, placeable: raw.placeable !== false,
    rarity: Number.isFinite(Number(raw.rarity)) ? Math.max(0, Number(raw.rarity)) : 0,
    price, source: String(raw.source ?? 'local'),
    nativeInfo: raw.nativeInfo && typeof raw.nativeInfo === 'object' && !Array.isArray(raw.nativeInfo) ? Object.freeze({ ...raw.nativeInfo }) : null,
    properties: raw.properties && typeof raw.properties === 'object' && !Array.isArray(raw.properties)
      ? { ...raw.properties } : {}
  });
}

export class ItemCatalog {
  #byId = new Map();
  #byNumericId = new Map();

  constructor(definitions = []) { this.registerMany(definitions); }

  register(raw, { replace = false } = {}) {
    const item = normalizeItemDefinition(raw);
    if (this.#byId.has(item.id) && !replace) throw new Error('Item id duplikat: ' + item.id);
    const previous = this.#byId.get(item.id);
    const collision = item.numericId === null ? null : this.#byNumericId.get(item.numericId);
    if (collision && collision.id !== item.id) throw new Error('Numeric item id ' + item.numericId + ' sudah dipakai oleh ' + collision.id + '.');
    if (previous && previous.numericId !== null) this.#byNumericId.delete(previous.numericId);
    this.#byId.set(item.id, item);
    if (item.numericId !== null) this.#byNumericId.set(item.numericId, item);
    return item;
  }

  registerMany(definitions = [], options = {}) {
    if (!Array.isArray(definitions)) throw new TypeError('Daftar item harus berupa array.');
    return definitions.map(item => this.register(item, options));
  }

  get(idOrNumericId) {
    return typeof idOrNumericId === 'number'
      ? (this.#byNumericId.get(idOrNumericId) ?? null)
      : (this.#byId.get(normalizeId(idOrNumericId)) ?? null);
  }

  has(idOrNumericId) { return this.get(idOrNumericId) !== null; }
  list({ category } = {}) {
    const items = [...this.#byId.values()];
    return category ? items.filter(item => item.category === category) : items;
  }
  search(query = '') {
    const q = String(query).trim().toLowerCase();
    if (!q) return this.list();
    return this.list().filter(item => item.id.includes(q) || item.name.toLowerCase().includes(q) || item.description.toLowerCase().includes(q));
  }
  categories() { return [...new Set(this.list().map(item => item.category))].sort(); }
  get size() { return this.#byId.size; }
  toJSON() { return this.list().map(item => ({ ...item, properties: { ...item.properties } })); }
}

export function createItemCatalog(definitions = []) { return new ItemCatalog(definitions); }
