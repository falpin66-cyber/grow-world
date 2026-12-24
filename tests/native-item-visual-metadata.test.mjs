import test from 'node:test';
import assert from 'node:assert/strict';
import { createItemCatalog } from '../src/systems/ItemCatalog.js';
import {
  CPP_ITEM_ID_MAX,
  normalizeNativeItemVisualMetadata,
  resolveNativeItemInfoForCatalog
} from '../src/systems/NativeItemVisualMetadata.js';

test('normalizes the verified ItemInfo visual and catalog fields', () => {
  const info = normalizeNativeItemVisualMetadata({
    m_itemID: 2, m_displayName: 'Dirt', m_fileName: 'tiles_page1.rttex',
    m_frameX: 3, m_frameY: 4, m_imageStorage: 7, m_layer: 1,
    m_collisionType: 1, m_hp: 4, m_flags: 12, m_flags2: 2,
    m_serverFlags: 5, m_rarity: 0, m_maxCanHold: 200,
    m_description: 'Ground block', m_secondaryTexture: 'secondary.rttex',
    m_layer2Coords: { x: 0.5, y: 1 }
  });
  assert.equal(info.m_itemID, 2);
  assert.equal(info.m_fileName, 'tiles_page1.rttex');
  assert.equal(info.m_frameX, 3);
  assert.equal(info.m_frameY, 4);
  assert.deepEqual(info.m_layer2Coords, { x: 0.5, y: 1 });
  assert.equal(Object.isFrozen(info), true);
});

test('joins native ItemInfo to an existing catalog numericId only', () => {
  const catalog = createItemCatalog([{ id: 'dirt', numericId: 2, name: 'Dirt' }]);
  const result = resolveNativeItemInfoForCatalog(catalog, { m_itemID: 2, m_displayName: 'Dirt' });
  assert.equal(result.status, 'matched');
  assert.equal(result.item.id, 'dirt');
});

test('does not invent catalog entries for unmapped native IDs', () => {
  const catalog = createItemCatalog([{ id: 'dirt', numericId: 2 }]);
  const result = resolveNativeItemInfoForCatalog(catalog, { m_itemID: 5000 });
  assert.equal(result.status, 'unmapped_numeric_id');
  assert.equal(catalog.size, 1);
});

test('validates ItemInfo integer widths', () => {
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_itemID: CPP_ITEM_ID_MAX + 1 }), RangeError);
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_frameX: 256 }), RangeError);
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_layer: 128 }), RangeError);
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_flags: 32768 }), RangeError);
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_serverFlags: 65536 }), RangeError);
});

test('rejects invalid secondary texture coordinates', () => {
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_layer2Coords: { x: 'bad', y: 0 } }), TypeError);
});
