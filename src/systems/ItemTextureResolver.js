/**
 * GROW WORLD — Item/texture registry bridge.
 * Metadata is joined by stable local item ID; RTTEX decoding stays in RTTEXLoader.
 */

function normalizeKey(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, '_');
}

function safeAssetPath(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const path = value.trim().replace(/\\/g, '/');
  if (/^(https?:|data:|blob:)/i.test(path) || path.startsWith('/') || /^[a-z]:\//i.test(path) || path.split('/').includes('..')) {
    throw new TypeError('Path texture harus relatif dan tidak boleh keluar dari folder aset: ' + value);
  }
  return path;
}

export function resolveItemTextureRegistry(catalog, registry) {
  if (!catalog || typeof catalog.get !== 'function' || typeof catalog.register !== 'function') {
    throw new TypeError('ItemCatalog tidak valid.');
  }
  if (!registry || !Array.isArray(registry.items)) {
    throw new TypeError('Texture registry harus memiliki items[].');
  }

  const seenKeys = new Set();
  const seenItems = new Set();
  const resolved = [];
  const unresolved = [];
  const duplicates = [];

  for (const entry of registry.items) {
    const key = normalizeKey(entry?.key);
    const localId = normalizeKey(entry?.localItemId || entry?.key);
    const texture = safeAssetPath(entry?.texture);
    if (!key || !localId || !texture) {
      unresolved.push({ key: key || null, reason: 'missing_key_local_id_or_texture' });
      continue;
    }
    if (seenKeys.has(key) || seenItems.has(localId)) {
      duplicates.push({ key, localItemId: localId });
      continue;
    }
    seenKeys.add(key);
    seenItems.add(localId);

    const existing = catalog.get(localId);
    const nativeItemId = entry.nativeItemId == null || entry.nativeItemId === '' ? null : Number(entry.nativeItemId);
    if (nativeItemId !== null && (!Number.isInteger(nativeItemId) || nativeItemId < 0 || nativeItemId > 0xFFFFFFFF)) {
      throw new RangeError('nativeItemId harus integer unsigned 32-bit.');
    }
    if (!existing) {
      unresolved.push({ key, localItemId: localId, texture, reason: 'item_not_in_catalog' });
      continue;
    }

    if (nativeItemId !== null) {
      if (existing.numericId == null) {
        unresolved.push({ key, localItemId: localId, nativeItemId, reason: 'catalog_numeric_id_missing' });
        continue;
      }
      if (Number(existing.numericId) !== nativeItemId) {
        unresolved.push({ key, localItemId: localId, nativeItemId, catalogNumericId: existing.numericId, reason: 'native_item_id_mismatch' });
        continue;
      }
    }

    catalog.register({
      ...existing,
      texture,
      textureKey: key,
      properties: {
        ...(existing.properties || {}),
        textureFlipY: entry.flipY !== false
      }
    }, { replace: true });

    resolved.push({
      key,
      localItemId: localId,
      texture,
      nativeItemId,
      flipY: entry.flipY !== false
    });
  }

  return Object.freeze({
    total: registry.items.length,
    resolved: resolved.length,
    unresolved: Object.freeze(unresolved),
    duplicates: Object.freeze(duplicates),
    entries: Object.freeze(resolved)
  });
}

export function getItemTextureStatus(catalog, localItemId) {
  const item = catalog?.get(localItemId);
  if (!item) return { status: 'unknown_item', texture: null };
  if (!item.texture) return { status: 'missing_texture', texture: null };
  return { status: 'registered', texture: item.texture, textureKey: item.textureKey || item.id };
}
