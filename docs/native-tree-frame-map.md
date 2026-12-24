# Native tree frame map

GROW WORLD can render the native `growInfo` layers only when a verified frame map is supplied.

## Runtime contract

Expose the map before the game renderer starts:

```js
window.GROW_WORLD_NATIVE_TREE_FRAME_MAP = {
  items: {
    "NATIVE_ITEM_ID": {
      texture: "tiles/verified-tree-atlas.png",
      seedBase: {
        frame: 0,
        x: 0, y: 0, w: 32, h: 32,
        destination: { x: -0.5, y: -1, w: 1, h: 1 }
      },
      seedOverlay: {
        frame: 0,
        x: 32, y: 0, w: 32, h: 32,
        destination: { x: -0.5, y: -1, w: 1, h: 1 }
      },
      treeBase: {
        frame: 0,
        x: 64, y: 0, w: 32, h: 32,
        destination: { x: -0.5, y: -1, w: 1, h: 1 }
      },
      treeOverlay: {
        frame: 0,
        x: 96, y: 0, w: 32, h: 32,
        destination: { x: -0.5, y: -1, w: 1, h: 1 }
      }
    }
  }
};
```

The numbers above are **illustrative only**, not Growtopia frame coordinates. Replace every frame ID and rectangle with values measured from a legally obtained, version-compatible atlas and cross-checked against the matching client/item database.

- `frame` must exactly match the corresponding `seedBaseSprite`, `seedOverlaySprite`, `treeBaseSprite`, or `treeOverlaySprite` value decoded from `items.dat`.
- `x/y/w/h` are source-pixel coordinates inside the decoded atlas image.
- `destination` is the destination rectangle in tile units relative to the planted tree tile.
- `texture` is resolved through the configured AssetStore atlas directory unless it is an explicit URL or local path.
- The renderer rejects missing or mismatched mappings and keeps the existing fallback. It never interprets frame IDs as atlas coordinates.

Do not publish proprietary client textures or frame maps unless you have permission to distribute them.
