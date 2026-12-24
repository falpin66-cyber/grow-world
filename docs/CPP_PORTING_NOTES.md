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
