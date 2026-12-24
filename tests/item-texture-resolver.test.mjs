import test from 'node:test';
import assert from 'node:assert/strict';
import { createItemCatalog } from '../src/systems/ItemCatalog.js';
import { resolveItemTextureRegistry, getItemTextureStatus } from '../src/systems/ItemTextureResolver.js';

test('resolves registry texture by stable local item ID', () => {
  const catalog = createItemCatalog([{ id: 'dirt', name: 'Dirt', category: 'block' }]);
  const report = resolveItemTextureRegistry(catalog, {
    items: [{ key: 'dirt_sprite', localItemId: 'dirt', texture: './assets/items/tiles/dirt.rttex', flipY: true }]
  });
  assert.equal(report.resolved, 1);
  assert.equal(catalog.get('dirt').texture, './assets/items/tiles/dirt.rttex');
  assert.equal(getItemTextureStatus(catalog, 'dirt').status, 'registered');
});

test('does not create catalog entries for unknown local IDs', () => {
  const catalog = createItemCatalog([{ id: 'dirt' }]);
  const report = resolveItemTextureRegistry(catalog, {
    items: [{ key: 'missing', localItemId: 'unknown_item', texture: './assets/missing.rttex' }]
  });
  assert.equal(report.resolved, 0);
  assert.equal(report.unresolved[0].reason, 'item_not_in_catalog');
  assert.equal(catalog.has('unknown_item'), false);
});

test('reports duplicate keys/local IDs without overriding first mapping', () => {
  const catalog = createItemCatalog([{ id: 'dirt' }, { id: 'grass' }]);
  const report = resolveItemTextureRegistry(catalog, {
    items: [
      { key: 'tile', localItemId: 'dirt', texture: './assets/dirt.rttex' },
      { key: 'tile', localItemId: 'grass', texture: './assets/grass.rttex' }
    ]
  });
  assert.equal(report.resolved, 1);
  assert.equal(report.duplicates.length, 1);
  assert.equal(catalog.get('grass').texture, null);
});

test('rejects external or traversal texture paths', () => {
  const catalog = createItemCatalog([{ id: 'dirt' }]);
  assert.throws(() => resolveItemTextureRegistry(catalog, {
    items: [{ key: 'dirt', localItemId: 'dirt', texture: '../outside.rttex' }]
  }), /Path texture harus relatif/);
});

test('reports missing texture separately from unknown item', () => {
  const catalog = createItemCatalog([{ id: 'grass' }]);
  assert.equal(getItemTextureStatus(catalog, 'grass').status, 'missing_texture');
  assert.equal(getItemTextureStatus(catalog, 'not_here').status, 'unknown_item');
});

test('validates optional native numeric ID against catalog without remapping', () => {
  const catalog = createItemCatalog([{ id: 'dirt', numericId: 2 }]);
  const ok = resolveItemTextureRegistry(catalog, { items: [
    { key: 'dirt', localItemId: 'dirt', nativeItemId: 2, texture: './assets/dirt.rttex' }
  ]});
  assert.equal(ok.resolved, 1);
  assert.equal(catalog.get('dirt').numericId, 2);
  const mismatch = resolveItemTextureRegistry(catalog, { items: [
    { key: 'wrong', localItemId: 'dirt', nativeItemId: 3, texture: './assets/wrong.rttex' }
  ]});
  assert.equal(mismatch.resolved, 0);
  assert.equal(mismatch.unresolved[0].reason, 'native_item_id_mismatch');
  assert.equal(catalog.get('dirt').numericId, 2);
});

test('rejects invalid native item IDs in texture registry', () => {
  const catalog = createItemCatalog([{ id: 'dirt', numericId: 2 }]);
  assert.throws(() => resolveItemTextureRegistry(catalog, { items: [
    { key: 'dirt', localItemId: 'dirt', nativeItemId: -1, texture: './assets/dirt.rttex' }
  ]}), /unsigned 32-bit/);
});
