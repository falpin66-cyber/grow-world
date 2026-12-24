const FRAME_KEYS = Object.freeze([
  "seedBaseSprite", "seedOverlaySprite", "treeBaseSprite", "treeOverlaySprite"
]);

/**
 * Read the growInfo fields decoded from items.dat.
 * This intentionally returns metadata only: frame indices are not guessed to
 * be atlas x/y coordinates. A client-compatible atlas/frame map is required
 * before drawing native layers.
 */
export function resolveNativeTreeVisual(item) {
  if (!item || typeof item !== "object" || Array.isArray(item)) return null;
  const native = item.nativeInfo ?? item.properties?.nativeInfo ?? null;
  const grow = item.properties?.nativeGrowVisual ?? native;
  if (!grow || typeof grow !== "object" || Array.isArray(grow)) return null;

  const values = {};
  for (const key of FRAME_KEYS) {
    const value = Number(grow[key]);
    if (!Number.isInteger(value) || value < 0 || value > 255) return null;
    values[key] = value;
  }
  const baseColor = Number(grow.baseColor);
  const overlayColor = Number(grow.overlayColor);
  const growTimeSeconds = Number(grow.growTimeSeconds ?? grow.growTime);
  if (!Number.isSafeInteger(baseColor) || baseColor < 0 || baseColor > 0xFFFFFFFF ||
      !Number.isSafeInteger(overlayColor) || overlayColor < 0 || overlayColor > 0xFFFFFFFF ||
      !Number.isFinite(growTimeSeconds) || growTimeSeconds <= 0) return null;

  return Object.freeze({
    nativeItemId: Number(item.numericId ?? native?.id ?? native?.itemID ?? native?.m_itemID),
    textureFileName: String(native?.textureFileName ?? native?.fileName ?? item.texture ?? ""),
    textureX: Number(native?.textureX ?? native?.m_frameX ?? 0),
    textureY: Number(native?.textureY ?? native?.m_frameY ?? 0),
    ...values,
    baseColor,
    overlayColor,
    growTimeSeconds
  });
}

/**
 * Resolves the exact native frame numbers for a stage. Returns null unless a
 * verified frame map explicitly maps those numbers to source rectangles.
 */
export function resolveNativeTreeSpriteLayers(item, stage, frameMap) {
  const visual = resolveNativeTreeVisual(item);
  if (!visual || !frameMap || typeof frameMap !== "object") return null;
  const nativeId = String(visual.nativeItemId);
  const mapping = frameMap.items?.[nativeId];
  if (!mapping || typeof mapping !== "object") return null;
  const role = stage <= 0 ? "seed" : "tree";
  const baseKey = role + "Base";
  const overlayKey = role + "Overlay";
  const baseFrame = visual[role + "BaseSprite"];
  const overlayFrame = visual[role + "OverlaySprite"];
  const baseRect = mapping[baseKey];
  const overlayRect = mapping[overlayKey];
  const validRect = rect => rect && ["x", "y", "w", "h"].every(k =>
    Number.isFinite(Number(rect[k])) && Number(rect[k]) >= 0) &&
    Number(rect.w) > 0 && Number(rect.h) > 0;
  if (!validRect(baseRect) || !validRect(overlayRect) ||
      Number(mapping[baseKey].frame) !== baseFrame ||
      Number(mapping[overlayKey].frame) !== overlayFrame) return null;
  return Object.freeze({
    role,
    texture: String(mapping.texture ?? visual.textureFileName),
    base: Object.freeze({...baseRect}),
    overlay: Object.freeze({...overlayRect}),
    baseColor: visual.baseColor,
    overlayColor: visual.overlayColor,
    growTimeSeconds: visual.growTimeSeconds
  });
}
