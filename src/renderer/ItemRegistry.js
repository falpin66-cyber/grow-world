/**
 * ItemRegistry — runtime index for verified item metadata and explicit texture frames.
 * It does not infer frame grids from ItemInfo fields or from image dimensions.
 */

function normalizeLocalId(value) {
  const id = String(value ?? '').trim().toLowerCase().replace(/\\s+/g, '_');
  if (!id) throw new TypeError('localItemId wajib diisi.');
  return id;
}

function normalizeNativeId(value) {
  if (value === null || value === undefined || value === '') return null;
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 0 || id > 0xFFFFFFFF) {
    throw new RangeError('nativeItemId harus integer unsigned 32-bit.');
  }
  return id;
}

function normalizeFrame(frame) {
  if (frame == null) return null;
  const framesX = Number(frame.framesX);
  const framesY = Number(frame.framesY);
  const frameX = Number(frame.frameX);
  const frameY = Number(frame.frameY);
  if (![framesX, framesY, frameX, frameY].every(Number.isInteger) ||
      framesX <= 0 || framesY <= 0 || frameX < 0 || frameY < 0 ||
      frameX >= framesX || frameY >= framesY) {
    throw new RangeError('Frame atlas harus memiliki framesX/framesY positif dan indeks frame yang valid.');
  }
  return Object.freeze({ framesX, framesY, frameX, frameY });
}

export class ItemRegistry {
  #byLocalId = new Map();
  #byNativeId = new Map();

  register(raw, { replace = false } = {}) {
    const localItemId = normalizeLocalId(raw?.localItemId ?? raw?.id);
    const nativeItemId = normalizeNativeId(raw?.nativeItemId);
    const texture = typeof raw?.texture === 'string' && raw.texture.trim()
      ? raw.texture.trim() : null;
    const frame = normalizeFrame(raw?.frame);
    if (this.#byLocalId.has(localItemId) && !replace) {
      throw new Error('localItemId duplikat: ' + localItemId);
    }
    const previous = this.#byLocalId.get(localItemId);
    const collision = nativeItemId === null ? null : this.#byNativeId.get(nativeItemId);
    if (collision && collision.localItemId !== localItemId) {
      throw new Error('nativeItemId sudah dipakai oleh ' + collision.localItemId + '.');
    }
    if (previous?.nativeItemId !== null && previous?.nativeItemId !== undefined) {
      this.#byNativeId.delete(previous.nativeItemId);
    }
    const entry = Object.freeze({
      ...raw,
      id: localItemId,
      localItemId,
      nativeItemId,
      texture,
      frame
    });
    this.#byLocalId.set(localItemId, entry);
    if (nativeItemId !== null) this.#byNativeId.set(nativeItemId, entry);
    return entry;
  }

  get(idOrNativeId) {
    return typeof idOrNativeId === 'number'
      ? (this.#byNativeId.get(idOrNativeId) ?? null)
      : (this.#byLocalId.get(normalizeLocalId(idOrNativeId)) ?? null);
  }

  has(idOrNativeId) { return this.get(idOrNativeId) !== null; }
  list() { return [...this.#byLocalId.values()]; }
  get size() { return this.#byLocalId.size; }
}

export function createItemRegistry(entries = []) {
  const registry = new ItemRegistry();
  for (const entry of entries) registry.register(entry);
  return registry;
}
