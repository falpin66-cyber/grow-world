import test from 'node:test';
import assert from 'node:assert/strict';
import { getCppFlagSheetFrame, CPP_WATER_FLAG_MASK, CPP_FIRE_FLAG_MASK } from '../src/renderer/CppFlagTileRenderer.js';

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
