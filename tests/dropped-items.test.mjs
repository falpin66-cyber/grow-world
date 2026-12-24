import test from 'node:test';
import assert from 'node:assert/strict';
import { addDroppedItem, collectNearbyDroppedItems, normalizeDroppedItems, stepDroppedItems } from '../src/systems/DroppedItems.js';

test('adds and merges nearby drops of the same item', () => {
  let drops = addDroppedItem([], { itemId: 'dirt', quantity: 2, x: 100, y: 120 });
  drops = addDroppedItem(drops, { itemId: 'dirt', quantity: 3, x: 106, y: 120 });
  assert.equal(drops.length, 1);
  assert.equal(drops[0].quantity, 5);
});

test('keeps different item types as separate world drops', () => {
  const drops = addDroppedItem([{ itemId: 'dirt', quantity: 1, x: 0, y: 0 }], { itemId: 'grass', x: 0, y: 0 });
  assert.deepEqual(drops.map(drop => drop.itemId), ['dirt', 'grass']);
});

test('collects only drops inside pickup radius', () => {
  const drops = [
    { itemId: 'dirt', quantity: 2, x: 10, y: 10 },
    { itemId: 'grass', quantity: 1, x: 200, y: 200 }
  ];
  const result = collectNearbyDroppedItems(drops, 12, 12, 24);
  assert.equal(result.collected.length, 1);
  assert.equal(result.collected[0].quantity, 2);
  assert.equal(result.remaining.length, 1);
});

test('applies gravity and settles a drop on a solid surface', () => {
  const drops = stepDroppedItems([{ itemId: 'dirt', quantity: 1, x: 20, y: 20, vy: 2 }], {
    isSolid: (x, y) => y >= 25
  });
  assert.equal(drops[0].vy, 0);
  assert.ok(drops[0].y <= 20);
});

test('discards malformed entries and bounds quantity and coordinates', () => {
  const drops = normalizeDroppedItems([
    { itemId: 'dirt', quantity: -1, x: 0, y: 0 },
    { itemId: '__proto__', quantity: 1, x: 0, y: 0 },
    { itemId: 'grass', quantity: 1, x: 100001, y: 0 },
    { itemId: 'rock', quantity: 2, x: 5, y: 5 }
  ]);
  assert.equal(drops.length, 1);
  assert.equal(drops[0].itemId, 'rock');
});

test('prevents the dropper from immediately collecting a newly dropped item', () => {
  let drops = addDroppedItem([], { itemId: 'dirt', quantity: 1, x: 10, y: 10, pickupDelay: 30 });
  assert.equal(collectNearbyDroppedItems(drops, 10, 10, 24).collected.length, 0);
  for (let i = 0; i < 30; i++) drops = stepDroppedItems(drops, { isSolid: () => true });
  assert.equal(collectNearbyDroppedItems(drops, 10, 10, 24).collected.length, 1);
});
