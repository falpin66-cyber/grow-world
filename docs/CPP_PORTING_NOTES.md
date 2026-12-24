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

- Gurotopia defines a 100×60 row-major block array using `cord(x,y) = y*100+x` in `include/database/world.hpp`.
- `include/database/world.cpp::generate_world` is the direct reference for starter terrain: main-door column uses `RandomRange(2,56)` (the helper's upper bound is exclusive, so columns 2–55); cave background item 14 starts at row 37; rock item 10 is randomized in rows 38–49 using `RandomRange(0,38)` (0–37); lava item 4 is randomized in rows 50–53 using `RandomRange(0,8)` (0–7); dirt item 2 fills remaining underground cells; bedrock item 8 starts at row 54; main door item 6 is at row 36 with bedrock below it.
- `WorldModel.js` ports those strata and verified item IDs. The random source is injectable for tests; it is not seeded from the world name because the C++ source uses `rand()` through `RandomRange`. The C++ helper computes modulo `(max-min)`, so its upper bound is exclusive.
- Verified numeric IDs were added to `data/items.json` only for the six IDs directly evidenced by this generator. Other item IDs remain unset.

### HUD and UI source audit

- The Gurotopia repository tree contains server-side dialog construction and event handlers, but no client renderer/HUD implementation. The actual visual widgets (positions, textures, fonts, animations, scaling and touch layout) are rendered by the game client.
- `include/tools/create_dialog.cpp` confirms the server-to-client dialog grammar: `set_default_color`, `add_label`, `add_label_with_icon`, `add_textbox`, `add_text_input`, `add_smalltext`, `add_spacer`, `set_custom_spacing`, `add_button`, `add_image_button`, `add_custom_button`, `add_custom_label`, `add_item_picker`, and `end_dialog`.
- `include/onVariant/RequestWorldSelectMenu.cpp` sends the world-selection sections `Top Worlds`, `My Worlds`, and `Recently Visited Worlds` using `add_heading` and `add_floater`. The client owns the actual visual presentation.
- `include/action/inventoryfavuitrigger.cpp` sends a Favorited Items dialog with an item icon, explanatory textbox, and Close action. This is a verified dialog structure, not the in-world hotbar/HUD.
- GrowtopiaServer's `src/Utils/Wrapper/DialogBuilder.cpp` independently confirms the dialog command format and supported elements. `PlayerDialog.cpp` uses that builder to send `OnDialogRequest` variants.
- Consequently, we can port the exact server-authored dialog definitions and field names, but we cannot claim pixel-accurate HUD parity from these server repositories alone. Do not design a substitute HUD. The in-world HUD/hotbar requires the original client source/assets or verified reference captures.

### Character movement: source gap

- Gurotopia's `include/gamePacket/movement.cpp` validates incoming client coordinates against 100×60 world bounds, stores the supplied position, and reads the MOVE_LEFT flag. It does not implement client-side acceleration, gravity, jump impulse, collision resolution, or animation.
- `include/database/peer.hpp` documents packet position and speed/gravity fields and defines MOVE_LEFT, MOVE_RIGHT, and JUMP flags. These declarations are not a complete movement simulation.
- GrowtopiaServer's `TankPacketData` exposes position, velocity, gravity, speed, and jump-related packet fields, but the inspected repository does not provide a complete client physics implementation.
- Current browser movement is therefore not claimed to be a C++ port. Do not replace its physics until a real client-side reference implementation or captured behavior specification is available.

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


### Client-side C++ reference discovery: OSGT-QOL

A public client-side reference has now been found, although it is a reverse-engineered
mod/hook project rather than the complete original game client:

- `gtModLoader/osgt-qol` targets the Windows V3.02 client and is MIT-licensed.
- `gtModLoader/osgt-qol-android` targets the Android V4.03 ARM64 client and is MIT-licensed.
- These projects interact with the real client binary through resolved symbols and
  hooks. They expose useful class layouts, entity names, renderer entry points and
  UI update hooks, but do not include the complete original renderer implementation
  or original client asset pack.

Verified client-side structures and entry points from the Android C++ source:

- `src/game/struct/world/worldcamera.hpp`: `WorldCamera` stores the upper-left
  world camera position, target, lock position, scale, screen position, screen size,
  and viewable world size. Its `WorldToScreen` transform subtracts the camera
  upper-left position, adds screen position, applies x/y scale, then truncates to
  integer screen coordinates.
- `src/game/struct/world/worldrenderer.hpp`: `WorldRenderer` owns the camera,
  current background/weather state, and animation surfaces including crack, lock,
  tree, water, fire and particle images.
- `src/patch/user/render.cpp`: hooks the original client functions for world tile
  drawing, background-tile drawing, water drawing, camera updates, touch-control
  positioning, inventory-menu creation, tool creation, and quick-slot updates.
  This confirms those systems are client-rendered and identifies their native
  integration points; the hook declarations do not reveal the full original draw
  algorithms or exact HUD pixel layout.
- `src/game/options.cpp`: exposes client UI primitives and sizing helpers such as
  overlay entity creation, bitmap rectangles, text buttons, checkboxes, sliders,
  scroll controls, touch handlers, and left/right UI offset calculations.
- `src/patch/user/chat.cpp`: documents the client entity path for chat:
  `ConsoleLogParent -> LogRectBG -> LogScroller -> scroll_child ->
  LogDisplayEntity -> LogDisplay`.
- `src/patch/user/playmodoverlay.cpp`: anchors a status-effect timer overlay
  beneath the chat grab bar and builds icon/text child entities under
  `GUI -> WorldSpecificGUI -> TimerOverlay`. This is a mod-added overlay, not
  the vanilla HUD, so it must not be copied as the default game layout.
- `src/game/struct/custom/playmodoverlay.hpp`: confirms the overlay's timer and
  icon data model; it does not define the vanilla status UI.

Important boundary:

- This is enough to improve our understanding of the original client's coordinate
  transform, renderer ownership, quick-slot hooks, touch-control update hook, and
  UI entity hierarchy.
- It is not enough to reconstruct exact vanilla HUD artwork, button positions,
  dimensions, fonts, touch-control placement, animation timings, or complete
  movement/collision physics. We must not invent those missing details or describe
  the mod's custom overlay as vanilla UI.
- The Android README explicitly identifies the target as Growtopia V4.03 ARM64
  and describes the project as a prototype. Its MIT license applies to that
  repository's own source, not to proprietary Growtopia client assets or binaries.
- Do not copy the original game's proprietary assets or binary code into GROW WORLD.
  Use the source as a technical reference and independently implement verified
  behavior; obtain any visual references from assets the user has rights to use
  or screenshots supplied for this project.

### Newly inspected client-side source files

- `gtModLoader/osgt-qol-android/src/game/struct/world/worldcamera.hpp`
- `gtModLoader/osgt-qol-android/src/game/struct/world/worldrenderer.hpp`
- `gtModLoader/osgt-qol-android/src/game/struct/renderutils.hpp` and
  `renderutils.cpp`
- `gtModLoader/osgt-qol-android/src/game/options.cpp`
- `gtModLoader/osgt-qol-android/src/patch/user/render.cpp`
- `gtModLoader/osgt-qol-android/src/patch/user/chat.cpp`
- `gtModLoader/osgt-qol-android/src/patch/user/playmodoverlay.cpp`
- `gtModLoader/osgt-qol-android/src/game/struct/custom/playmodoverlay.hpp`


### Verified mobile HUD entity names and camera constraints

Further inspection of `gtModLoader/osgt-qol-android/src/patch/user/render.cpp`
reveals additional native client integration details:

- The touch-control parent is `GameMenu -> TouchControlsBG`.
- Its named control entities include `TouchLeft`, `TouchRight`,
  `JumpWideButton`, `JumpButton`, and `PunchButton`.
- The quick-tool container is `GameMenu -> ItemsParent`; the inventory
  quick-tool selector is found recursively as `ToolSelectMenu`, with children
  named `Tool0`, `Tool1`, etc.
- The Android mod's expanded-hotbar patch repositions touch controls relative to
  `ItemsParent`, reads the actual button sizes, and updates touch-handler
  components. Its source explicitly marks the V4.03 Android margin adjustment
  as TODO. Therefore these names and relationships are verified, but the
  modded alignment values are not a verified vanilla layout specification.
- The camera patch calls the original `WorldCamera::OnUpdate` first, then
  adjusts camera clamping at world edges. The optional camera-anchor feature
  changes edge behavior; it is not evidence that every vanilla camera mode
  always centers the player.
- The Windows mod README describes an expanded quickbar feature, but the Android
  port README does not list that feature among its Android patches. Do not assume
  Windows-only hotbar behavior is present in the Android client.

These findings are now concrete native references for the GROW WORLD HUD
hierarchy. They still do not provide the vanilla control art, exact default
coordinates, touch hitboxes, or full layout rules. Any implementation claiming
pixel parity must wait for a verified vanilla capture/layout reference.


### GROW WORLD HUD hierarchy implementation

The current web HUD now exposes the verified Android-client entity hierarchy
without replacing its existing control appearance or pointer behavior:

- `#GameMenu` mirrors the native `GameMenu` root.
- `#TouchControlsBG` mirrors the native touch-control parent.
- Existing left/right movement buttons carry `TouchLeft` and `TouchRight`
  native-reference data names.
- Existing punch and jump buttons carry `PunchButton` and `JumpButton`
  native-reference data names.
- Existing `#hotbar` is annotated as `ItemsParent`.
- Hotbar slots receive `Tool0`, `Tool1`, etc. IDs and matching
  `data-cpp-entity` names when rendered.
- The two new hierarchy wrappers use `display: contents`, preserving the
  previous fixed-position layout and existing JavaScript selectors/listeners.

This is a structural mapping of verified client entity names, not a claim of
pixel-perfect vanilla HUD parity. The exact vanilla sprites, sizes, coordinates,
and hitboxes are still unavailable from the reverse-engineered hook source.
The current visual styling remains unchanged pending a verified reference
capture or legitimate client UI asset set.

## Camera and renderer reference alignment (2026-12-24)

### Verified Android C++ reference
Source: `gtModLoader/osgt-qol-android` (MIT-licensed mod source; hooks the original client and is not the original client source).

- `src/game/struct/world/worldcamera.hpp` exposes the camera's upper-left world origin (`m_vCamWorldPosUpperLeft`), target, lock position, scale, screen position, screen size, and viewable world size.
- Its `WorldToScreen` transform subtracts the upper-left camera origin, adds screen position, multiplies by x/y scale, then truncates each result to an integer.
- `src/game/struct/world/worldrenderer.hpp` confirms the renderer owns this camera and references animated surfaces for cracks, locks, trees, water, fire, particles, and background/weather state.
- `src/patch/user/render.cpp` resolves hooks for `WorldCamera::OnUpdate`, `WorldRenderer::DrawTiles`, `DrawBackgroundTiles`, `DrawWater`, and `DrawTile`. These registrations confirm native render stages, but do not disclose the original rendering implementation.
- The hooked camera update body is not available as a complete vanilla implementation in this repository. Therefore the exact vanilla follow/edge-clamp policy and tile draw ordering are not claimed as fully ported.

### Implemented in GROW WORLD
- Removed the custom near-world-edge zoom reduction. Camera zoom now remains the selected zoom at all horizontal positions.
- Camera view dimensions and clamping use the selected camera scale.
- Pointer-to-world conversion now inverts the same camera origin + scale transform used for rendering, avoiding the previous edge-only zoom mismatch.
- Camera origin remains floating-point for smooth follow. Canvas uses the equivalent subtract-origin-then-scale transform; exact per-point integer truncation from native `WorldToScreen` is a remaining rasterization difference.
- Existing smooth-follow interpolation remains because the reference repository does not expose the vanilla `WorldCamera::OnUpdate` body.

### Remaining renderer parity work
- The Canvas renderer still uses the project's current background, tile sprite selection, character draw order, and effects. The C++ hook declarations alone do not prove their exact native visual behavior.
- Exact tile culling, smart-edge visual selection, water/fire animation, lighting, particles, and background/weather rendering require additional verifiable source or reference captures.
- No proprietary client binary or assets were copied. This is an independently implemented transform based on the published C++ reference.

## Renderer pipeline audit (Android C++ reference, 2026-12-24)

### Verified source-level behavior
Reference: `gtModLoader/osgt-qol-android/src/patch/user/render.cpp`.

- The client exposes distinct renderer entry points for `DrawBackgroundTiles`, `DrawTiles`, `DrawWater`, and the lower-level `DrawTile`. The hook declarations are evidence that these are separate stages; they do not reveal every internal vanilla draw operation.
- The Buildomatica hook calls the original `WorldRendererDrawBackgroundTiles` and places its own background preview after that call. Its foreground preview is handled separately in the same hook. This confirms that background and foreground tile rendering are separate concerns.
- The water hook calls the original `WorldRendererDrawWater` first, then handles its own overlay. Its comment describes this as occurring after the rest of the world has been drawn. The original water implementation itself remains unavailable.
- The reference calls `WorldTileMapChooseVisual_SmartEdge` for context-sensitive visuals (the comment specifically mentions steam block borders), and routes `WorldTileMapGetTileSafe` to the active tilemap for dependent rendering logic. This is not a published implementation of the smart-edge algorithm.
- `RebuildIndexes` in the mod reference uses row-major indexing `x + y * width`, sets tile world rectangles to 32×32, and records each tile's map index.
- `CullTilemap` uses the camera's world-space view rectangle expanded by 32 world units on every side (one tile of padding). This is a verified culling margin used by the mod's preview renderer, not proof that every vanilla renderer stage uses identical culling.

### Comparison with GROW WORLD
- GROW WORLD already renders background tile data before foreground tile data.
- Its world storage is row-major and its tile size is 32 world units.
- Its visible-tile loop currently adds approximately one tile of padding around the camera viewport, consistent with the C++ reference culling margin.
- It does not yet have native-equivalent item visual metadata, tile flags, water/fire surface animation objects, or the actual `ChooseVisual_SmartEdge` algorithm. Therefore smart-edge, lighting, water, and fire parity cannot be honestly claimed yet.

### Next implementation gates
1. Add/verify per-item render metadata and tile flags from a legitimate data source before implementing native visual selection.
2. Port smart-edge selection only after its algorithm or enough verified visual cases are available.
3. Add water/fire as a distinct post-world surface pass only after the world model has authoritative water/fire tile properties and animation frame metadata.
4. Keep background and foreground render stages separate; don't flatten them into one sprite pass.
5. Compare against reference captures at matching zoom and viewport sizes before claiming visual parity.

No proprietary client code or assets were copied. This section records behavior visible in the MIT-licensed Android mod/hook source only.

## Renderer stage separation implementation (2026-12-24)

- Refactored the existing Canvas world draw loop into two explicit functions: `drawBackgroundTilesPass()` and `drawForegroundTilesPass()`.
- The background pass retains its existing cave-background autotile call and normal item-sprite fallback.
- The foreground pass retains its existing dirt autotile/sprite fallback and door sizing behavior.
- `render()` calls the background pass and then the foreground pass. The rendered tile logic and per-layer sprite selection were moved without changing their conditions or arguments.
- This mirrors the separation exposed by the Android C++ client hooks `WorldRenderer::DrawBackgroundTiles` and `WorldRenderer::DrawTiles`.
- This is a pipeline-structure alignment only. It does not claim that the browser autotile rules, sprite atlas, tile draw order in every native mode, or visual output are identical to the proprietary client.
- Water/fire remain unimplemented as a separate surface pass until authoritative tile-property data and animation frame/timing references are available.
- Smart-edge selection remains blocked on the actual algorithm or verified visual cases; the hook declaration alone is insufficient to recreate it.

## Native tile-property flags and renderer preparation (2026-12-24)

- Further inspection of `gtModLoader/osgt-qol-android/src/game/struct/world/world.hpp` confirms that each native `Tile` stores separate foreground ID, background ID, a flags field, tile coordinates, map index, and visual data.
- The same header defines `TILE_PROPERTY_WATER = 2 << 9` (1024) and `TILE_PROPERTY_FIRE = 2 << 11` (4096). These are tile properties, not item IDs and not separate foreground/background blocks.
- `WorldModel.js` now defines the verified water and fire bit masks and stores a `tileFlags` grid alongside the two item layers.
- Compact world records now append `tileFlags` as a ninth field while retaining the existing foreground/background, four state bytes, and two hit counters. Hydration still accepts legacy eight-field records and defaults their flags to zero.
- Grid migration carries tile flags forward when present; generated worlds initialize flags to zero.
- Regression tests now cover water/fire flag round-tripping and the legacy record shape. The tests were updated but have not yet been executed in a Node runtime during this session.
- This establishes the data foundation for a later water/fire surface pass. It does not yet draw animated water or fire; frame assets, animation timing, and exact native rendering behavior remain unverified.

## Smart-edge and native Tile structure audit (2026-12-24)

- The Android reference `world.hpp` exposes `Tile` fields for foreground item ID, background item ID, flags, coordinates, map index, foreground visual index, background visual index, collision metadata, damage/effect timers, and light level.
- `TileProperties` has now been ported as named 16-bit masks, including lock/tree/facing/toggle/public/background-toggle/silenced/water/glue/fire/paint flags. The numeric values are derived directly from the enum expressions in that header.
- The C++ hook `WorldTileMapChooseVisual_SmartEdge` in `render.cpp` is only a wrapper that forwards to `real::WorldTileMapChooseVisual_SmartEdge(...)`. It does not expose the proprietary selection algorithm. Its comment says it is used for Steam block borders; therefore this repository does not establish a general-purpose autotile algorithm or exact adjacency mapping.
- The actual C++ `m_visual` and `m_visualBG` values are stored on each native Tile, but the inspected open source does not disclose the original client function that computes them. We must not invent a bitmask/neighbor algorithm and label it native parity.
- Water/fire rendering reference is more concrete: `WorldRendererDrawWater` runs after normal rendering; water/fire visual indices are selected by `WorldTileMapChooseVisual_Flag` with masks `0x400` and `0x1000`, then used as 8-column animation coordinates (`visual % 8`, `visual >> 3`) with `m_waterImg`/`m_fireImg`. The exact frame assets, animation timing, and original flag-visual selection implementation are still unavailable.
- Next implementation should prioritize preserving per-tile visual indices and use only verified item metadata/asset mappings. A browser fallback may display static flags only when explicitly marked as an approximation, never claim pixel-perfect native animation.

## Native visual-index storage (2026-12-24)

- The verified Android `Tile` struct includes separate `m_visual` and `m_visualBG` fields. `WorldModel.js` now carries a `tileVisuals` grid with `foreground` and `background` 16-bit indices for each tile.
- Compact records now use 11 fields: `[fg, bg, state0..state3, fgHits, bgHits, flags, visualFG, visualBG]`.
- Hydration remains backward-compatible with the previous 8-field and 9-field records; absent flags and visual indices default to zero.
- Migration preserves saved tile flags and visual indices where available.
- These indices are storage only. The original client visual-selection algorithm is not included in the audited source, so no generated smart-edge values are claimed or fabricated.

## Native inventory and water/fire renderer adapters

- The Android C++ reference exposes `InventoryMenuCreate`, which finds a
  `ToolSelectMenu` entity and its `Tool0` / `Tool1` children. The reference
  uses four initial tool slots; the mod's optional expanded slots are not
  treated as vanilla defaults.
- The same C++ patch exposes `PlayerItemsSetQuickSlotItem`,
  `PlayerItemsUpdateQuickSlotsWithUsedItem`,
  `PlayerItemsRemoveFromQuickSlots`, and
  `PlayerItemsFillBlankQuickToolSlotsWithStuff`. The JavaScript
  `NativeInventoryModel.js` now models selection, assignment, normalization,
  and stack depletion for this quick-slot boundary.
- The in-world `ItemsParent` hotbar and inventory-menu `ToolSelectMenu` are
  kept as distinct entity roles. The drawer's slot selector uses the verified
  `ToolSelectMenu` / `ToolN` names; this is a structural/behavioral port,
  not a claim of pixel-perfect native inventory visuals.
- The inspected C++ source does not reveal the original full inventory window
  layout, category tabs, search behavior, item detail panel, or proprietary
  artwork. Existing browser search/detail UI remains a project interface,
  while quick-slot selection is now aligned with the exposed native entity
  hierarchy.
- `CppFlagTileRenderer.js` implements the verified 8-column sprite-sheet
  coordinate conversion used by `WorldRendererDrawWater`: column
  `visual % 8`, row `visual >> 3`. It accepts supplied water/fire sheets and
  already-selected visual indices, and is designed to run after ordinary tile
  passes.
- Native water/fire flag masks are `0x0400` and `0x1000`. The proprietary
  `ChooseVisual_Flag` algorithm, original water/fire sheets, and animation
  clock are not present in the public reference source. No substitute
  adjacency algorithm, assets, or timing is claimed as native parity.
- Regression tests were added for quick-slot semantics and 8-column frame
  mapping. They still need to be executed in a Node.js test environment.

### Quick-slot inventory follow-up

- The quick-slot model now keeps slot positions fixed when an item stack reaches zero. It clears matching slot entries rather than splicing the array and shifting the remaining tools.
- Drop, trash, foreground placement, and background placement now share `consumeInventoryStack`, keeping item counts and the `ToolSelectMenu` / `ItemsParent` representations synchronized.
- The JavaScript adapter now exposes named local counterparts for assigning a slot, removing matching item IDs, updating a used-item count, and filling blank slots from a caller-supplied ordered candidate list.
- Important source limitation: `render.cpp` only registers the four `PlayerItems` function entry points, so their original function bodies remain unavailable. The separate `src/game/struct/playeritems.hpp` definition has now been audited and is documented below. Therefore the exact native auto-fill priority and used-item update rules remain unknown. The fill policy is explicitly caller-controlled, and the used-item adapter only updates the provided stack count and clears the item at zero.
- The current starter inventory and catalog remain prototype data. The C++ client hooks do not expose the complete item database or native inventory screen layout/artwork.

- Additional source detail: OSGT-QOL's `InventoryMenuCreate` calls the original client constructor first, then recursively locates `ToolSelectMenu`. Its optional expanded-hotbar patch adds entities beginning at `Tool4`; that patch is commented out in the inspected Android source. Its resize path calls `PlayerItemsFillBlankQuickToolSlotsWithStuff` after adding slots. This confirms the hook's use during slot expansion, but does not disclose its candidate ordering or the native fill algorithm.

## PlayerItems native data-layout audit (2026-12-24)

The Android C++ reference contains `src/game/struct/playeritems.hpp`. It defines:

- `InventoryItem`: `short m_itemID`, `uint8_t m_count`, and `uint8_t m_flags`.
- `PlayerItems`: `uint8_t m_version`, fixed nine-entry `short m_clothingCache[9]`, ordered `std::list<InventoryItem> m_items`, four `short m_quickSlots[4]`, integer `m_backpackSize`, a second `std::list<InventoryItem> m_FilterItems`, boolean `m_IsDirty`, and integer `m_DungeonItemCount`.

### Implementation

- Added `src/systems/NativePlayerItemsLayout.js` as a data-layout adapter for the published member types and fixed array sizes.
- Native item IDs and quick-slot IDs are represented as signed 16-bit integers; counts and flags are validated as unsigned bytes (0–255).
- The two C++ lists are represented as ordered arrays. The adapter preserves their order and does not invent sorting, deduplication, flag meanings, or inventory capacity rules.
- Added `tests/native-player-items-layout.test.mjs` for defaults, member lengths, ordered entries, and numeric range validation.

### Important integration boundary

The current GROW WORLD prototype catalog uses string keys such as `dirt` and `cave_bg`, while the C++ structure stores numeric `short` item IDs. The public struct does not provide the authoritative string-to-ID mapping or complete item database. Therefore this adapter remains separate from the string-keyed gameplay inventory until a legitimate, versioned item database is available. No numeric IDs are guessed, and gameplay inventory is not silently remapped.

The struct confirms storage layout, but not hidden client algorithms for stack merging, auto-fill order, item flag meanings, backpack capacity semantics, or inventory-menu rendering. Those remain explicitly unclaimed.
\n## Native ItemInfo database and renderer metadata audit (2026-12-24)\n\nThe Android and Windows C++ references expose `ItemInfo` through `src/game/struct/iteminfomanager.hpp`. The inspected structure confirms an unsigned 32-bit `m_itemID`; signed-short `m_type`, `m_flags`, and `m_rarity`; byte-sized `m_frameX`, `m_frameY`, and `m_maxCanHold`; `m_fileName`, `m_checksumOfFile`, `m_imageStorage`, `m_layer`, `m_collisionType`, `m_hp`, `m_flags2`, `m_serverFlags`, `m_description`, `m_secondaryTexture`, and `m_layer2Coords`.\n\nThe C++ `InventoryItem::m_itemID` in `playeritems.hpp` is a signed `short`, while `ItemInfo::m_itemID` is `unsigned int`. These are distinct fields and are not represented by one shared numeric type in GROW WORLD.\n\n### Implementation\n\n- Added `src/systems/NativeItemVisualMetadata.js`, a validated projection of the published ItemInfo fields needed for catalog/render linkage. It is intentionally not a byte-for-byte ABI mirror of the full 1136-byte Android structure.\n- Added `resolveNativeItemInfoForCatalog`, which joins by an already-present catalog `numericId`, returns an explicit unmapped status otherwise, and never creates catalog entries or guesses IDs.\n- Added `tests/native-item-visual-metadata.test.mjs` for field widths, visual metadata preservation, numeric-ID joining, and unmapped IDs.\n- Existing catalog `numericId` validation already uses the unsigned 32-bit range appropriate to `ItemInfo::m_itemID`; the separate PlayerItems adapter keeps its signed-short range.\n\n### Inventory menu metadata\n\n`inventorymenuinfo.hpp` confirms native state fields for default/active tab keys, tab texture coordinates, tab border colors, current search key, search-active state, inventory dimensions, scroll dimensions, quick-tool dimensions, and menu positioning. The public struct does not provide the actual default tab key list or exact visual assets, so the existing project tab/search UI is not claimed to be pixel-identical.\n\n### Source limits\n\nThe public C++ headers expose field names and types, but not the complete item database records, authoritative item-to-texture file contents, exact RTTEX frame decoding, or all runtime rendering decisions. `m_frameX` and `m_frameY` are preserved as metadata only; no sprite-sheet layout or frame math is inferred from them. No proprietary assets are copied.\n
## RTTEX header and native texture linkage audit (2026-12-24)

The public `osgt-qol-android` source inspected here does not contain the original RTTEX file decoder or item-to-atlas frame selection routine. Its `resourceutils.cpp` only provides generic string replacement; `renderutils.cpp` exposes color/pulse/screen helpers. The repository is a prototype mod that hooks the original client, not a complete client source tree. Thus the original proprietary RTTEX decode path cannot be claimed from this C++ source.

GROW WORLD already contains `src/renderer/RTTEXLoader.js`, implementing a local RTTEX/RTPACK decode path. This continuation extracts a browser-independent `parseRTTEXHeader()` validator. It validates magic, minimum 124-byte header, texture/mip dimensions, mip metadata, and declared payload bounds before pixel decode. The decoder now uses this validated header result.

`ItemInfo::m_fileName`, `m_imageStorage`, `m_frameX`, and `m_frameY` are native metadata fields, but the inspected C++ headers do not reveal the runtime algorithm binding these values to the original texture atlas. Sprite-frame interpretation therefore remains unclaimed.

The texture registry now supports optional `nativeItemId`. When present, it must match an already verified `numericId` on the local catalog item. Missing or mismatched mappings are reported as unresolved; the resolver never silently assigns IDs. The existing Dirt registry entry uses its already recorded numeric ID 2. World Lock remains without a numeric mapping.

Added `tests/rttex-header.test.mjs` and expanded `tests/item-texture-resolver.test.mjs` to cover header bounds and numeric-ID linkage. No proprietary RTTEX assets were copied.

## Texture atlas and item registry adapter (2026-12-24)

The Android C++ reference exposes `SurfaceAnim` with `m_framesX`, `m_framesY`, `m_frameWidth`, and `m_frameHeight`. Its visible `SetupAnim(framesX, framesY)` implementation stores the grid dimensions and calculates frame size using integer division: `GetWidth() / framesX` and `GetHeight() / framesY`. `BlitScaledAnim` forwards explicit `frameX` and `frameY` to the original client function. The actual original blit implementation and per-item atlas assignment are not present in this mod source.

Added `src/renderer/TextureAtlas.js` with the verified grid-size division and explicit frame rectangle drawing. The caller must supply the grid dimensions and frame coordinates; the module never assumes a default 8x8 grid, tile size, or that `ItemInfo::m_frameX/Y` automatically equal a particular atlas coordinate.

Added `src/renderer/ItemRegistry.js` as a separate runtime index by local ID and optional verified unsigned 32-bit native ID. Atlas frame metadata is optional and accepted only when a complete explicit grid and in-range frame coordinate are provided. This registry is an adapter utility and is not yet wired into the live game rendering path.

C++ source references: `src/game/struct/graphics/surface.hpp` (SurfaceAnim fields and methods), `src/game/struct/graphics/surface.cpp` (`SetupAnim` integer division and `BlitScaledAnim` forwarding), and `src/patch/user/render.cpp` (water/fire frame selection uses an 8-column visual-index mapping). Water/fire's 8-column mapping is specific to those flag sheets; it is not generalized to ordinary item textures.

## Live texture atlas renderer integration (2026-12-24)

The game boot path now creates an `ItemRegistry` instance and registers successfully decoded texture entries from `data/texture-registry.json`. If an entry includes an explicit `frame` object (`framesX`, `framesY`, `frameX`, `frameY`), the full decoded sheet is retained and the live `drawItemSprite()` path uses `RegisteredItemSpriteRenderer` to draw that source rectangle through `TextureAtlas`.

Entries without frame metadata retain the previous behavior: optional `region` crop, then AssetStore, then standalone `SPRITES` fallback. Dirt autotile extraction continues to receive the original decoded dirt texture. Native numeric IDs are registered only when they match the catalog's already-loaded `numericId`; otherwise the runtime registry leaves the native ID unset.

This integration is dormant for the current manifest because its existing entries are individual textures and do not yet define atlas frame grids. That is intentional: no frame grid or `m_frameX/Y` interpretation has been guessed. Add frame metadata only after its source format is confirmed.


## Expanded ItemInfo metadata projection (2026-12-24)

Re-audited Android C++ `iteminfomanager.hpp`, including `GrowInfo` and `GoodieInfo`. The projection now preserves declared scalar fields, fixed arrays, grow/drop metadata, animation/effect strings, collision/HP/layer/rarity and Android extension fields. Integer bounds follow declared C++ primitive types; float fields must be finite. Verified numeric-ID matches enrich the existing catalog item with frozen `nativeInfo`, native rarity and non-empty native description. Unknown IDs remain unmapped. This is a validated metadata projection, not a binary ABI serializer or a source of guessed gameplay behavior.


### Runtime catalog ingestion

`game.html::loadItemDatabase()` now recognizes an optional `nativeInfo` object on a local item definition. It passes the record through the validated ItemInfo projection only when `nativeInfo.m_itemID` exactly equals that same definition's already verified `numericId`, and confirms the returned local item ID before adopting the enriched record. This prevents a native record for one item from being attached to a different local item. The current `data/items.json` does not yet include full native records, so this hook is ready but does not fabricate data.


## Full native item database ingestion

- Added `src/systems/ItemsDatParser.js`, an independent JavaScript reader for the documented `items.dat` binary layout versions 22–24.
- The parser reads the sequential item table and preserves native numeric IDs, raw action/material/collision/render values, block health, texture coordinates, rarity, flags, seed/tree fields, secondary texture, and description where available.
- `toNativeCatalogDefinitions()` exposes every parsed record as a catalog definition while leaving category as `other` and preserving raw enums. This is intentional: unknown action/collision values are not silently reinterpreted as gameplay behavior.
- The project does not bundle `items.dat` or proprietary texture assets. Load only a copy the developer is authorized to use. The parser fails closed for versions outside 22–24 until their layouts are audited.
- Parser reference: CLOEI/gtitem-r (MIT parser project). Its repository contains a sample database; the sample database itself is not copied into GROW WORLD. The parser's v24 field sequence is independently represented in the JS module.
- This is database ingestion groundwork, not yet proof that every native block is rendered or has correct collision/gameplay. A following integration stage must classify item types and connect verified texture assets and behavior mappings.


## Runtime import of the complete item database

- The Asset Diagnostics panel now has a local `items.dat` file picker. The selected file is read in the browser with `File.arrayBuffer()`; it is not uploaded to a server.
- The parser converts all records into catalog definitions and merges them by verified native numeric ID, preserving existing local IDs/categories when a match exists.
- A searchable diagnostics list exposes all imported records and their raw action type, material, collision type, block health, render type, and texture filename.
- Unknown item categories and enum meanings remain unclassified. The browser does not automatically make every database record a placeable block, because the item database also contains non-block items and enum meanings must be audited first.
- Import currently lives in memory for the active page session. It does not overwrite `data/items.json`, save the source file, download textures, or alter the user's persistent world save.
- The parser is limited to the audited v22–v24 binary layout. A different version is rejected rather than being parsed with a guessed layout.


## Native action-type and collision classification

- Added `src/systems/NativeItemClassification.js` with the published `ItemType` values 0–143 and `TileCollisionType` values 0–13 from the Sensum.Framework Growtopia item database reader.
- The parser now attaches `properties.nativeClassification` to each imported item and assigns a broad catalog category only when the action type is recognized. Existing local IDs and explicit local categories are preserved.
- Action types 144 and 145 observed in the public v24 sample are deliberately left unknown because they are outside the audited enum list.
- Collision types remain explicit labels; this stage does not yet change player movement or tile collision resolution.
- The item diagnostics browser now shows action-type name, broad category, collision name, HP, material, render type, and texture path.
- Material and render-type numeric values are preserved but not translated into gameplay or rendering behavior yet.
- References: `blancos13/Sensum.Framework` `ItemType.cs` and `TileCollisionType.cs`; `StileDevs/GrowServer` `constants.ts` provides a second enum reference. These are server/reader references, not the complete proprietary client implementation.


### Safe placeable/breakable defaults for imported records

- New native catalog entries derive `placeable` only from a recognized tile-like Action Type family (block/background/door/lock).
- Non-tile families such as tools, seeds, clothing, consumables, and unknown Action Types are not automatically placeable.
- Existing local definitions keep their explicit breakability values. New recognized tile-like entries use a prototype breakable default; native `modFlag` is preserved as raw metadata and is not assumed to mean unbreakable.
- The import bridge no longer silently sets every unknown native record to breakable/placeable. This is a conservative prototype gate, not a complete port of all client/server permission and break rules.


## Chat commands, native block finder, New Get, and vending prototype

- `/find [query]` searches imported native items for tile-like records only. Results show native ID, action-type role, category, and raw rarity as tier. Lookup does not add items to inventory.
- `/world <name>` remains supported; `/help` lists commands.
- `new-get/config.json` controls `/newget add <nativeItemId> <amount>`. GitHub edits can be fetched in-game with `/newget reload`. Admin-only by default, bounded by config. Browser code never writes to GitHub and contains no GitHub token.
- Vending Machine prototype stores stock, per-item World Lock price, and seller earnings by world tile. Tap opens buy view. Owner configuration uses the Wrench; the machine requires a World-Locked world.
- Machine state is included in world save. This is a local single-player prototype; multiplayer transactions must move to a server-authoritative backend.
- Vending Machine native ID 2978 is listed in the public World Planner item record. No proprietary texture is bundled; current renderer fallback is used until a permitted texture is registered.


### Block finder allowlist

- The native finder uses an explicit allowlist of action types treated as world tiles. Known enum values such as Fist, Wrench, Gems, Achievement, Profile, Seed, Clothes, and Ticket are not treated as blocks.
- Unrecognized or not-yet-audited action types remain excluded from block search. This prevents a complete enum table from being mistaken for a complete placeable-item classification.


- Vending Machine placement is also gated to the owner of an existing World Lock; unlocked worlds and worlds owned by another player cannot place/configure a machine.


### Native Find role/tier filters and texture metadata
- The Find browser now filters by exact Action Type role, raw numeric rarity value (shown as Tier/Rarity), broad category, and layer.
- Command syntax supports query tokens such as `/find dirt role=Normal tier=1`; filters are derived from the imported native catalog.
- Result rows preserve and display native texture filename/hash, textureX/textureY, and renderType from the parsed v22–v24 record. These values are metadata only; they are not treated as atlas frame coordinates without further source verification.
- The parser's native `modFlag` bit is not used as a breakability proxy. The source name alone does not prove that the item is unbreakable; recognized tile families use the prototype breakable default until authoritative permission semantics are ported.
- New Get's current admin gate reads a local browser session object and is therefore prototype-only, not a secure authorization boundary. Do not expose it to untrusted multiplayer; production grants must be validated by a trusted server.

## Native block texture manifest (2026-12-24)

- Added `src/systems/NativeTextureManifest.js` to group parsed `items.dat` records by the exact pair `textureFileName + textureHash`.
- Each group retains the item IDs/names and raw action type, material, textureX/textureY, renderType, secondary texture path, and rarity.
- Same filename with a different hash is kept as a separate group; the hash is part of the grouping key.
- Records missing a filename or valid uint32 texture hash are listed as unresolved instead of being assigned a guessed asset.
- Duplicate native IDs are reported separately and source records are retained for diagnosis.
- Asset Diagnostics now displays group counts, searchable texture groups, item membership, unresolved records, and duplicate IDs.
- Texture coordinates are shown as raw items.dat metadata only. The manifest does not infer atlas grids, frame dimensions, sprite rectangles, file URLs, or rendering behavior.
- Added regression tests for exact filename/hash grouping, filename/hash collisions, unresolved metadata, duplicate IDs, search, and the absence of inferred atlas fields.


## Player ranks and permissions (GROW WORLD project layer)

- Added `src/systems/PlayerRankSystem.js` with the project-defined ladder: Player, Helper, Moderator, Super Moderator, Administrator, Developer, Super Developer, Co-Owner, Owner.
- This is a GROW WORLD account/permission design, not a verbatim rank list recovered from the original C++ client. The audited C++ references establish checks such as Super Admin, Admin Level, and world ownership; custom GTPS implementations use different rank names and ladders.
- Moderation, item-grant, and development permissions are separate. A Developer can manage content/assets but does not automatically receive player-ban or item-grant permissions.
- Rank assignment is bounded: ordinary rank managers can only assign lower ranks; Co-Owner cannot assign Co-Owner or Owner; only Owner can assign Owner.
- The New Get command now checks the explicit `newget.manage` permission. Administrator, Co-Owner, and Owner have it by default. Developer does not receive it merely because the title contains “Developer”.
- The existing local session is still browser-controlled. This permission module improves consistency but is not a security boundary: production multiplayer must load rank/permission claims from a trusted server and validate every privileged action server-side.
- The legacy `isAdmin` boolean remains a local compatibility fallback for the prototype only; it must be removed when trusted account authentication is introduced.


## Account rank display integration (2026-12-24)

- Prototype registration now stores new accounts with `role: "player"`; login copies the account role into the active session. Existing accounts without a role safely default to Player.
- World Select shows the current session rank beside the player name.
- In-game menu/profile displays the normalized rank and its permission list from `PlayerRankSystem.js`.
- No client-side rank editor or self-promotion command is exposed. The local prototype stores users in browser storage and is not secure; rank assignment must move to trusted server-side account administration before public multiplayer.


## Player Management service boundary

- `src/systems/PlayerManagementService.js` defines a transport-injected boundary for
  player listing, player lookup, rank assignment/revocation, and rank history.
- The service has no Local Storage fallback. If a trusted server adapter is not
  configured, every operation fails closed instead of pretending that a rank
  change succeeded.
- Rank changes are sent to the server and the server response is returned
  unchanged. The client does not decide whether an actor may grant a rank.
- The server must authenticate the actor, check `roles.assign`, enforce the
  rank hierarchy (including Owner/Co-Owner rules), validate target accounts,
  perform the mutation transactionally, and write an immutable audit record.
  It must also enforce rate limits and return explicit forbidden/validation
  errors. Client-side rank badges and permission checks are presentation only.
- The list/history methods validate response shapes and normalize pagination.
  These methods are a client integration contract, not a deployed backend;
  no live Player Management server is configured yet.

## Player Management interface (2026-12-24)

- Added a staff-facing Player Management entry for sessions whose project rank advertises `roles.assign`. This visibility check is only a UI convenience; it is not authorization.
- The panel delegates player listing to `PlayerManagementService`. It does not read a fabricated player list from localStorage and does not offer local rank edits.
- The service has no configured trusted transport in this browser prototype. Requests therefore fail closed with a clear server-not-configured message.
- The service boundary supports server-backed player listing, player lookup, rank assignment/revocation, and rank history. The server must authenticate the actor, enforce rank hierarchy and permissions, validate target IDs/ranks, and write immutable audit records.
- No rank grant/revoke controls are enabled until a trusted server adapter and server-side authorization/audit implementation exist. A client-side permission check is never sufficient.
- Local prototype accounts and their stored `role` field remain user-editable browser data. They must not be used as proof of staff identity.
- This is an interface foundation, not a completed online staff-management backend.

## Porting coverage and feature-completion policy (2026-12-24)

The target is broad feature parity for every feature that can be established from the available C++ reference material. "All C++ features" is a goal, not a claim that the current prototype is already complete. The public C++ references inspected so far are server implementations and client hook/mod projects; they do not expose every original client implementation, proprietary asset, or backend service.

### Current implementation map

| Area | Existing GROW WORLD foundation | Remaining work / evidence limit |
|---|---|---|
| World/tile data | `WorldModel.js`, native tile flags and serialization | Complete world editing rules, persistence, network authority, and renderer parity |
| Tile visuals | C++ flag renderer adapter, atlas math, RTTEX header/loader foundations | Correct source textures, sprite indices, animation timing, and full draw pipeline |
| Items database | v22-v24 `items.dat` parser and metadata projection | Runtime catalog completeness, verified action semantics, item use and drop parity |
| Inventory | Native four-slot model and PlayerItems layout adapter | Full backpack UI, item movement/use, server sync and native interaction parity |
| Find/tier | Native item find index and role/tier metadata support | Verify tier source semantics; avoid inventing tiers where source data is absent |
| Chat/commands | Chat command router and New Get configuration | Complete command catalogue and server-authoritative execution |
| Economy | Local vending-machine prototype and World Lock model | Trading, currency, shop transactions, anti-duplication, persistence and server validation |
| Player accounts/ranks | Project-defined rank/permission model and staff UI | Real authentication, trusted account database, online player state, secure role management |
| Multiplayer | No production multiplayer backend yet | Authoritative world/player state, realtime transport, reconnect, conflict handling and abuse controls |
| HUD/mobile input | Existing game HUD and touch UI foundations | Exact native layout/behavior comparison, responsive controls and device testing |

### Completion rule

A feature is marked **ported** only when its source behavior is identified, implemented in GROW WORLD, covered by tests, and manually checked in the game where visual or interaction behavior is involved. If the reference only exposes a hook signature, field layout, or partial server rule, mark the behavior as **partially known** and do not invent missing behavior. If no source implementation or lawful asset is available, record the gap and implement a clearly labeled compatible alternative only when needed.

### Player Management HTTP adapter contract

- `src/systems/HttpPlayerManagementTransport.js` provides a fetch-based HTTPS adapter for the existing `PlayerManagementService`. It injects a short-lived access-token callback and never stores tokens.
- HTTPS is required; plain HTTP is accepted only for localhost development. Redirects are rejected, browser credentials are omitted, and responses are not cached.
- Expected routes:
  - `GET /players?q=&limit=&cursor=` → `{ players: [...], nextCursor }`
  - `GET /players/:playerId` → player object with matching `id`
  - `POST /players/:playerId/rank` with `{ rankId, reason }` → `{ accepted, auditId }`
  - `POST /players/:playerId/rank/revoke` with `{ rankId, reason }` → `{ accepted, auditId }` or explicit rejection
  - `GET /players/:playerId/rank-history?limit=&cursor=` → `{ entries: [...], nextCursor }`
- Error responses should use JSON `{ code, message }`. The server, not this adapter, must authenticate and authorize every request, enforce rank hierarchy, validate input, rate-limit mutations, and write durable audit records.
- This is a client transport and API contract only. It is not a deployed backend and is not connected to the prototype UI until a real authentication provider and server are configured.
