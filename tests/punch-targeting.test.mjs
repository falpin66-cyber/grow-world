import test from 'node:test';
import assert from 'node:assert/strict';
import { getPunchTargets } from '../src/systems/PunchTargeting.js';

const base = {
  player: { x: 64, y: 64, w: 28, h: 38 },
  tileSize: 32, facing: 1, worldWidth: 20, worldHeight: 20
};

test('normal fist reaches at most two tiles beyond the facing edge', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => x === 3 && y === 2 || x === 4 && y === 2 || x === 5 && y === 2
  });
  assert.deepEqual(targets, [{ tx: 3, ty: 2 }, { tx: 4, ty: 2 }]);
});

test('punch direction mirrors correctly when facing left', () => {
  const targets = getPunchTargets({
    ...base, facing: -1, hasBlock: (x, y) => x === 1 && y === 2 || x === 0 && y === 2
  });
  assert.deepEqual(targets, [{ tx: 1, ty: 2 }, { tx: 0, ty: 2 }]);
});

test('does not target blocks outside the vertical rows occupied by the character', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => x === 3 && (y === 1 || y === 4)
  });
  assert.deepEqual(targets, []);
});

test('selects the occupied row nearest the character center', () => {
  const targets = getPunchTargets({
    ...base, hasBlock: (x, y) => x === 3 && (y === 2 || y === 3)
  });
  assert.deepEqual(targets, [{ tx: 3, ty: 2 }]);
});

test('clamps normal reach to two tiles and rejects invalid inputs', () => {
  assert.equal(getPunchTargets({ ...base, maxBlocks: 99, hasBlock: () => true }).length, 2);
  assert.deepEqual(getPunchTargets({ ...base, hasBlock: null }), []);
});
