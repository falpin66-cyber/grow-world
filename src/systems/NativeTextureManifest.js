/**
 * Native texture manifest built only from parsed items.dat metadata.
 * Groups use the exact texture filename + uint32 hash pair. Texture coordinates
 * remain raw metadata; this module never infers atlas dimensions or frame indices.
 */
function normalizeRecord(item) {
  const nativeId = Number(item?.id);
  const textureFileName = typeof item?.textureFileName === "string" ? item.textureFileName.trim() : "";
  const textureHash = Number.isInteger(item?.textureHash) && item.textureHash >= 0 && item.textureHash <= 0xffffffff
    ? item.textureHash : null;
  return {
    nativeId: Number.isSafeInteger(nativeId) && nativeId >= 0 ? nativeId : null,
    name: String(item?.name ?? ""),
    actionType: Number.isInteger(item?.actionType) ? item.actionType : null,
    material: Number.isInteger(item?.material) ? item.material : null,
    textureFileName,
    textureHash,
    textureX: Number.isInteger(item?.textureX) ? item.textureX : null,
    textureY: Number.isInteger(item?.textureY) ? item.textureY : null,
    renderType: Number.isInteger(item?.renderType) ? item.renderType : null,
    secondaryTexture: typeof item?.texturePath2 === "string" ? item.texturePath2 : "",
    rarity: Number.isInteger(item?.rarity) ? item.rarity : null
  };
}

function groupKey(fileName, hash) {
  return JSON.stringify([fileName, hash]);
}

/**
 * Returns grouped texture sources, unresolved item records, and duplicate IDs.
 * A usable group requires both a non-empty filename and a valid uint32 hash.
 */
export function buildNativeTextureManifest(database) {
  const items = Array.isArray(database?.items) ? database.items : [];
  const groupsByKey = new Map();
  const unresolved = [];
  const ids = new Map();

  for (const raw of items) {
    const item = normalizeRecord(raw);
    if (item.nativeId !== null) {
      ids.set(item.nativeId, (ids.get(item.nativeId) ?? 0) + 1);
    }
    const missing = [];
    if (!item.textureFileName) missing.push("missing_texture_filename");
    if (item.textureHash === null) missing.push("missing_or_invalid_texture_hash");
    if (missing.length) {
      unresolved.push(Object.freeze({ ...item, reasons: Object.freeze(missing) }));
      continue;
    }
    const key = groupKey(item.textureFileName, item.textureHash);
    let group = groupsByKey.get(key);
    if (!group) {
      group = {
        key,
        textureFileName: item.textureFileName,
        textureHash: item.textureHash,
        itemCount: 0,
        items: []
      };
      groupsByKey.set(key, group);
    }
    group.itemCount++;
    group.items.push(Object.freeze(item));
  }

  const groups = [...groupsByKey.values()]
    .map(group => Object.freeze({
      ...group,
      items: Object.freeze(group.items.sort((a, b) => a.nativeId - b.nativeId))
    }))
    .sort((a, b) => a.textureFileName.localeCompare(b.textureFileName) || a.textureHash - b.textureHash);

  const duplicateNativeIds = [...ids.entries()]
    .filter(([, count]) => count > 1)
    .map(([nativeId, count]) => Object.freeze({ nativeId, count }))
    .sort((a, b) => a.nativeId - b.nativeId);

  return Object.freeze({
    totalItems: items.length,
    groupedItems: groups.reduce((sum, group) => sum + group.itemCount, 0),
    groupCount: groups.length,
    unresolvedCount: unresolved.length,
    unresolved: Object.freeze(unresolved),
    duplicateNativeIds: Object.freeze(duplicateNativeIds),
    groups: Object.freeze(groups)
  });
}

/** Search texture groups by filename, hash, item name, or native ID. */
export function searchNativeTextureManifest(manifest, query = "", limit = 100) {
  const needle = String(query ?? "").trim().toLowerCase();
  const safeLimit = Math.max(1, Math.min(500, Number.isInteger(limit) ? limit : 100));
  const groups = Array.isArray(manifest?.groups) ? manifest.groups : [];
  const matches = groups.filter(group => {
    if (!needle) return true;
    if (group.textureFileName.toLowerCase().includes(needle) || String(group.textureHash).includes(needle)) return true;
    return group.items.some(item =>
      item.name.toLowerCase().includes(needle) || String(item.nativeId).includes(needle)
    );
  });
  return Object.freeze({
    total: matches.length,
    groups: Object.freeze(matches.slice(0, safeLimit))
  });
}
