import test from "node:test";import assert from "node:assert/strict";import{createVendingMachineState,configureVendingMachine,purchaseVendingStock,collectVendingEarnings}from"../src/systems/VendingMachine.js";
test("configures stock and price",()=>{const s=configureVendingMachine(createVendingMachineState(),{ownerId:"Owner",stockItemId:"dirt",stockCount:20,pricePerItem:2});assert.equal(s.stockCount,20);assert.equal(s.pricePerItem,2);});
test("rejects unauthorized configuration and nonempty relisting",()=>{const s=configureVendingMachine(createVendingMachineState(),{ownerId:"Owner",stockItemId:"dirt",stockCount:2,pricePerItem:1});assert.throws(()=>configureVendingMachine(s,{ownerId:"Other",stockItemId:"rock",stockCount:2,pricePerItem:1}));assert.throws(()=>configureVendingMachine(s,{ownerId:"Owner",stockItemId:"rock",stockCount:2,pricePerItem:1}));});
test("sells stock for WL and tracks earnings",()=>{const s=configureVendingMachine(createVendingMachineState(),{ownerId:"Owner",stockItemId:"dirt",stockCount:5,pricePerItem:3});const sale=purchaseVendingStock(s,{quantity:2,buyerCurrency:10});assert.equal(sale.buyerCurrency,4);assert.equal(sale.state.stockCount,3);assert.equal(sale.state.earnings,6);const collected=collectVendingEarnings(sale.state,"Owner");assert.equal(collected.amount,6);assert.equal(collected.state.earnings,0);});
test("rejects insufficient funds, stock and unauthorized collection",()=>{const s=configureVendingMachine(createVendingMachineState(),{ownerId:"Owner",stockItemId:"dirt",stockCount:1,pricePerItem:5});assert.throws(()=>purchaseVendingStock(s,{quantity:1,buyerCurrency:4}),/Not enough/);assert.throws(()=>purchaseVendingStock(s,{quantity:2,buyerCurrency:10}),/stock/);assert.throws(()=>collectVendingEarnings(s,"Other"),/owner/);});

test("rejects invalid owners, stock state and unsafe integer values",()=>{
 assert.throws(()=>configureVendingMachine(createVendingMachineState(),{ownerId:" ",stockItemId:"dirt",stockCount:1,pricePerItem:1}),/owner/i);
 assert.throws(()=>createVendingMachineState({stockCount:-1}),/Stock/);
 assert.throws(()=>createVendingMachineState({earnings:Number.MAX_SAFE_INTEGER+1}),/Earnings/);
 assert.throws(()=>createVendingMachineState({stockCount:2,pricePerItem:1}),/Incomplete/);
});
test("rejects purchases that would overflow vending earnings",()=>{
 const s=createVendingMachineState({ownerId:"Owner",stockItemId:"dirt",stockCount:2,pricePerItem:1,earnings:Number.MAX_SAFE_INTEGER});
 assert.throws(()=>purchaseVendingStock(s,{quantity:1,buyerCurrency:1}),/earnings limit/i);
});
test("rejects unsafe purchase totals and negative buyer balances",()=>{
 const s=createVendingMachineState({ownerId:"Owner",stockItemId:"dirt",stockCount:2,pricePerItem:Number.MAX_SAFE_INTEGER});
 assert.throws(()=>purchaseVendingStock(s,{quantity:2,buyerCurrency:Number.MAX_SAFE_INTEGER}),/too large/i);
 assert.throws(()=>purchaseVendingStock(s,{quantity:1,buyerCurrency:-1}),/Buyer currency/);
});
test("does not allow collecting earnings under an empty actor identity",()=>{
 const s=createVendingMachineState({ownerId:"Owner",stockItemId:"dirt",stockCount:1,pricePerItem:1,earnings:4});
 assert.throws(()=>collectVendingEarnings(s," "),/owner/i);
});
