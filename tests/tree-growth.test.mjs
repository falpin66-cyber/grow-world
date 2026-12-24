import test from 'node:test';
import assert from 'node:assert/strict';
import { getTreeGrowthStage, harvestTree, normalizeTrees, plantSeed } from '../src/systems/TreeGrowth.js';

test('planting stores seed, location and native grow duration', () => {
  const trees = plantSeed([], { seedItemId: 'native_12', x: 4, y: 8, growTimeSeconds: 60, now: 1000 });
  assert.equal(trees.length, 1);
  assert.equal(trees[0].growTimeMs, 60000);
  assert.equal(trees[0].seedItemId, 'native_12');
});

test('growth stages advance using elapsed time', () => {
  const tree = { seedItemId: 'seed', x: 1, y: 2, plantedAt: 1000, growTimeMs: 100000 };
  assert.equal(getTreeGrowthStage(tree, 1000), 0);
  assert.equal(getTreeGrowthStage(tree, 2000), 1);
  assert.equal(getTreeGrowthStage(tree, 40000), 2);
  assert.equal(getTreeGrowthStage(tree, 70000), 3);
  assert.equal(getTreeGrowthStage(tree, 101000), 4);
});

test('prevents planting twice at the same tile', () => {
  const trees = plantSeed([], { seedItemId: 'seed', x: 1, y: 2, growTimeSeconds: 20, now: 1000 });
  assert.throws(() => plantSeed(trees, { seedItemId: 'seed2', x: 1, y: 2, growTimeSeconds: 20, now: 2000 }), /sudah ditanami/);
});

test('blocks early harvest and removes a mature tree exactly once', () => {
  const trees = plantSeed([], { seedItemId: 'seed', harvestItemId: 'wood', x: 1, y: 2, growTimeSeconds: 1, now: 1000 });
  assert.equal(harvestTree(trees, 1, 2, 1500).reason, 'not_ready');
  const result = harvestTree(trees, 1, 2, 2500);
  assert.equal(result.reason, 'harvested');
  assert.deepEqual(result.harvested, { itemId: 'wood', quantity: 1, x: 1, y: 2, seedItemId: 'seed' });
  assert.equal(result.trees.length, 0);
  assert.equal(harvestTree(result.trees, 1, 2, 3000).reason, 'missing');
});

test('filters malformed and harvested save entries', () => {
  const trees = normalizeTrees([
    { seedItemId: 'seed', x: 1, y: 2, plantedAt: 10, growTimeMs: 5000 },
    { seedItemId: '__proto__', x: 1, y: 2, plantedAt: 10, growTimeMs: 5000 },
    { seedItemId: 'gone', x: 2, y: 2, plantedAt: 10, growTimeMs: 5000, harvested: true }
  ]);
  assert.equal(trees.length, 1);
});
