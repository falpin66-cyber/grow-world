function positiveInteger(value,name){
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<=0)throw new RangeError(name+" must be a positive integer");
  return n;
}
function nonNegativeSafeInteger(value,name){
  const n=Number(value);
  if(!Number.isSafeInteger(n)||n<0)throw new RangeError(name+" must be a non-negative safe integer");
  return n;
}
export function createVendingMachineState(raw={}){
  const stockCount=raw.stockCount===undefined?0:nonNegativeSafeInteger(raw.stockCount,"Stock");
  const pricePerItem=raw.pricePerItem===undefined?0:nonNegativeSafeInteger(raw.pricePerItem,"Price");
  const earnings=raw.earnings===undefined?0:nonNegativeSafeInteger(raw.earnings,"Earnings");
  const ownerId=String(raw.ownerId??"").trim();
  const stockItemId=raw.stockItemId?String(raw.stockItemId).trim()||null:null;
  if(stockCount>0&&(!stockItemId||pricePerItem<=0||!ownerId))throw new Error("Incomplete vending listing.");
  return Object.freeze({ownerId,stockItemId,stockCount,pricePerItem,earnings});
}
export function configureVendingMachine(state,{ownerId,stockItemId,stockCount,pricePerItem}){
  const s=createVendingMachineState(state),actor=String(ownerId??"").trim();
  if(!actor)throw new Error("A vending owner is required.");
  if(s.ownerId&&s.ownerId!==actor)throw new Error("Only the vending owner can configure this machine.");
  if(s.stockCount>0)throw new Error("Empty the current stock before changing the listing.");
  const item=String(stockItemId??"").trim();
  if(!item)throw new Error("Choose an item to sell.");
  return createVendingMachineState({...s,ownerId:actor,stockItemId:item,stockCount:positiveInteger(stockCount,"Stock"),pricePerItem:positiveInteger(pricePerItem,"Price")});
}
export function purchaseVendingStock(state,{quantity,buyerCurrency}){
  const s=createVendingMachineState(state),count=positiveInteger(quantity,"Quantity"),wallet=nonNegativeSafeInteger(buyerCurrency,"Buyer currency");
  if(!s.stockItemId||s.stockCount<=0||s.pricePerItem<=0)throw new Error("OUT OF ORDER");
  if(count>s.stockCount)throw new Error("Not enough stock.");
  const total=count*s.pricePerItem;
  if(!Number.isSafeInteger(total))throw new RangeError("Purchase total is too large.");
  if(wallet<total)throw new Error("Not enough World Locks.");
  const earnings=s.earnings+total;
  if(!Number.isSafeInteger(earnings))throw new RangeError("Vending earnings limit reached.");
  return Object.freeze({state:createVendingMachineState({...s,stockCount:s.stockCount-count,earnings}),buyerCurrency:wallet-total,total,quantity:count,itemId:s.stockItemId});
}
export function collectVendingEarnings(state,actorId){
  const s=createVendingMachineState(state);
  if(!s.ownerId||s.ownerId!==String(actorId??"").trim())throw new Error("Only the vending owner can collect earnings.");
  return Object.freeze({state:createVendingMachineState({...s,earnings:0}),amount:s.earnings});
}
