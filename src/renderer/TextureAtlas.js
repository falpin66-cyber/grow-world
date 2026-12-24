/**
 * Generic texture-atlas frame math aligned with the verified SurfaceAnim::SetupAnim
 * implementation in gtModLoader/osgt-qol-android.
 *
 * IMPORTANT: callers must provide an explicit frame grid. This module does not
 * infer atlas dimensions or assume ItemInfo::m_frameX/Y are grid coordinates.
 */

function positiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw new RangeError(label + ' harus integer positif.');
  }
  return number;
}

export function normalizeAtlasGrid(imageWidth, imageHeight, framesX, framesY) {
  const width = positiveInteger(imageWidth, 'imageWidth');
  const height = positiveInteger(imageHeight, 'imageHeight');
  const columns = positiveInteger(framesX, 'framesX');
  const rows = positiveInteger(framesY, 'framesY');
  const frameWidth = Math.floor(width / columns);
  const frameHeight = Math.floor(height / rows);
  if (frameWidth < 1 || frameHeight < 1) {
    throw new RangeError('Grid atlas menghasilkan frame kosong.');
  }
  return Object.freeze({
    imageWidth: width,
    imageHeight: height,
    framesX: columns,
    framesY: rows,
    frameWidth,
    frameHeight,
    usedWidth: frameWidth * columns,
    usedHeight: frameHeight * rows,
    remainderX: width - frameWidth * columns,
    remainderY: height - frameHeight * rows
  });
}

export function getAtlasFrameRect(imageWidth, imageHeight, {
  framesX, framesY, frameX, frameY
} = {}) {
  const grid = normalizeAtlasGrid(imageWidth, imageHeight, framesX, framesY);
  const x = Number(frameX);
  const y = Number(frameY);
  if (!Number.isInteger(x) || x < 0 || x >= grid.framesX) {
    throw new RangeError('frameX berada di luar grid atlas.');
  }
  if (!Number.isInteger(y) || y < 0 || y >= grid.framesY) {
    throw new RangeError('frameY berada di luar grid atlas.');
  }
  return Object.freeze({
    x: x * grid.frameWidth,
    y: y * grid.frameHeight,
    width: grid.frameWidth,
    height: grid.frameHeight,
    frameX: x,
    frameY: y,
    grid
  });
}

export function drawAtlasFrame(ctx, image, frameRect, dx, dy, dw, dh = dw) {
  if (!ctx || typeof ctx.drawImage !== 'function') {
    throw new TypeError('CanvasRenderingContext2D tidak valid.');
  }
  if (!image || !Number.isFinite(image.width) || !Number.isFinite(image.height)) {
    throw new TypeError('Image atlas tidak valid.');
  }
  const { x, y, width, height } = frameRect || {};
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0 ||
      x < 0 || y < 0 || x + width > image.width || y + height > image.height) {
    throw new RangeError('Frame rectangle berada di luar texture atlas.');
  }
  ctx.drawImage(image, x, y, width, height, dx, dy, dw, dh);
  return true;
}
