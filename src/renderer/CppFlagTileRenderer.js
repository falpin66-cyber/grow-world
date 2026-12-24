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

export function drawCppFlagSheetFrame(ctx, sheet, visualIndex, x, y, width, height, options = {}) {
  if (!ctx || !sheet || typeof ctx.drawImage !== 'function') return false;
  const frame = getCppFlagSheetFrame(visualIndex);
  const columns = CPP_FLAG_SHEET_COLUMNS;
  const rows = Math.floor(sheet.height / (sheet.width / columns));
  if (!Number.isFinite(sheet.width) || !Number.isFinite(sheet.height) || sheet.width <= 0 || rows <= frame.row) return false;
  const frameWidth = sheet.width / columns;
  const frameHeight = sheet.height / rows;
  ctx.save();
  if (options.alpha !== undefined) ctx.globalAlpha = options.alpha;
  ctx.drawImage(sheet, frame.column * frameWidth, frame.row * frameHeight, frameWidth, frameHeight, x, y, width, height);
  ctx.restore();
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
