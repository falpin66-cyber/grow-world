import { resolveNativeItemClassification } from "./NativeItemClassification.js";

/**
 * GROW WORLD — Items.dat binary reader.
 * Reads the public v24 layout documented by CLOEI/gtitem-r without bundling
 * the proprietary database or texture assets. Supply a legally obtained file.
 */
const SECRET = "PBG892FXX982ABC*";
const ITEM_FLAG_NAMES = [
  "flippable", "editable", "seedless", "permanent", "dropless", "noSelf",
  "noShadow", "worldLocked", "beta", "autoPickup", "modFlag", "randomGrow",
  "public", "foreground", "holiday", "untradeable"
];

class Reader {
  constructor(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    this.bytes = bytes;
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.offset = 0;
  }
  ensure(length) {
    if (!Number.isSafeInteger(length) || length < 0 || this.offset + length > this.bytes.length) {
      throw new RangeError(`items.dat truncated or invalid at byte ${this.offset}`);
    }
  }
  u8() { this.ensure(1); return this.view.getUint8(this.offset++); }
  u16() { this.ensure(2); const n=this.view.getUint16(this.offset,true); this.offset+=2; return n; }
  u32() { this.ensure(4); const n=this.view.getUint32(this.offset,true); this.offset+=4; return n; }
  skip(n) { this.ensure(n); this.offset+=n; }
  string() {
    const length=this.u16(); this.ensure(length);
    let value="";
    const end=this.offset+length;
    // Match the source parser's byte-to-char conversion exactly; WHATWG
    // TextDecoder("latin1") aliases Windows-1252 and remaps bytes 0x80–0x9F.
    while(this.offset<end) value+=String.fromCharCode(this.bytes[this.offset++]);
    return value;
  }
  encryptedName(id) {
    const length=this.u16(); this.ensure(length);
    let value="";
    for(let i=0;i<length;i++) value+=String.fromCharCode(this.u8() ^ SECRET.charCodeAt((i+id)%SECRET.length));
    return value;
  }
}

function flagsFromBits(bits) {
  const flags={};
  ITEM_FLAG_NAMES.forEach((name,index)=>{ flags[name]=(bits & (1<<index))!==0; });
  return flags;
}

function readItem(reader, version) {
  const id=reader.u32();
  const flagBits=reader.u16();
  const item={
    id, flagBits, flags:flagsFromBits(flagBits),
    actionType:reader.u8(), material:reader.u8(),
    name:reader.encryptedName(id),
    textureFileName:reader.string(),
    textureHash:reader.u32(),
    visualEffect:reader.u8(),
    cookingIngredient:reader.u32(),
    textureX:reader.u8(), textureY:reader.u8(),
    renderType:reader.u8(), stripeyWallpaper:reader.u8(),
    collisionType:reader.u8(), blockHealth:reader.u8(),
    dropChance:reader.u32(), clothingType:reader.u8(),
    rarity:reader.u16(), maxItem:reader.u8(),
    fileName:reader.string(), fileHash:reader.u32(),
    audioVolume:reader.u32(),
    petName:reader.string(), petPrefix:reader.string(),
    petSuffix:reader.string(), petAbility:reader.string(),
    seedBaseSprite:reader.u8(), seedOverlaySprite:reader.u8(),
    treeBaseSprite:reader.u8(), treeOverlaySprite:reader.u8(),
    baseColor:reader.u32(), overlayColor:reader.u32(),
    ingredient:reader.u32(), growTime:reader.u32()
  };
  reader.u16(); // reserved field present in the documented format
  item.isRayman=reader.u16();
  item.extraOptions=reader.string();
  item.texturePath2=reader.string();
  item.extraOption2=reader.string();
  reader.skip(80);
  if(version>=11) item.punchOption=reader.string();
  if(version>=12) reader.skip(13);
  if(version>=13) reader.skip(4);
  if(version>=14) reader.skip(4);
  if(version>=15) { reader.skip(25); reader.string(); }
  if(version>=16) reader.string();
  if(version>=17) reader.skip(4);
  if(version>=18) reader.skip(4);
  if(version>=19) reader.skip(9);
  if(version>=21) reader.skip(2);
  if(version>=22) item.description=reader.string();
  if(version>=23) item.splice=[reader.u16(),reader.u16()]; // C++ ItemInfo::splice[2] (seed IDs), v23+
  if(version>=24) reader.skip(1);
  return item;
}

/**
 * Parse a Growtopia items.dat file.
 * Supported layout: versions 22–24. Unknown/newer layouts fail closed.
 * Returns every sequential item record and preserves raw enum values.
 */
export function parseItemsDat(input) {
  const reader=new Reader(input);
  const version=reader.u16();
  const itemCount=reader.u32();
  if(version<22 || version>24) {
    throw new RangeError(`Unsupported items.dat version ${version}; supported versions are 22–24.`);
  }
  if(itemCount===0 || itemCount>100000) throw new RangeError("Invalid items.dat item count.");
  const items=[];
  for(let index=0;index<itemCount;index++) {
    const item=readItem(reader,version);
    if(item.id!==index) throw new Error(`Item ID sequence mismatch: expected ${index}, received ${item.id}.`);
    items.push(item);
  }
  return Object.freeze({
    version, itemCount, parsedBytes:reader.offset,
    remainingBytes:reader.bytes.length-reader.offset,
    items:Object.freeze(items)
  });
}

/** Convert parsed records to a local catalog-friendly shape without guessing semantics. */
export function toNativeCatalogDefinitions(database, existingDefinitions = []) {
  if(!database || !Array.isArray(database.items)) throw new TypeError("Parsed items.dat database is required.");
  if(!Array.isArray(existingDefinitions)) throw new TypeError("existingDefinitions must be an array.");
  const byNativeId=new Map(existingDefinitions
    .filter(definition=>definition.numericId !== null && definition.numericId !== undefined && Number.isSafeInteger(Number(definition.numericId)))
    .map(definition=>[Number(definition.numericId),definition]));
  return database.items.map(item=>{
    const existing=byNativeId.get(item.id);
    const nativeClassification=resolveNativeItemClassification(item);
    return {
      ...(existing ?? {}),
      id:existing?.id ?? `native_${item.id}`,
      numericId:item.id,
      name:existing?.name ?? (item.name || `Item ${item.id}`),
      category:existing?.category ?? nativeClassification.category,
      type:existing?.type ?? "native",
      breakable:existing?.breakable ?? nativeClassification.isTileLike,
      placeable:existing?.placeable ?? nativeClassification.isTileLike,
      description:existing?.description || item.description || "",
      rarity:item.rarity,
      texture:existing?.texture ?? (item.textureFileName || null),
      source:existing?.source ?? "items.dat",
      nativeInfo:item,
      properties:{
        spliceSeedIds:item.splice ? [...item.splice] : null,
        ...(existing?.properties ?? {}),
        actionType:item.actionType,
        material:item.material,
        collisionType:item.collisionType,
        blockHealth:item.blockHealth,
        renderType:item.renderType,
        textureX:item.textureX,
        textureY:item.textureY,
        flags:item.flags,
        // Native growInfo fields used by the client tree/seed renderer.
        nativeGrowVisual:Object.freeze({
          seedBaseSprite:item.seedBaseSprite,
          seedOverlaySprite:item.seedOverlaySprite,
          treeBaseSprite:item.treeBaseSprite,
          treeOverlaySprite:item.treeOverlaySprite,
          baseColor:item.baseColor,
          overlayColor:item.overlayColor,
          growTimeSeconds:item.growTime
        }),
        nativeClassification
      }
    };
  });
}
