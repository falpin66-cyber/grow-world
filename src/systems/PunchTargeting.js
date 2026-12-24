/**
 * Resolve the normal fist's forward punch targets.
 * Normal reach is two tiles beyond the player's occupied edge; vertical
 * targeting is limited to rows intersecting the character's body.
 */
export function getPunchTargets({
  player, tileSize, facing = 1, worldWidth, worldHeight,
  hasBlock, maxBlocks = 2
} = {}) {
  if (!player || ![player.x, player.y, player.w, player.h, tileSize, worldWidth, worldHeight]
    .every(Number.isFinite) || tileSize <= 0 || player.w <= 0 || player.h <= 0 ||
    !Number.isInteger(worldWidth) || !Number.isInteger(worldHeight) ||
    typeof hasBlock !== 'function') return [];

  const direction = facing === -1 ? -1 : 1;
  const count = Math.max(0, Math.min(2, Math.trunc(Number(maxBlocks) || 0)));
  const firstTx = direction > 0
    ? Math.floor((player.x + player.w - 2) / tileSize) + 1
    : Math.floor((player.x + 2) / tileSize) - 1;
  const centerY = player.y + player.h / 2;
  const firstTy = Math.max(0, Math.floor(player.y / tileSize));
  const lastTy = Math.min(worldHeight - 1, Math.floor((player.y + player.h - 1) / tileSize));
  const rows = [];
  for (let ty = firstTy; ty <= lastTy; ty++) rows.push(ty);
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
