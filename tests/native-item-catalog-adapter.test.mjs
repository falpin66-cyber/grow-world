import test from "node:test";
import assert from "node:assert/strict";
import {
  createNativeItemCatalog,
  mapNativeItemToCatalogDefinition,
  mergeNativeItemsIntoCatalog
} from "../src/systems/NativeItemCatalogAdapter.js";
import { ItemCatalog } from "../src/systems/ItemCatalog.js";

const sample = {
  id: 42,
  name: "Example Block",
  actionType: 17,
  material: 1,
  collisionType: 1,
  rarity: 8,
  textureFileName: "object.rttex",
  textureHash: 123456,
  textureX: 3,
  textureY: 4,
  renderType: 0,
  texturePath2: "overlay.rttex",
  description: "Native description",
  flags: { foreground: true, editable: true }
};

test("maps native IDs, classification, rarity and metadata without guessing texture paths", () => {
  const definition = mapNativeItemToCatalogDefinition(sample);
  assert.equal(definition.numericId, 42);
  assert.equal(definition.category, "block");
  assert.equal(definition.rarity, 8);
  assert.equal(definition.texture, null);
  assert.equal(definition.placeable, true);
  assert.equal(definition.properties.nativeTexture.fileName, "object.rttex");
  assert.equal(definition.properties.nativeTexture.textureX, 3);
  assert.equal(definition.properties.nativeTexture.textureY, 4);
  assert.equal(definition.nativeInfo.textureHash, 123456);
  assert.equal(definition.nativeInfo.description, "Native description");
});

test("unknown action types remain non-placeable and retain their raw enum", () => {
  const definition = mapNativeItemToCatalogDefinition({ ...sample, id: 43, actionType: 250 });
  assert.equal(definition.category, "other");
  assert.equal(definition.placeable, false);
  assert.equal(definition.nativeInfo.actionType, 250);
  assert.equal(definition.properties.nativeClassification.actionTypeKnown, false);
});

test("creates a catalog searchable by native numeric ID", () => {
  const catalog = createNativeItemCatalog({ version: 24, items: [sample] });
  assert.equal(catalog.size, 1);
  assert.equal(catalog.get(42).name, "Example Block");
  assert.equal(catalog.get("native_item_42").numericId, 42);
});

test("rejects duplicate native IDs before catalog mutation", () => {
  assert.throws(() => createNativeItemCatalog({ items: [sample, sample] }), /Duplicate native item ID/);
});

test("merges native records into an existing catalog", () => {
  const catalog = new ItemCatalog([{ id: "local", name: "Local item" }]);
  const merged = mergeNativeItemsIntoCatalog(catalog, { items: [sample] });
  assert.equal(merged.length, 1);
  assert.equal(catalog.get(42).source, "items.dat");
  assert.equal(catalog.get("local").name, "Local item");
});

test("rejects malformed database and invalid native IDs", () => {
  assert.throws(() => createNativeItemCatalog({}), /items\[\]/);
  assert.throws(() => mapNativeItemToCatalogDefinition({ ...sample, id: -1 }), /unsigned 32-bit/);
});
