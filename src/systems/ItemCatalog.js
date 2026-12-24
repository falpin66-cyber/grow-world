/**
 * GROW WORLD — Item catalog
 *
 * Normalizes item metadata independently from texture decoding/rendering.
 * A missing texture must never make an otherwise valid item disappear.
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
  const texture = typeof raw.texture === 'string' && raw.texture.trim()
    ? raw.texture.trim()
    : null;

  return Object.freeze({
    id,
    numericId: Number.isInteger(raw.numericId) ? raw.numericId : null,
    name: String(raw.name ?? raw.displayName ?? id),
    category,
    type: String(raw.type ?? category),
    texture,
    textureKey: normalizeId(raw.textureKey ?? id),
    stackable: raw.stackable !== false,
    maxStack: Number.isInteger(raw.maxStack) && raw.maxStack > 0 ? raw.maxStack : 200,
    breakable: raw.breakable !== false,
    placeable: raw.placeable !== false,
    rarity: Number.isFinite(Number(raw.rarity)) ? Number(raw.rarity) : 0,
    properties: raw.properties && typeof raw.properties === 'object'
      ? { ...raw.properties }
      : {}
  });
}

export class ItemCatalog {
  #byId = new Map();
  #byNumericId = new Map();

  constructor(definitions = []) {
    this.registerMany(definitions);
  }

  register(raw, { replace = false } = {}) {
    const item = normalizeItemDefinition(raw);
    if (this.#byId.has(item.id) && !replace) {
      throw new Error(`Item id duplikat: ${item.id}`);
    }

    const previous = this.#byId.get(item.id);
    const collision = item.numericId === null ? null : this.#byNumericId.get(item.numericId);
    if (collision && collision.id !== item.id) {
      throw new Error(`Numeric item id ${item.numericId} sudah dipakai oleh ${collision.id}.`);
    }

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
    if (typeof idOrNumericId === 'number') {
      return this.#byNumericId.get(idOrNumericId) ?? null;
    }
    return this.#byId.get(normalizeId(idOrNumericId)) ?? null;
  }

  has(idOrNumericId) {
    return this.get(idOrNumericId) !== null;
  }

  list({ category } = {}) {
    const items = [...this.#byId.values()];
    return category ? items.filter(item => item.category === category) : items;
  }

  get size() {
    return this.#byId.size;
  }

  toJSON() {
    return this.list().map(item => ({ ...item, properties: { ...item.properties } }));
  }
}

export function createItemCatalog(definitions = []) {
  return new ItemCatalog(definitions);
}
