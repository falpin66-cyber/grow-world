/**
 * Water/fire sprite-sheet adapter based on the verified OSGT-QOL Android
 * WorldRendererDrawWater hook. Native frame coordinates use an 8-column
 * sheet: column = visual % 8, row = visual >> 3.
 *
 * The original ChooseVisual_Flag implementation, proprietary sheets, and
 * animation clock are not available here. This adapter therefore accepts
 * externally supplied sheets and never invents native frame selection/timing.
 */
export const CPP_WATER_FLAG_MASK = 0x0400;
export const CPP_FIRE_FLAG_MASK = 0x1000;
export const CPP_FLAG_SHEET_COLUMNS = 8;

export function getCppFlagSheetFrame(visualIndex) {
  const visual = Number(visualIndex);
  if (!Number.isInteger(visual) || visual < 0) throw new RangeError('Visual index harus bilangan bulat non-negatif.');
  return { column: visual % CPP_FLAG_SHEET_COLUMNS, row: visual >> 3 };
}

export function getCppFlagSheetFrameRect(sheet, visualIndex) {
  if (!sheet || !Number.isInteger(sheet.width) || !Number.isInteger(sheet.height) ||
      sheet.width <= 0 || sheet.height <= 0 || sheet.width % CPP_FLAG_SHEET_COLUMNS !== 0) return null;
  const frameWidth = sheet.width / CPP_FLAG_SHEET_COLUMNS;
  // Native water/fire frames are square. Reject an incompatible sheet rather
  // than stretching a guessed grid or silently ignoring a partial final row.
  if (sheet.height % frameWidth !== 0) return null;
  let frame;
  try {
    frame = getCppFlagSheetFrame(visualIndex);
  } catch {
    // Invalid native visual IDs are absent frames, not fatal render errors.
    return null;
  }
  const rows = sheet.height / frameWidth;
  if (frame.row >= rows) return null;
  return Object.freeze({
    ...frame,
    x: frame.column * frameWidth,
    y: frame.row * frameWidth,
    width: frameWidth,
    height: frameWidth
  });
}

export function drawCppFlagSheetFrame(ctx, sheet, visualIndex, x, y, width, height, options = {}) {
  if (!ctx || !sheet || typeof ctx.drawImage !== 'function') return false;
  const rect = getCppFlagSheetFrameRect(sheet, visualIndex);
  if (!rect || ![x,y,width,height].every(Number.isFinite) || width <= 0 || height <= 0) return false;
  ctx.save?.();
  try {
    if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
    ctx.drawImage(sheet, rect.x, rect.y, rect.width, rect.height, x, y, width, height);
  } finally {
    ctx.restore?.();
  }
  return true;
}

/**
 * Draws a list of already-selected native visual indices after the normal
 * background and foreground passes. Selection itself belongs to the caller
 * until the original flag-visual algorithm is available.
 */
export function drawCppWaterFirePass(ctx, entries, sheets) {
  if (!Array.isArray(entries)) return 0;
  let drawn = 0;
  for (const entry of entries) {
    const kind = entry?.kind;
    if (kind !== 'water' && kind !== 'fire') continue;
    const sheet = kind === 'water' ? sheets?.water : sheets?.fire;
    if (drawCppFlagSheetFrame(ctx, sheet, entry.visual, entry.x, entry.y, entry.width, entry.height, entry)) drawn++;
  }
  return drawn;
}
