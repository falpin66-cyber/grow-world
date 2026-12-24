import test from "node:test";
import assert from "node:assert/strict";
import { buildNativeTextureManifest, searchNativeTextureManifest } from "../src/systems/NativeTextureManifest.js";

const db = { items: [
  { id: 2, name: "Dirt", actionType: 17, material: 2, textureFileName: "tiles/dirt.rttex", textureHash: 100, textureX: 3, textureY: 4, renderType: 5, texturePath2: "" },
  { id: 3, name: "Grass", actionType: 17, material: 2, textureFileName: "tiles/dirt.rttex", textureHash: 100, textureX: 4, textureY: 4, renderType: 5 },
  { id: 4, name: "Old Dirt", actionType: 17, material: 2, textureFileName: "tiles/dirt.rttex", textureHash: 101 },
  { id: 5, name: "Missing Hash", actionType: 17, textureFileName: "tiles/missing.rttex" },
  { id: 6, name: "Missing File", actionType: 17, textureHash: 200 },
  { id: 2, name: "Duplicate ID", actionType: 17, textureFileName: "tiles/other.rttex", textureHash: 300 }
] };

test("groups by exact texture filename and hash pair", () => {
  const manifest = buildNativeTextureManifest(db);
  assert.equal(manifest.groupCount, 3);
  assert.equal(manifest.groupedItems, 4);
  const sameFile = manifest.groups.filter(group => group.textureFileName === "tiles/dirt.rttex");
  assert.equal(sameFile.length, 2);
  assert.deepEqual(sameFile.map(group => group.textureHash), [100, 101]);
  assert.equal(sameFile[0].itemCount, 2);
});

test("records unresolved filename/hash metadata without inventing a mapping", () => {
  const manifest = buildNativeTextureManifest(db);
  assert.equal(manifest.unresolvedCount, 2);
  assert.deepEqual(manifest.unresolved[0].reasons, ["missing_or_invalid_texture_hash"]);
  assert.deepEqual(manifest.unresolved[1].reasons, ["missing_texture_filename"]);
});

test("reports duplicate native IDs while retaining source records", () => {
  const manifest = buildNativeTextureManifest(db);
  assert.deepEqual(manifest.duplicateNativeIds, [{ nativeId: 2, count: 2 }]);
  assert(manifest.groups.some(group => group.items.some(item => item.name === "Duplicate ID")));
});

test("keeps raw texture coordinates and does not infer atlas grids or frame coordinates", () => {
  const manifest = buildNativeTextureManifest(db);
  const dirt = manifest.groups.find(group => group.textureHash === 100).items[0];
  assert.equal(dirt.textureX, 3);
  assert.equal(dirt.textureY, 4);
  assert.equal("framesX" in dirt, false);
  assert.equal("frameX" in dirt, false);
});

test("searches texture filename, hash, item name, and native ID", () => {
  const manifest = buildNativeTextureManifest(db);
  assert.equal(searchNativeTextureManifest(manifest, "grass").total, 1);
  assert.equal(searchNativeTextureManifest(manifest, "101").groups[0].textureHash, 101);
  assert.equal(searchNativeTextureManifest(manifest, "tiles/dirt").total, 2);
  assert.equal(searchNativeTextureManifest(manifest, "2").total, 2);
});
