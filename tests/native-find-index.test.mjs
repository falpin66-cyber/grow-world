import test from "node:test";
import assert from "node:assert/strict";
import {buildNativeFindResults,getNativeFindFacets} from "../src/systems/NativeFindIndex.js";
const db={items:[
{id:2,name:"Dirt",actionType:17,collisionType:1,rarity:1,textureFileName:"dirt.rttex",textureHash:44,textureX:3,textureY:4,renderType:5},
{id:14,name:"Cave Background",actionType:18,collisionType:0,rarity:2},
{id:20,name:"Some Seed",actionType:19,collisionType:0,rarity:1},
{id:2978,name:"Vending Machine",actionType:62,collisionType:0,rarity:999},
{id:40,name:"Foreground Glass",actionType:17,collisionType:1,rarity:2,flags:{foreground:true}}
]};
test("find returns tile candidates with role, rarity and native texture metadata",()=>{
 const r=buildNativeFindResults(db,"dirt");assert.equal(r.total,1);assert.equal(r.results[0].nativeId,2);
 assert.equal(r.results[0].role,"Normal");assert.equal(r.results[0].tier,1);assert.equal(r.results[0].textureHash,44);
 assert.equal(r.results[0].textureX,3);assert.equal(r.results[0].textureY,4);assert.equal(r.results[0].renderType,5);
});
test("find filters exact role, tier, category and layer",()=>{
 assert.deepEqual(buildNativeFindResults(db,"",{role:"Normal"}).results.map(x=>x.nativeId),[2,40]);
 assert.deepEqual(buildNativeFindResults(db,"",{tier:2}).results.map(x=>x.nativeId),[14,40]);
 assert.deepEqual(buildNativeFindResults(db,"",{category:"background"}).results.map(x=>x.nativeId),[14]);
 assert.deepEqual(buildNativeFindResults(db,"",{layer:"foreground"}).results.map(x=>x.nativeId),[40]);
});
test("finder excludes seed and facets are derived only from tile records",()=>{
 const r=buildNativeFindResults(db,"");assert.deepEqual(r.results.map(x=>x.nativeId),[14,2,2978,40].sort((a,b)=>String(db.items.find(i=>i.id===a).name).localeCompare(String(db.items.find(i=>i.id===b).name))));
 assert.equal(r.total,4);assert(!r.results.some(x=>x.nativeId===20));
 const f=getNativeFindFacets(db);assert(f.roles.includes("VendingMachine"));assert(f.tiers.includes(999));assert(!f.roles.includes("Seed"));
});

import { parseNativeFindQuery } from "../src/systems/NativeFindQuery.js";

test("find command resolves filter values without case sensitivity", () => {
  const parsed = parseNativeFindQuery("dirt role=normal tier=1", {
    role: ["Normal", "Background"],
    tier: [1, 2],
    category: ["block"],
    layer: ["foreground"]
  });
  assert.equal(parsed.search, "dirt");
  assert.deepEqual({ ...parsed.filters }, {
    role: "Normal", tier: "1", category: "all", layer: "all"
  });
});

test("unknown find filters remain searchable instead of silently clearing results", () => {
  const parsed = parseNativeFindQuery("role=unknown glass", {
    role: ["Normal"], tier: [1], category: ["block"], layer: ["foreground"]
  });
  assert.equal(parsed.search, "role=unknown glass");
  assert.equal(parsed.filters.role, "all");
});

test("find query ignores blank input and keeps ordinary search tokens", () => {
  const parsed = parseNativeFindQuery("   glass   42   ", {});
  assert.equal(parsed.search, "glass 42");
  assert.deepEqual({ ...parsed.filters }, {
    role: "all", tier: "all", category: "all", layer: "all"
  });
});
