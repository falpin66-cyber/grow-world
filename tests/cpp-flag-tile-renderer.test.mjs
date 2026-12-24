import test from 'node:test';
import assert from 'node:assert/strict';
import { getCppFlagSheetFrame, getCppFlagSheetFrameRect, drawCppFlagSheetFrame, CPP_WATER_FLAG_MASK, CPP_FIRE_FLAG_MASK } from '../src/renderer/CppFlagTileRenderer.js';

test('water and fire masks match native TileProperties', () => {
  assert.equal(CPP_WATER_FLAG_MASK, 0x0400);
  assert.equal(CPP_FIRE_FLAG_MASK, 0x1000);
});

test('native flag sprite sheet uses eight columns', () => {
  assert.deepEqual(getCppFlagSheetFrame(0), { column: 0, row: 0 });
  assert.deepEqual(getCppFlagSheetFrame(7), { column: 7, row: 0 });
  assert.deepEqual(getCppFlagSheetFrame(8), { column: 0, row: 1 });
  assert.deepEqual(getCppFlagSheetFrame(19), { column: 3, row: 2 });
});

test('invalid visual indexes are rejected', () => {
  assert.throws(() => getCppFlagSheetFrame(-1), RangeError);
  assert.throws(() => getCppFlagSheetFrame(1.5), RangeError);
});

test('resolves only complete square frames inside an explicit eight-column sheet', () => {
  const sheet = { width: 256, height: 128 };
  assert.deepEqual(getCppFlagSheetFrameRect(sheet, 0), {
    column: 0, row: 0, x: 0, y: 0, width: 32, height: 32
  });
  assert.deepEqual(getCppFlagSheetFrameRect(sheet, 31), {
    column: 7, row: 3, x: 224, y: 96, width: 32, height: 32
  });
  assert.equal(getCppFlagSheetFrameRect(sheet, 32), null);
  assert.equal(getCppFlagSheetFrameRect({ width: 250, height: 128 }, 0), null);
  assert.equal(getCppFlagSheetFrameRect({ width: 256, height: 100 }, 0), null);
  assert.equal(getCppFlagSheetFrameRect(sheet, -1), null);
  assert.equal(getCppFlagSheetFrameRect(sheet, 1.5), null);
});

test('draws a validated frame and restores canvas state', () => {
  const calls = [];
  const ctx = {
    save: () => calls.push('save'),
    restore: () => calls.push('restore'),
    drawImage: (...args) => calls.push(args)
  };
  assert.equal(drawCppFlagSheetFrame(ctx, { width: 256, height: 128 }, 9, 1, 2, 32, 32), true);
  assert.deepEqual(calls, ['save', [{ width: 256, height: 128 }, 32, 32, 32, 32, 1, 2, 32, 32], 'restore']);
  assert.equal(drawCppFlagSheetFrame(ctx, { width: 256, height: 128 }, 40, 1, 2, 32, 32), false);
  assert.equal(drawCppFlagSheetFrame(ctx, { width: 256, height: 128 }, -1, 1, 2, 32, 32), false);
});
