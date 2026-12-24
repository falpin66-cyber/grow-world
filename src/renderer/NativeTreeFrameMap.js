const LAYER_KEYS = Object.freeze(['seedBase','seedOverlay','treeBase','treeOverlay']);

function finite(value) { return Number.isFinite(Number(value)); }

export function validateNativeTreeFrameMap(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data) ||
      data.format !== 'grow-world-native-tree-frame-map' || data.version !== 1 ||
      !data.items || typeof data.items !== 'object' || Array.isArray(data.items)) {
    return { valid:false, reason:'invalid_format', itemCount:0 };
  }
  const entries = Object.entries(data.items);
  for (const [id,mapping] of entries) {
    if (!/^[0-9]+$/.test(id) || !mapping || typeof mapping !== 'object' ||
        typeof mapping.texture !== 'string' || !mapping.texture.trim()) {
      return { valid:false, reason:'invalid_item:' + id, itemCount:0 };
    }
    for (const key of LAYER_KEYS) {
      const layer=mapping[key], destination=layer?.destination;
      if (!layer || !['frame','x','y','w','h'].every(k=>finite(layer[k])) ||
          Number(layer.frame)<0 || Number(layer.x)<0 || Number(layer.y)<0 ||
          Number(layer.w)<=0 || Number(layer.h)<=0 ||
          !destination || !['x','y','w','h'].every(k=>finite(destination[k])) ||
          Number(destination.w)<=0 || Number(destination.h)<=0) {
        return { valid:false, reason:'invalid_layer:' + id + ':' + key, itemCount:0 };
      }
    }
  }
  return { valid:true, reason:null, itemCount:entries.length };
}
