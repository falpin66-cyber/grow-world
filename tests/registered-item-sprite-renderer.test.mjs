import test from 'node:test';
import assert from 'node:assert/strict';
import { drawRegisteredItemSprite } from '../src/renderer/RegisteredItemSpriteRenderer.js';

test('draws registered item frame from its decoded texture sheet', () => {
  let args;
  const ctx = { drawImage: (...values) => { args = values; } };
  const image = { width: 256, height: 128 };
  const entry = { frame: { framesX: 8, framesY: 4, frameX: 3, frameY: 2 } };
  assert.equal(drawRegisteredItemSprite(ctx, entry, image, 10, 20, 40, 40), true);
  assert.deepEqual(args.slice(1), [96, 64, 32, 32, 10, 20, 40, 40]);
});

test('returns false for standalone sprites without atlas metadata', () => {
  assert.equal(drawRegisteredItemSprite({ drawImage() {} }, { frame: null }, { width: 32, height: 32 }, 0, 0, 32), false);
});

test('falls back safely for invalid frame metadata instead of aborting world rendering', () => {
  let drawCalls = 0;
  const ctx = { drawImage() { drawCalls++; } };
  assert.equal(drawRegisteredItemSprite(ctx,
    { frame: { framesX: 8, framesY: 4, frameX: 8, frameY: 0 } },
    { width: 256, height: 128 }, 0, 0, 32), false);
  assert.equal(drawCalls, 0);
});
