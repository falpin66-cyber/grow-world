/**
 * GROW WORLD — Native items.dat -> ItemCatalog adapter.
 *
 * Converts parsed native records without inventing asset paths or atlas frames.
 * Native texture coordinates are retained as metadata; a renderer must still
 * validate the corresponding texture source and frame layout before drawing.
 */
import { ItemCatalog } from "./ItemCatalog.js";
import { resolveNativeItemClassification } from "./NativeItemClassification.js";

function assertDatabase(database) {
  if (!database || !Array.isArray(database.items)) {
    throw new TypeError("Database items.dat harus memiliki items[].");
  }
}

export function mapNativeItemToCatalogDefinition(item) {
  if (!item || !Number.isSafeInteger(item.id) || item.id < 0 || item.id > 0xffffffff) {
    throw new TypeError("Native item harus memiliki ID unsigned 32-bit yang valid.");
  }

  const classification = resolveNativeItemClassification(item);
  const textureFileName = typeof item.textureFileName === "string" ? item.textureFileName : "";
  const textureHash = Number.isInteger(item.textureHash) && item.textureHash >= 0 && item.textureHash <= 0xffffffff
    ? item.textureHash : null;

  return Object.freeze({
    id: `native_item_${item.id}`,
    numericId: item.id,
    name: String(item.name || `Item #${item.id}`),
    category: classification.category,
    type: classification.actionTypeName || `ActionType ${item.actionType}`,
    description: String(item.description || ""),
    texture: null,
    textureKey: `native_item_${item.id}`,
    rarity: Number.isInteger(item.rarity) && item.rarity >= 0 ? item.rarity : 0,
    source: "items.dat",
    placeable: classification.isTileLike,
    nativeInfo: { ...item },
    properties: {
      nativeClassification: classification,
      nativeFlags: item.flags && typeof item.flags === "object" ? { ...item.flags } : {},
      nativeTexture: Object.freeze({
        fileName: textureFileName,
        hash: textureHash,
        textureX: Number.isInteger(item.textureX) ? item.textureX : null,
        textureY: Number.isInteger(item.textureY) ? item.textureY : null,
        renderType: Number.isInteger(item.renderType) ? item.renderType : null,
        secondaryTexture: typeof item.texturePath2 === "string" ? item.texturePath2 : ""
      })
    }
  });
}

export function createNativeItemCatalog(database) {
  assertDatabase(database);
  const seen = new Set();
  const definitions = database.items.map(item => {
    const definition = mapNativeItemToCatalogDefinition(item);
    if (seen.has(definition.numericId)) {
      throw new Error(`Duplicate native item ID: ${definition.numericId}`);
    }
    seen.add(definition.numericId);
    return definition;
  });
  return new ItemCatalog(definitions);
}

export function mergeNativeItemsIntoCatalog(catalog, database, { replace = true } = {}) {
  if (!catalog || typeof catalog.registerMany !== "function") {
    throw new TypeError("ItemCatalog tidak valid.");
  }
  assertDatabase(database);
  const definitions = database.items.map(mapNativeItemToCatalogDefinition);
  const ids = new Set();
  for (const definition of definitions) {
    if (ids.has(definition.numericId)) throw new Error(`Duplicate native item ID: ${definition.numericId}`);
    ids.add(definition.numericId);
  }
  return catalog.registerMany(definitions, { replace });
}
