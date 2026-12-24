import test from "node:test";import assert from "node:assert/strict";import{buildNativeFindResults}from"../src/systems/NativeFindIndex.js";
const db={items:[{id:2,name:"Dirt",actionType:17,collisionType:1,rarity:1,textureFileName:"dirt.rttex"},{id:14,name:"Cave Background",actionType:18,collisionType:0,rarity:2},{id:20,name:"Some Seed",actionType:19,collisionType:0,rarity:1}]};
test("find returns tile candidates with role and rarity tier",()=>{const r=buildNativeFindResults(db,"dirt");assert.equal(r.total,1);assert.equal(r.results[0].nativeId,2);assert.equal(r.results[0].role,"Normal");assert.equal(r.results[0].tier,1);});
test("block finder excludes seed records",()=>{const r=buildNativeFindResults(db,"");assert.deepEqual(r.results.map(x=>x.nativeId),[2,14]);assert.equal(r.total,2);});
