import {resolveNativeItemClassification} from "./NativeItemClassification.js";

function normalizeFindFilters(options={}){
  return {
    role: options.role && options.role!=="all" ? String(options.role) : null,
    tier: options.tier!==undefined && options.tier!==null && options.tier!=="" && options.tier!=="all" ? Number(options.tier) : null,
    category: options.category && options.category!=="all" ? String(options.category) : null,
    layer: options.layer && options.layer!=="all" ? String(options.layer) : null
  };
}
export function getNativeFindFacets(database){
  const roles=new Set(),tiers=new Set(),categories=new Set(),layers=new Set();
  for(const item of Array.isArray(database?.items)?database.items:[]){
    const c=resolveNativeItemClassification(item);if(!c.isTileLike)continue;
    roles.add(c.actionTypeName||c.category);categories.add(c.category);
    if(Number.isInteger(item.rarity))tiers.add(item.rarity);
    const layer=c.layer==="background"?"background":item.flags?.foreground===true?"foreground":"unspecified";
    layers.add(layer);
  }
  return Object.freeze({
    roles:Object.freeze([...roles].sort((a,b)=>a.localeCompare(b))),
    tiers:Object.freeze([...tiers].sort((a,b)=>a-b)),
    categories:Object.freeze([...categories].sort()),
    layers:Object.freeze([...layers].sort())
  });
}
export function buildNativeFindResults(database,query="",limit=100,options={}){
  if(typeof limit==="object"&&limit!==null){options=limit;limit=options.limit??100;}
  const needle=String(query??"").trim().toLowerCase(),filters=normalizeFindFilters(options);
  const items=Array.isArray(database?.items)?database.items:[],matches=[];
  for(const item of items){
    const c=resolveNativeItemClassification(item);if(!c.isTileLike)continue;
    const role=c.actionTypeName||c.category,category=c.category;
    const layer=c.layer==="background"?"background":item.flags?.foreground===true?"foreground":"unspecified";
    const rarity=Number.isInteger(item.rarity)?item.rarity:null;
    if(filters.role&&role!==filters.role)continue;
    if(filters.category&&category!==filters.category)continue;
    if(filters.tier!==null&&rarity!==filters.tier)continue;
    if(filters.layer&&layer!==filters.layer)continue;
    const values=[item.name,item.id,role,category].map(v=>String(v??"").toLowerCase());
    if(needle&&!values.some(v=>v.includes(needle)))continue;
    matches.push(Object.freeze({
      nativeId:item.id,name:item.name||"Unnamed item",role,category,
      tier:rarity,rarity,collisionType:c.collisionTypeName,
      textureFileName:item.textureFileName||"",textureHash:Number.isInteger(item.textureHash)?item.textureHash:null,
      textureX:Number.isInteger(item.textureX)?item.textureX:null,
      textureY:Number.isInteger(item.textureY)?item.textureY:null,
      renderType:Number.isInteger(item.renderType)?item.renderType:null,
      layer,actionType:item.actionType
    }));
  }
  matches.sort((a,b)=>a.name.localeCompare(b.name)||a.nativeId-b.nativeId);
  return Object.freeze({total:matches.length,results:Object.freeze(matches.slice(0,Math.max(1,Math.min(500,limit))))});
}
