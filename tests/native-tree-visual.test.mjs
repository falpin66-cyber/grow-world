import test from "node:test";
import assert from "node:assert/strict";
import { resolveNativeTreeVisual, resolveNativeTreeSpriteLayers } from "../src/renderer/NativeTreeVisual.js";

const item = {
  numericId: 123,
  texture: "tiles/trees.rttex",
  nativeInfo: {
    textureFileName: "tiles/trees.rttex",
    textureX: 4, textureY: 2,
    seedBaseSprite: 11, seedOverlaySprite: 12,
    treeBaseSprite: 21, treeOverlaySprite: 22,
    baseColor: 0xff123456, overlayColor: 0xffabcdef, growTime: 3600
  }
};

test("resolves native growInfo sprite IDs without treating them as atlas coordinates", () => {
  const visual = resolveNativeTreeVisual(item);
  assert.equal(visual.nativeItemId, 123);
  assert.equal(visual.seedBaseSprite, 11);
  assert.equal(visual.treeOverlaySprite, 22);
  assert.equal(visual.growTimeSeconds, 3600);
  assert.equal(visual.textureX, 4);
  assert.equal(visual.textureY, 2);
});

test("does not draw native tree layers without an explicit verified frame map", () => {
  assert.equal(resolveNativeTreeSpriteLayers(item, 3, null), null);
  assert.equal(resolveNativeTreeSpriteLayers(item, 3, {items:{}}), null);
});

test("resolves tree base and overlay only when mapped frame IDs match", () => {
  const frameMap = {items:{"123":{
    texture:"tiles/trees.png",
    treeBase:{frame:21,x:0,y:0,w:32,h:32,destination:{x:-0.5,y:-1,w:1,h:1}},
    treeOverlay:{frame:22,x:32,y:0,w:32,h:32,destination:{x:-0.5,y:-1,w:1,h:1}}
  }}};
  const layers = resolveNativeTreeSpriteLayers(item, 3, frameMap);
  assert.equal(layers.role, "tree");
  assert.equal(layers.base.frame, 21);
  assert.equal(layers.overlay.frame, 22);
  assert.equal(layers.texture, "tiles/trees.png");
  assert.deepEqual(layers.base.destination, {x:-0.5,y:-1,w:1,h:1});
  assert.equal(resolveNativeTreeSpriteLayers(item, 3, {
    items:{"123":{...frameMap.items["123"],treeBase:{...frameMap.items["123"].treeBase,frame:99}}}
  }), null);
});

test("rejects malformed growInfo instead of fabricating sprite data", () => {
  assert.equal(resolveNativeTreeVisual({nativeInfo:{seedBaseSprite:-1}}), null);
  assert.equal(resolveNativeTreeVisual({nativeInfo:{seedBaseSprite:0}}), null);
});
