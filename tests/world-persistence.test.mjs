import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorldSaveEnvelope, validateWorldSaveEnvelope } from '../src/systems/WorldPersistence.js';

const document = { schemaVersion: 1, name: 'START', width: 1, height: 1, blocks: [[null,null,0,0,0,0,0,0]] };

test('world save envelope preserves vending, locks and block damage', () => {
  const envelope = createWorldSaveEnvelope({
    worldName: 'start',
    worldDocument: document,
    worldLockedBy: 'Owner',
    worldLockState: null,
    tileLockStates: { '4:5': { ownerId: 'Owner', x: 4, y: 5 } },
    vendingMachines: { '6:7': { ownerId: 'Owner', stockItemId: 'dirt', stockCount: 3, pricePerItem: 2, earnings: 4 } },
    blockDamage: [['fg:8:9', 2]],
    droppedItems: [{ itemId: 'dirt', quantity: 3, x: 120, y: 240, vx: 1, vy: 0 }]
  });
  const restored = validateWorldSaveEnvelope(envelope, 'START');
  assert.equal(restored.vendingMachines['6:7'].stockCount, 3);
  assert.equal(restored.tileLockStates['4:5'].ownerId, 'Owner');
  assert.deepEqual(restored.blockDamage, [['fg:8:9', 2]]);
  assert.equal(restored.droppedItems[0].itemId, 'dirt');
  assert.equal(restored.droppedItems[0].quantity, 3);
});

test('rejects a save document belonging to another world', () => {
  assert.throws(() => validateWorldSaveEnvelope({
    schemaVersion: 2,
    worldDocument: { ...document, name: 'OTHER' }
  }, 'START'), /berasal dari world yang berbeda/);
});

test('drops malformed lock coordinates and malformed damage entries', () => {
  const restored = validateWorldSaveEnvelope({
    tileLockStates: {
      '4:5': { ownerId: 'Owner', x: 4, y: 5 },
      'bad-key': { ownerId: 'Owner', x: 1, y: 1 }
    },
    blockDamage: [['fg:8:9', 2], ['bg:8:9', 9], ['oops', 2]]
  }, 'START');
  assert.deepEqual(Object.keys(restored.tileLockStates), ['4:5']);
  assert.deepEqual(restored.blockDamage, [['fg:8:9', 2]]);
});

test('rejects malformed vending state rather than restoring an unusable machine', () => {
  assert.throws(() => validateWorldSaveEnvelope({
    vendingMachines: { '2:3': { stockCount: 5, stockItemId: null, pricePerItem: 0 } }
  }, 'START'));
});

test('accepts legacy 2D saves while normalizing their side-state maps', () => {
  const legacy = validateWorldSaveEnvelope({
    tiles: [[null]], bgTiles: [[null]],
    tileLockStates: {}, vendingMachines: {}
  }, 'LEGACY');
  assert.equal(legacy.worldName, 'LEGACY');
  assert.deepEqual(legacy.vendingMachines, {});
});
