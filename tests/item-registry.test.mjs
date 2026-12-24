import test from 'node:test';
import assert from 'node:assert/strict';
import { createItemRegistry } from '../src/renderer/ItemRegistry.js';

test('indexes local item IDs and verified native IDs', () => {
  const registry = createItemRegistry([
    { localItemId: 'dirt', nativeItemId: 2, texture: './assets/dirt.rttex' }
  ]);
  assert.equal(registry.get('dirt').nativeItemId, 2);
  assert.equal(registry.get(2).localItemId, 'dirt');
});

test('stores atlas frame only when explicit grid metadata is supplied', () => {
  const registry = createItemRegistry([
    { localItemId: 'water', texture: './assets/water.rttex',
      frame: { framesX: 8, framesY: 4, frameX: 3, frameY: 2 } }
  ]);
  assert.deepEqual(registry.get('water').frame,
    { framesX: 8, framesY: 4, frameX: 3, frameY: 2 });
  assert.equal(registry.get('water').nativeItemId, null);
});

test('rejects duplicate native IDs and invalid frame metadata', () => {
  assert.throws(() => createItemRegistry([
    { localItemId: 'dirt', nativeItemId: 2 },
    { localItemId: 'rock', nativeItemId: 2 }
  ]), /sudah dipakai/);
  assert.throws(() => createItemRegistry([
    { localItemId: 'water', frame: { framesX: 8, framesY: 4, frameX: 8, frameY: 0 } }
  ]), /indeks frame/);
});

test('replacing an item releases its previous numeric ID', () => {
  const registry = createItemRegistry([{ localItemId: 'dirt', nativeItemId: 2 }]);
  registry.register({ localItemId: 'dirt', nativeItemId: 10 }, { replace: true });
  assert.equal(registry.get(2), null);
  assert.equal(registry.get(10).localItemId, 'dirt');
});
