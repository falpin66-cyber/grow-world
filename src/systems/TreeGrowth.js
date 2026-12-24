const MAX_TREES = 3000;
const MAX_GROW_TIME_MS = 30 * 24 * 60 * 60 * 1000;

function validId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 100 &&
    !['__proto__', 'constructor', 'prototype'].includes(value);
}

export function normalizeTrees(raw) {
  if (raw == null) return [];
  if (!Array.isArray(raw)) throw new TypeError('Data pohon world tidak valid.');
  return raw.slice(0, MAX_TREES).flatMap((tree, index) => {
    if (!tree || typeof tree !== 'object' || Array.isArray(tree)) return [];
    const x = Number(tree.x), y = Number(tree.y);
    const plantedAt = Number(tree.plantedAt);
    const growTimeMs = Number(tree.growTimeMs);
    if (!validId(tree.seedItemId) || !Number.isInteger(x) || !Number.isInteger(y) ||
        !Number.isFinite(plantedAt) || plantedAt < 0 ||
        !Number.isFinite(growTimeMs) || growTimeMs < 1000 || growTimeMs > MAX_GROW_TIME_MS) return [];
    return [{
      id: typeof tree.id === 'string' && tree.id.length <= 100 ? tree.id : 'tree-' + index,
      seedItemId: tree.seedItemId,
      harvestItemId: validId(tree.harvestItemId) ? tree.harvestItemId : tree.seedItemId,
      x, y, plantedAt, growTimeMs,
      harvested: tree.harvested === true,
      spliced: tree.spliced === true
    }];
  }).filter(tree => !tree.harvested);
}

export function getTreeGrowthStage(tree, now = Date.now()) {
  if (!tree || !Number.isFinite(Number(now))) return 0;
  const progress = Math.max(0, Math.min(1, (Number(now) - tree.plantedAt) / tree.growTimeMs));
  if (progress >= 1) return 4;
  if (progress >= 0.65) return 3;
  if (progress >= 0.30) return 2;
  if (progress > 0) return 1;
  return 0;
}

export function plantSeed(trees, { seedItemId, x, y, growTimeSeconds, harvestItemId, now = Date.now(), id } = {}) {
  const list = normalizeTrees(trees);
  if (!validId(seedItemId) || !Number.isInteger(x) || !Number.isInteger(y) ||
      !Number.isFinite(now) || now < 0 ||
      !Number.isFinite(growTimeSeconds) || growTimeSeconds <= 0 ||
      growTimeSeconds * 1000 > MAX_GROW_TIME_MS) {
    throw new TypeError('Data seed atau waktu tumbuh tidak valid.');
  }
  if (list.some(tree => tree.x === x && tree.y === y)) throw new Error('Lokasi ini sudah ditanami.');
  if (list.length >= MAX_TREES) throw new RangeError('World sudah mencapai batas jumlah pohon.');
  const tree = {
    id: typeof id === 'string' ? id : 'tree-' + now + '-' + x + '-' + y,
    seedItemId, harvestItemId: validId(harvestItemId) ? harvestItemId : seedItemId,
    x, y, plantedAt: now, growTimeMs: Math.max(1000, Math.round(growTimeSeconds * 1000)),
    harvested: false
  };
  return [...list, tree];
}

export function harvestTree(trees, x, y, now = Date.now()) {
  const list = normalizeTrees(trees);
  const index = list.findIndex(tree => tree.x === x && tree.y === y);
  if (index < 0) return { trees: list, harvested: null, reason: 'missing' };
  const tree = list[index];
  if (getTreeGrowthStage(tree, now) < 4) return { trees: list, harvested: null, reason: 'not_ready' };
  const next = list.filter((_, i) => i !== index);
  return {
    trees: next,
    harvested: { itemId: tree.harvestItemId, quantity: 1, x, y, seedItemId: tree.seedItemId },
    reason: 'harvested'
  };
}
