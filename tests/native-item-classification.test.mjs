import test from "node:test";
import assert from "node:assert/strict";
import { resolveNativeItemClassification, NATIVE_ACTION_TYPE_NAMES, NATIVE_COLLISION_TYPE_NAMES } from "../src/systems/NativeItemClassification.js";

test("maps the verified native action type and collision enums",()=>{
  assert.equal(NATIVE_ACTION_TYPE_NAMES[17],"Normal");
  assert.equal(NATIVE_ACTION_TYPE_NAMES[18],"Background");
  assert.equal(NATIVE_ACTION_TYPE_NAMES[19],"Seed");
  assert.equal(NATIVE_ACTION_TYPE_NAMES[20],"Clothes");
  assert.equal(NATIVE_COLLISION_TYPE_NAMES[1],"Solid");
  assert.equal(NATIVE_COLLISION_TYPE_NAMES[13],"FriendsEntrance");
});

test("classifies common item families without relying on display names",()=>{
  assert.equal(resolveNativeItemClassification({actionType:17,collisionType:1}).category,"block");
  assert.equal(resolveNativeItemClassification({actionType:18,collisionType:0}).category,"background");
  assert.equal(resolveNativeItemClassification({actionType:2,collisionType:3}).category,"door");
  assert.equal(resolveNativeItemClassification({actionType:3,collisionType:1}).category,"lock");
  assert.equal(resolveNativeItemClassification({actionType:19,collisionType:0}).category,"seed");
  assert.equal(resolveNativeItemClassification({actionType:20,collisionType:0}).category,"clothing");
  assert.equal(resolveNativeItemClassification({actionType:62,collisionType:0}).isTileLike,true);
  assert.equal(resolveNativeItemClassification({actionType:40,collisionType:0}).isTileLike,false);
  assert.equal(resolveNativeItemClassification({actionType:64,collisionType:0}).isTileLike,true);
});

test("preserves unknown action and collision values without guessing",()=>{
  const result=resolveNativeItemClassification({actionType:145,collisionType:14});
  assert.equal(result.category,"other");
  assert.equal(result.actionTypeKnown,false);
  assert.equal(result.actionTypeName,null);
  assert.equal(result.collisionTypeKnown,false);
  assert.equal(result.collisionTypeName,null);
  assert.equal(resolveNativeItemClassification({actionType:30,collisionType:0}).isTileLike,false);
});

test("keeps foreground flag separate from the action type layer",()=>{
  const result=resolveNativeItemClassification({actionType:17,collisionType:1,flags:{foreground:false}});
  assert.equal(result.layer,"foreground");
  assert.equal(result.foregroundFlag,false);
});
