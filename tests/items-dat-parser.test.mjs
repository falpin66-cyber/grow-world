import test from "node:test";
import assert from "node:assert/strict";
import { parseItemsDat, toNativeCatalogDefinitions } from "../src/systems/ItemsDatParser.js";

function makeV24Fixture() {
  const chunks=[];
  const push=(...values)=>chunks.push(...values);
  const u8=n=>push(n&255);
  const u16=n=>{u8(n);u8(n>>8);};
  const u32=n=>{u8(n);u8(n>>8);u8(n>>16);u8(n>>24);};
  const str=s=>{const b=[...new TextEncoder().encode(s)];u16(b.length);push(...b);};
  const encrypted=(s,id)=>{const b=[...s].map((c,i)=>c.charCodeAt(0)^"PBG892FXX982ABC*".charCodeAt((i+id)%16));u16(b.length);push(...b);};
  u16(24);u32(1);
  u32(0);u16(0x2001);u8(1);u8(2);encrypted("Test Block",0);
  str("tiles/test.rttex");u32(123);u8(0);u32(0);
  u8(3);u8(4);u8(5);u8(0);u8(1);u8(4);u32(100);u8(0);u16(7);u8(200);
  str("file");u32(456);u32(0);str("");str("");str("");str("");
  u8(1);u8(2);u8(3);u8(4);u32(0);u32(0);u32(0);u32(60);
  u16(0);u16(0);str("");str("");str("");push(...Array(80).fill(0));
  str("punch");push(...Array(13+4+4+25).fill(0));str("");str("");push(...Array(4+4+9+2).fill(0));str("Fixture description");u16(12);u16(34);u8(0);
  return new Uint8Array(chunks);
}

test("parses a v24 item and preserves native numeric fields",()=>{
  const parsed=parseItemsDat(makeV24Fixture());
  assert.equal(parsed.version,24);
  assert.equal(parsed.itemCount,1);
  assert.equal(parsed.items[0].name,"Test Block");
  assert.equal(parsed.items[0].collisionType,1);
  assert.equal(parsed.items[0].blockHealth,4);
  assert.equal(parsed.items[0].flags.flippable,true);
  assert.equal(parsed.items[0].description,"Fixture description");
  assert.deepEqual(parsed.items[0].splice,[12,34]);
});

test("creates catalog definitions for every parsed item without guessing category",()=>{
  const parsed=parseItemsDat(makeV24Fixture());
  const [definition]=toNativeCatalogDefinitions(parsed,[{id:"existing_test",numericId:0,name:"Existing Test",category:"block",properties:{tile:true}}]);
  assert.equal(definition.id,"existing_test");
  assert.equal(definition.numericId,0);
  assert.equal(definition.category,"block");
  assert.equal(definition.properties.tile,true);
  assert.equal(definition.properties.collisionType,1);
  assert.deepEqual(definition.properties.spliceSeedIds,[12,34]);
  assert.deepEqual(definition.properties.nativeGrowVisual,{
    seedBaseSprite:1,seedOverlaySprite:2,treeBaseSprite:3,treeOverlaySprite:4,
    baseColor:0,overlayColor:0,growTimeSeconds:60
  });
  assert.equal(definition.nativeInfo.name,"Test Block");
  const [newDefinition]=toNativeCatalogDefinitions(parsed);
  assert.equal(newDefinition.category,"tool");
  assert.equal(newDefinition.placeable,false);
  assert.equal(newDefinition.breakable,false);
});

test("native modFlag is preserved but not guessed as an unbreakable rule",()=>{
 const db={items:[{id:7,name:"Flagged Tile",actionType:17,material:2,rarity:1,flags:{modFlag:true}}]};
 const [definition]=toNativeCatalogDefinitions(db);
 assert.equal(definition.placeable,true);
 assert.equal(definition.breakable,true);
});
test("rejects unsupported versions and truncated data",()=>{
  assert.throws(()=>parseItemsDat(new Uint8Array([25,0,1,0,0,0])),/Unsupported/);
  assert.throws(()=>parseItemsDat(new Uint8Array([24,0,1,0,0,0])),/truncated/);
});
