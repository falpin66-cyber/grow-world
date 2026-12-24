/**
 * Growtopia-style punch targeting.
 * Fist baseline: two tiles forward. Range accessories are applied separately
 * from item metadata so unknown item IDs never grant an accidental bonus.
 */
const RANGE_BONUS_ITEMS = new Set([
  'cyclopean visor',
  'battle trout',
  'fire hose'
]);
const normalizeName = value => String(value || '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

export function getPunchReach({ equippedItems = [], itemNameForId = () => '', ownsWorld = false } = {}) {
  const names = new Set(equippedItems.map(id => normalizeName(itemNameForId(id))).filter(Boolean));
  if (names.has('ring of range')) {
    return { horizontal: ownsWorld ? 5 : 3, verticalRadius: ownsWorld ? 5 : 3, ringOfRange: true };
  }
  const bonus = [...names].filter(name => RANGE_BONUS_ITEMS.has(name)).length;
  const horizontal = Math.min(4, 2 + bonus);
  return { horizontal, verticalRadius: 0, ringOfRange: false };
}

export function getPunchTargets({
  player, tileSize, facing = 1, worldWidth, worldHeight,
  hasBlock, maxBlocks = 2, verticalRadius = 0
} = {}) {
  if (!player || ![player.x, player.y, player.w, player.h, tileSize, worldWidth, worldHeight, verticalRadius]
    .every(Number.isFinite) || tileSize <= 0 || player.w <= 0 || player.h <= 0 ||
    !Number.isInteger(worldWidth) || !Number.isInteger(worldHeight) ||
    typeof hasBlock !== 'function') return [];

  const direction = facing === -1 ? -1 : 1;
  const count = Math.max(0, Math.min(5, Math.trunc(Number(maxBlocks) || 0)));
  const firstTx = direction > 0
    ? Math.floor((player.x + player.w - 2) / tileSize) + 1
    : Math.floor((player.x + 2) / tileSize) - 1;
  const centerY = player.y + player.h / 2;
  const radius = Math.max(0, Math.min(5, Math.trunc(verticalRadius)));
  const firstTy = Math.max(0, Math.floor((centerY - radius * tileSize - tileSize / 2) / tileSize));
  const lastTy = Math.min(worldHeight - 1, Math.floor((centerY + radius * tileSize + tileSize / 2) / tileSize));
  const rows = [];
  for (let ty = firstTy; ty <= lastTy; ty++) rows.push(ty);
  if (radius === 0) {
    const bodyTop = Math.max(0, Math.floor(player.y / tileSize));
    const bodyBottom = Math.min(worldHeight - 1, Math.floor((player.y + player.h - 1) / tileSize));
    for (let i = rows.length - 1; i >= 0; i--) {
      if (rows[i] < bodyTop || rows[i] > bodyBottom) rows.splice(i, 1);
    }
  }
  rows.sort((a, b) =>
    Math.abs((a + 0.5) * tileSize - centerY) -
    Math.abs((b + 0.5) * tileSize - centerY)
  );

  const targets = [];
  for (let distance = 0; distance < count; distance++) {
    const tx = firstTx + direction * distance;
    if (tx < 0 || tx >= worldWidth) continue;
    const ty = rows.find(row => hasBlock(tx, row));
    if (ty !== undefined) targets.push({ tx, ty });
  }
  return targets;
}
