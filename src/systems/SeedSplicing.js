/**
 * Native Growtopia seed splicing.
 * Mirrors Gurotopia item.splice[2] lookup: the resulting seed item stores
 * the two input seed IDs; input order is interchangeable.
 */
function nativeId(value) {
  if (Number.isSafeInteger(value) && value >= 0 && value <= 0xFFFF) return value;
  if (typeof value === "string") {
    const match = /^(?:native_)?(\\d+)$/.exec(value);
    if (match) {
      const id = Number(match[1]);
      if (Number.isSafeInteger(id) && id <= 0xFFFF) return id;
    }
  }
  return null;
}

export function findNativeSpliceResult(database, firstSeedId, secondSeedId) {
  if (!database || !Array.isArray(database.items)) throw new TypeError("Native items.dat database diperlukan.");
  const first = nativeId(firstSeedId), second = nativeId(secondSeedId);
  if (first === null || second === null) return null;
  if (first === second) return null;
  const matches = database.items.filter(item => {
    if (!Array.isArray(item.splice) || item.splice.length !== 2) return false;
    const a = Number(item.splice[0]), b = Number(item.splice[1]);
    return (a === first && b === second) || (a === second && b === first);
  });
  if (matches.length !== 1) return null;
  const result = matches[0];
  if (!Number.isSafeInteger(Number(result.id)) || Number(result.id) < 0 ||
      Number(result.actionType) !== 19 || !Number.isFinite(Number(result.growTime)) ||
      Number(result.growTime) <= 0) return null;
  return Object.freeze({
    itemId: Number(result.id),
    name: String(result.name ?? ""),
    growTimeSeconds: Number(result.growTime),
    inputSeedIds: Object.freeze([first, second])
  });
}

export function spliceTree(trees, { x, y, resultItemId, growTimeSeconds, now = Date.now() } = {}) {
  if (!Array.isArray(trees) || !Number.isInteger(x) || !Number.isInteger(y) ||
      !Number.isSafeInteger(resultItemId) || resultItemId < 0 || resultItemId > 0xFFFF ||
      !Number.isFinite(growTimeSeconds) || growTimeSeconds <= 0 ||
      !Number.isFinite(now) || now < 0) {
    throw new TypeError("Data splicing pohon tidak valid.");
  }
  const index = trees.findIndex(tree => tree.x === x && tree.y === y);
  if (index < 0) throw new Error("Seed pohon tidak ditemukan pada tile ini.");
  if (trees[index].spliced === true) throw new Error("Pohon ini sudah pernah di-splice.");
  const next = trees.map((tree, i) => i === index ? {
    ...tree,
    seedItemId: "native_" + resultItemId,
    harvestItemId: "native_" + resultItemId,
    growTimeMs: Math.max(1000, Math.round(growTimeSeconds * 1000)),
    plantedAt: now,
    spliced: true
  } : tree);
  return Object.freeze({ trees: next, tree: next[index] });
}
