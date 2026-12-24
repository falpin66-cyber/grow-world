import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeAtlasGrid, getAtlasFrameRect, drawAtlasFrame } from '../src/renderer/TextureAtlas.js';

test('matches SurfaceAnim integer frame-size division', () => {
  const grid = normalizeAtlasGrid(101, 65, 8, 4);
  assert.equal(grid.frameWidth, 12);
  assert.equal(grid.frameHeight, 16);
  assert.equal(grid.remainderX, 5);
  assert.equal(grid.remainderY, 1);
});

test('resolves explicit frame coordinates without guessing grid size', () => {
  const rect = getAtlasFrameRect(256, 128, { framesX: 8, framesY: 4, frameX: 3, frameY: 2 });
  assert.deepEqual(
    { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
    { x: 96, y: 64, width: 32, height: 32 }
  );
});

test('rejects invalid grid and out-of-range frame coordinates', () => {
  assert.throws(() => normalizeAtlasGrid(32, 32, 0, 1), /integer positif/);
  assert.throws(() => getAtlasFrameRect(32, 32, { framesX: 1, framesY: 1, frameX: 1, frameY: 0 }), /frameX/);
});

test('draws the selected source rectangle', () => {
  let args;
  const ctx = { drawImage: (...values) => { args = values; } };
  const image = { width: 128, height: 64 };
  const frame = getAtlasFrameRect(128, 64, { framesX: 4, framesY: 2, frameX: 2, frameY: 1 });
  assert.equal(drawAtlasFrame(ctx, image, frame, 10, 20, 32, 32), true);
  assert.deepEqual(args.slice(1), [64, 32, 32, 32, 10, 20, 32, 32]);
});

test('rejects frame rectangles outside the source texture', () => {
  assert.throws(() => drawAtlasFrame({ drawImage() {} }, { width: 32, height: 32 },
    { x: 16, y: 16, width: 32, height: 32 }, 0, 0, 32, 32), /di luar/);
});
