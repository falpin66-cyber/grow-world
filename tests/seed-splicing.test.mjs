import test from "node:test";
import assert from "node:assert/strict";
import { findNativeSpliceResult, spliceTree } from "../src/systems/SeedSplicing.js";

const database={items:[
 {id:10,name:"Seed A",actionType:19,growTime:60,splice:[0,0]},
 {id:11,name:"Seed B",actionType:19,growTime:80,splice:[0,0]},
 {id:12,name:"Hybrid Tree Seed",actionType:19,growTime:120,splice:[10,11]},
 {id:13,name:"Wrong Type",actionType:17,growTime:90,splice:[10,11]},
 {id:14,name:"Duplicate Recipe",actionType:19,growTime:120,splice:[11,10]}
]};

test("native splice lookup accepts either input order and rejects ambiguous recipes",()=>{
 assert.equal(findNativeSpliceResult({...database,items:database.items.slice(0,3)},"native_10",11).itemId,12);
 assert.equal(findNativeSpliceResult(database,10,11),null);
 assert.equal(findNativeSpliceResult(database,10,10),null);
 assert.equal(findNativeSpliceResult(database,"not-a-seed",11),null);
});

test("splicing replaces planted seed and restarts its native grow timer",()=>{
 const trees=[{id:"t1",seedItemId:"native_10",harvestItemId:"native_10",x:4,y:8,plantedAt:100,growTimeMs:60000}];
 const result=spliceTree(trees,{x:4,y:8,resultItemId:12,growTimeSeconds:120,now:500});
 assert.equal(result.tree.seedItemId,"native_12");
 assert.equal(result.tree.plantedAt,500);
 assert.equal(result.tree.growTimeMs,120000);
 assert.equal(result.tree.spliced,true);
 assert.equal(trees[0].seedItemId,"native_10");
});

test("splicing rejects missing or already-spliced trees",()=>{
 assert.throws(()=>spliceTree([],{x:1,y:2,resultItemId:12,growTimeSeconds:60}),/tidak ditemukan/);
 assert.throws(()=>spliceTree([{x:1,y:2,spliced:true}],{x:1,y:2,resultItemId:12,growTimeSeconds:60}),/sudah pernah/);
});
