import test from 'node:test';
import assert from 'node:assert/strict';
import { loadPlayerGems, savePlayerGems, playerEconomyStorageKey, purchaseShopItem } from '../src/systems/PlayerEconomy.js';

function memoryStorage(){const values=new Map();return{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),values};}

test('grants initial gems once and persists wallet per player',()=>{
 const storage=memoryStorage();
 assert.equal(loadPlayerGems(storage,'Alice',10000),10000);
 assert.equal(loadPlayerGems(storage,'Alice',10000),10000);
 savePlayerGems(storage,'Alice',6500);
 assert.equal(loadPlayerGems(storage,'Alice',10000),6500);
 assert.notEqual(playerEconomyStorageKey('Alice'),playerEconomyStorageKey('Bob'));
 assert.equal(loadPlayerGems(storage,'Bob',10000),10000);
});

test('shop purchases debit exact price and reject insufficient balance',()=>{
 assert.deepEqual(purchaseShopItem(10000,2500,2),{balance:5000,total:5000});
 assert.throws(()=>purchaseShopItem(4999,2500,2),/Not enough Gems/);
 assert.throws(()=>purchaseShopItem(10000,Number.MAX_SAFE_INTEGER,2),/too large/i);
});

test('invalid balances and player keys are rejected or safely defaulted',()=>{
 const storage=memoryStorage();
 assert.throws(()=>savePlayerGems(storage,'Alice',-1),/balance/i);
 assert.throws(()=>loadPlayerGems(storage,'',10000),/key/i);
 storage.setItem(playerEconomyStorageKey('Alice'),JSON.stringify({schemaVersion:1,playerId:'alice',gems:-5}));
 assert.equal(loadPlayerGems(storage,'Alice',10000),0);
});
