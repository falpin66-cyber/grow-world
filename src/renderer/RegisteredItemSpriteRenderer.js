import { getAtlasFrameRect, drawAtlasFrame } from './TextureAtlas.js';

/**
 * Draw an explicitly registered atlas frame.
 * Returns false when the item has no frame metadata so callers can retain
 * their existing standalone-sprite and asset-store fallbacks.
 */
export function drawRegisteredItemSprite(ctx, entry, image, dx, dy, dw, dh = dw) {
  if (!entry?.frame || !image) return false;
  try {
    const frameRect = getAtlasFrameRect(image.width, image.height, entry.frame);
    return drawAtlasFrame(ctx, image, frameRect, dx, dy, dw, dh);
  } catch {
    // Invalid or stale registry metadata must not abort the world render pass.
    // The caller can continue with its normal AssetStore/standalone fallback.
    return false;
  }
}
