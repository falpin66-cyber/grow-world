# GROW WORLD — C++ Porting Notes

## Porting strategy

GROW WORLD is currently a browser game. C++ server code cannot be dropped into
its JavaScript runtime as-is because the source projects depend on their own
network protocol, server state, and storage model.

The current implementation therefore ports domain behavior into small,
testable JavaScript modules first. A native C++/WebAssembly layer can be added
later only where profiling or compatibility tests show a real benefit.

## First modules

- `src/systems/WorldLock.js`: World Lock and Tile Lock settings, access offers,
  access revocation, entry checks, and tile permission checks.
- `src/systems/ItemCatalog.js`: item metadata registry independent of texture
  loading. Item definitions remain available when a texture is missing.
- `src/renderer/RTTEXLoader.js`: remains the existing browser-side decoder;
  do not replace it wholesale with the SDL/OpenGL desktop renderer.

## Item data versus item art

An `items.dat` parser provides item metadata (IDs, names, categories, flags,
and related properties). It does not automatically provide the corresponding
sprite files. Item metadata and texture assets must be tracked separately:

1. item catalog: identity and gameplay properties;
2. texture registry: texture path, format, and decode options;
3. renderer: draws a texture or a deliberate placeholder if unavailable.

## UI direction

The server projects construct dialog descriptions and process dialog-return
values. Those are useful interaction patterns, not a complete graphical client
UI. GROW WORLD should implement its own responsive HTML/CSS lock dialogs and
connect them to the lock domain module.

## Source and license boundaries

The behavior was studied from these public projects:

- Gurotopia: https://github.com/gurotopia/Gurotopia (Apache-2.0).
- GrowtopiaServer: https://github.com/RebillionXX/GrowtopiaServer (GPL-3.0).
- Genta RTTEX Loader: https://github.com/GENTA7740/Genta-RTTEX-Loader (MIT).

These files are an independent GROW WORLD implementation; no server source
from those repositories is copied into this branch. If code or assets are
imported directly later, preserve the applicable license and notices, and
review GPL-3.0 compatibility before distributing a combined derivative.

## Implemented in `native-cpp-foundation`

- World Lock dialog is connected to the Wrench interaction.
- World Lock settings and access lists are stored with each local world save.
- Players can accept a pending access offer when using the Wrench on the World Lock.
- Small Lock is available as a starter/shop item. It protects a 5×5 tile area centered on the lock.
- Tile Lock settings include Public Area, Ignore Empty Air, Air Only, Builder Only, and Restrict Admins.
- Tile Lock permissions are checked before block placement and breaking; the existing punch hit count and swing sequence are unchanged.
- `ItemCatalog` is initialized from the game's item definitions and enriched from `data/texture-registry.json`. The catalog is used for item metadata during break/place interactions.

## Current limitations

- The project is still a local browser prototype. Access offers and lock ownership are saved in that browser's local storage; this is not yet a server-authoritative multiplayer permission system.
- Small Lock uses a local 5×5 area rule for this prototype; this is a GROW WORLD design choice, not a claim that the source projects use identical dimensions.
- The item catalog stores metadata and texture paths and supplies metadata to inventory, shop, break, and place interactions; the existing RTTEX renderer remains responsible for decoding and drawing texture files.
- Browser/device integration testing is still required, especially on Android WebView.

## Inventory UI update

- Inventory now has a text search for item name and item ID.
- Filters distinguish blocks/backgrounds, wearable items, locks, and other items.
- Selecting an item opens a detail panel with its ID, category, quantity, rarity, texture registration state, and description when available.
- The detail panel can equip wearable items or assign/select an item in the hotbar.
- The layout adapts to narrow mobile screens; item cards remain buttons for keyboard and touch accessibility.

## External item database

- Added `data/items.json` as the metadata source with schema version 1.
- The game loads this database before applying texture-registry metadata; a failed fetch falls back to the built-in item definitions.
- Item metadata now supports optional numeric IDs, descriptions, icon/texture references, rarity, price, stack settings, and custom properties.
- Numeric IDs are intentionally left unset until verified against a trusted item-data source; the loader rejects invalid or duplicate numeric IDs rather than guessing.
- Shop entries can be generated from catalog entries with a configured price, while existing shop entries remain supported.
- `ItemCatalog` now supports text search and category enumeration in addition to string/numeric lookup.


## Verified item database importer

- `scripts/import-items.mjs` imports normalized JSON or CSV into `data/items.json`.
- JSON accepts an `items[]` array; CSV headers include `localId` (or `id`) and `numericId`, plus optional metadata fields.
- `localId` maps an external numeric ID to a stable GROW WORLD item key. Import never guesses IDs from item names.
- Dry-run is the default. Review the change list before using `--write`.
- Existing local item IDs are required by default. Use `--allow-new` only when intentionally adding a new catalog item.
- Duplicate imported IDs, existing numeric-ID collisions, invalid uint32 values, and missing numeric IDs stop the import.
- Example: `node scripts/import-items.mjs --input ./items-export.json --source verified-dump`.
- To save after reviewing the preview, add `--write`.
- `data/item-import.example.json` documents the normalized input shape. Its `numericId` is an explicit placeholder and must be replaced with a verified value before importing.
- Texture metadata is retained as a path reference. The importer does not extract, copy, or decode RTTEX files; texture registration and asset validation remain separate steps.

## Item-to-texture registry bridge

- `src/systems/ItemTextureResolver.js` joins texture registry entries to catalog items by stable `localItemId`; it does not create phantom catalog items for unknown IDs.
- Duplicate registry keys/local IDs and unresolved references are reported separately.
- Texture paths must be relative asset paths; external URLs, absolute paths, and parent-directory traversal are rejected.
- The resolver preserves item metadata and records the registry's `flipY` value in item properties. The existing RTTEX loader and render path remain unchanged.
- `tests/item-texture-resolver.test.mjs` contains Node.js regression tests for mapping, unknown IDs, duplicates, unsafe paths, and missing textures.
- Registry resolution means a path is registered, not that the file has been fetched or visually decoded. Asset existence and device-specific RTTEX decoding still need runtime checks.

## Source-audited C++ porting status

### Verified world generator

- The Gurotopia source defines a 100×60 row-major block array using `cord(x,y) = y*100+x` in `include/database/world.hpp`.
- `include/database/world.cpp::generate_world` is now the direct behavior reference for the starter generator: main-door column is selected with `RandomRange(2,56)`; cave background item 14 starts at row 37; rock item 10 is randomized in rows 38–49; lava item 4 is randomized in rows 50–53; dirt item 2 fills remaining underground cells; bedrock item 8 starts at row 54; main door item 6 is at row 36 with bedrock below it.
- `WorldModel.js` now ports those exact strata and item IDs. The random source is injectable for tests; it is no longer seeded from the world name, because the source uses `RandomRange`.
- Verified numeric IDs have been added to `data/items.json` only for the six IDs directly evidenced by the generator source. Other item IDs remain unset.

### Character movement: source gap

- Gurotopia's `include/gamePacket/movement.cpp` validates incoming client coordinates against 100×60 world bounds, stores the supplied position, and reads the MOVE_LEFT flag. It does not implement client-side acceleration, gravity, jump impulse, collision resolution, or animation.
- `include/database/peer.hpp` documents the packet position and speed/gravity fields and defines MOVE_LEFT, MOVE_RIGHT, and JUMP flags. These declarations are not a complete movement simulation.
- GrowtopiaServer's `TankPacketData` exposes position, velocity, gravity, speed, and jump-related packet fields, but the inspected repository does not provide a complete client physics implementation.
- Therefore the current browser movement is not claimed to be a C++ port. Do not replace its physics until a real client-side reference implementation or captured behavior specification is available.

### World UI: source gap

- The audited repositories are server implementations. Their dialog builders and dialog-return handlers describe server-side dialog contents/actions, not the original client layout, textures, animation, or screen composition.
- Genta RTTEX Loader is a desktop texture-inspection utility using SDL/OpenGL/ImGui; it is not the game's world HUD or inventory client.
- Do not invent a replacement HUD and label it as C++ parity. UI porting must be based on actual client UI source/assets or verified screenshots/layout references.

### Block structure and texture metadata

- Gurotopia `block` stores foreground/background IDs, four state bytes, and two hit counters (foreground/background). The JavaScript world document uses the same conceptual fields.
- Gurotopia's `items.cpp` reads an external `items.dat`; the C++ repository does not bundle a complete item database. Item IDs not explicitly verified from source data remain unset.
- World object collections in the C++ model include objects, doors, random blocks, signs, trees, tile locks, spawn, weather, and world lock metadata.

### Source references inspected

- Gurotopia `include/database/world.hpp`, `include/database/world.cpp`, `include/database/peer.hpp`, `include/gamePacket/movement.cpp`, `include/database/items.hpp`, and `include/database/items.cpp`.
- GrowtopiaServer `src/Packet/GameUpdatePacket.hpp`, `src/Player/Player.hpp`, `src/Manager/Item/ItemInfo.hpp`, and `src/World/World.hpp`.
- Genta RTTEX Loader `core/texture/texture.h`.



- `src/systems/WorldModel.js` introduces a 100×60 row-major world grid, matching the broad dimensions and foreground/background split used by the audited C++ world model. It also converts layers into a compact 6,000-entry flat block table; each record stores foreground/background IDs, four state bytes, and separate foreground/background hit counters. The v2 local save stores this flat document and hydrates it back into renderer layers, while continuing to read and migrate older 2D saves. World metadata includes collections for doors, signs, trees, drops, locks, access, and weather.
- New worlds use a cave-background layer from row 37, a main entrance at row 36, sparse rock in the upper underground, a lava band deeper down, and bedrock from row 54.
- Generation is deterministic per world name so a fresh world has a stable layout before the first save.
- Existing 80×36 local saves are migrated into the expanded grid. Placed blocks and background tiles are retained; the old artificial bottom-bedrock shelf is not copied into the middle of the larger map.
- `game.html` now uses the model's dimensions and spawn point. The current canvas renderer, item sprites, lock logic, and punch rules remain in place while the world foundation is being replaced in stages.
- `tests/world-model.test.mjs` covers dimensions/indexing, entrance and strata, deterministic generation, and legacy-save migration.
- This is an independent JavaScript implementation of the world structure and broad terrain layout; it does not transplant GPL server implementation code or claim network/server parity.
