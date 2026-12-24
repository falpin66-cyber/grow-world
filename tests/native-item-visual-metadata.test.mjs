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
    m_type: 1, m_material: 2, m_element: 3, m_visualEffect: 4, m_cook: 5,
    m_frameX: 3, m_frameY: 4, m_imageStorage: 7, m_layer: 1,
    m_clientData: [1,2,3], m_growInfo: { m_seed: [12,13], m_maxFruit: 4 },
    m_petName: ['Buddy'], m_goodieInfo: [{m_minCount:1,m_maxCount:2,m_itemID:4,m_chance:0.5,m_flags:1}], m_itemEffects:['sparkle'], m_numEffects:1,
    m_collisionType: 1, m_hp: 4, m_flags: 12, m_flags2: 2,
    m_serverFlags: 5, m_rarity: 0, m_maxCanHold: 200,
    m_description: 'Ground block', m_secondaryTexture: 'secondary.rttex',
    m_layer2Coords: { x: 0.5, y: 1 }
  });
  assert.equal(info.m_itemID, 2);
  assert.equal(info.m_fileName, 'tiles_page1.rttex');
  assert.equal(info.m_frameX, 3);
  assert.equal(info.m_frameY, 4);
  assert.equal(info.m_visualEffect, 4);
  assert.equal(info.m_collisionType, 1);
  assert.equal(info.m_hp, 4);
  assert.equal(info.m_growInfo.m_seed[0], 12);
  assert.equal(info.m_goodieInfo[0].m_itemID, 4);
  assert.equal(info.m_itemEffects[0], 'sparkle');
  assert.deepEqual(info.m_layer2Coords, { x: 0.5, y: 1 });
  assert.equal(Object.isFrozen(info), true);
});

test('joins native ItemInfo to an existing catalog numericId only', () => {
  const catalog = createItemCatalog([{ id: 'dirt', numericId: 2, name: 'Dirt' }]);
  const result = resolveNativeItemInfoForCatalog(catalog, { m_itemID: 2, m_displayName: 'Dirt' });
  assert.equal(result.status, 'matched');
  assert.equal(result.item.id, 'dirt');
  assert.equal(result.item.nativeInfo.m_hp, 0);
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

test('attaches native metadata to matched catalog entries', () => {
 const catalog=createItemCatalog([{id:'stone',numericId:10,name:'Stone',rarity:2}]);
 const result=resolveNativeItemInfoForCatalog(catalog,{m_itemID:10,m_hp:7,m_rarity:4,m_description:'Native description'});
 assert.equal(result.item.nativeInfo.m_hp,7);assert.equal(catalog.get('stone').rarity,4);assert.equal(catalog.get('stone').description,'Native description');
});
test('rejects malformed fixed arrays',()=>{assert.throws(()=>normalizeNativeItemVisualMetadata({m_clientData:Array(16).fill(0)}),TypeError);assert.throws(()=>normalizeNativeItemVisualMetadata({m_goodieInfo:[null]}),TypeError);});
test('rejects invalid secondary texture coordinates', () => {
  assert.throws(() => normalizeNativeItemVisualMetadata({ m_layer2Coords: { x: 'bad', y: 0 } }), TypeError);
});
