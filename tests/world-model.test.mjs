import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPP_WORLD_WIDTH, CPP_WORLD_HEIGHT, CPP_SURFACE_Y, CPP_BEDROCK_Y,
  CPP_TILE_FLAG_TILE_DATA, CPP_TILE_FLAG_LOCKED, CPP_TILE_FLAG_SPLICED,
  CPP_TILE_FLAG_SEED_DROP, CPP_TILE_FLAG_IS_TREE, CPP_TILE_FLAG_FACING_LEFT,
  CPP_TILE_FLAG_TOGGLED, CPP_TILE_FLAG_PUBLIC, CPP_TILE_FLAG_BGTOGGLE,
  CPP_TILE_FLAG_SILENCED, CPP_TILE_FLAG_WATER, CPP_TILE_FLAG_GLUE,
  CPP_TILE_FLAG_FIRE, CPP_TILE_FLAG_PAINT_RED, CPP_TILE_FLAG_PAINT_GREEN,
  CPP_TILE_FLAG_PAINT_BLUE,
  generateCppStyleWorld, migrateWorldGrid, worldTileIndex, createWorldDocument, hydrateWorldDocument
} from '../src/systems/WorldModel.js';

test('uses the C++ 100x60 world grid and row-major indexes', () => {
  const world = generateCppStyleWorld('TEST_WORLD');
  assert.equal(world.width, 100);
  assert.equal(world.height, 60);
  assert.equal(world.tiles.length, 60);
  assert.equal(world.tiles[0].length, 100);
  assert.equal(worldTileIndex(4, 3), 304);
  assert.equal(worldTileIndex(-1, 0), -1);
});

test('ports Gurotopia generator item IDs, layers and door placement', () => {
  const world = generateCppStyleWorld('ENTRANCE', { random: () => 0 });
  assert.equal(world.tiles[36][2], 'door');
  assert.equal(world.tiles[37][2], 'bedrock');
  assert.equal(world.tiles[36][1], null);
  assert.equal(world.tiles[37][0], 'dirt');
  assert.equal(world.tiles[CPP_BEDROCK_Y][0], 'bedrock');
  assert.equal(world.bgTiles[CPP_SURFACE_Y][0], 'cave_bg');
  assert.equal(world.bgTiles[CPP_SURFACE_Y - 1][0], null);
});

test('generator accepts a controlled RNG without name-seeded terrain', () => {
  const a = generateCppStyleWorld('ALPHA', { random: () => 0 });
  const b = generateCppStyleWorld('BETA', { random: () => 0 });
  assert.deepEqual(a.tiles, b.tiles);
  assert.equal(a.tiles[36][2], 'door');
  assert.equal(a.generator, 'gurotopia.generate_world');
});

test('migrates a legacy 80x36 save while preserving its placed blocks', () => {
  const generated = generateCppStyleWorld('MIGRATION', { random: () => 0 });
  const oldTiles = Array.from({ length: 36 }, () => Array(80).fill(null));
  const oldBg = Array.from({ length: 36 }, () => Array(80).fill(null));
  oldTiles[10][12] = 'brick';
  oldBg[11][13] = 'cave_bg';
  const migrated = migrateWorldGrid({ tiles: oldTiles, bgTiles: oldBg }, generated);
  assert.equal(migrated.tiles.length, 60);
  assert.equal(migrated.tiles[10][12], 'brick');
  assert.equal(migrated.bgTiles[11][13], 'cave_bg');
  assert.equal(migrated.tiles[59][99], 'bedrock');
  assert.equal(migrated.migrated, true);
});

test('keeps source-generated terrain if there is no usable save', () => {
  const generated = generateCppStyleWorld('FRESH', { random: () => 0 });
  const migrated = migrateWorldGrid(null, generated);
  assert.deepEqual(migrated.tiles, generated.tiles);
  assert.equal(migrated.migrated, false);
});


test('builds a flat C++-style block table with independent state and hit fields', () => {
  const world = generateCppStyleWorld('DOCUMENT', { random: () => 0 });
  const document = createWorldDocument(world, {
    name: 'DOCUMENT',
    ownerId: 'player',
    access: ['friend', 'friend'],
    objects: [{ id: 'dirt', count: 3, x: 4, y: 5 }]
  });
  assert.equal(document.blocks.length, 100 * 60);
  assert.equal(document.blocks[0].length, 11);
  assert.equal(document.blocks[0][8], 0);
  assert.equal(document.blocks[(world.spawn.y + 1) * 100 + world.spawn.x][0], 'door');
  assert.equal(document.access.length, 1);
  assert.equal(document.objects.length, 1);
  assert.equal(document.doors[0].label, 'EXIT');
});

test('rejects inconsistent world layer dimensions when building a document', () => {
  const world = generateCppStyleWorld('INVALID', { random: () => 0 });
  world.tiles[0] = [];
  assert.throws(() => createWorldDocument(world), /Ukuran baris world tidak konsisten/);
});


test('round-trips compact block records, native tile flags and world collections', () => {
  const world = generateCppStyleWorld('ROUND_TRIP', { random: () => 0 });
  world.tileFlags[8][9] = CPP_TILE_FLAG_WATER | CPP_TILE_FLAG_FIRE;
  world.tileVisuals[8][9] = { foreground: 13, background: 27 };
  const document = createWorldDocument(world, { name: 'ROUND_TRIP', objects: [{ id: 'dirt', count: 4 }], trees: [{ seedItemId: 'native_10', x: 8, y: 9, plantedAt: 1000, growTimeMs: 60000 }] });
  const hydrated = hydrateWorldDocument(document);
  assert.deepEqual(hydrated.tiles, world.tiles);
  assert.deepEqual(hydrated.bgTiles, world.bgTiles);
  assert.deepEqual(hydrated.tileFlags, world.tileFlags);
  assert.deepEqual(hydrated.tileVisuals, world.tileVisuals);
  assert.deepEqual(hydrated.tileVisuals[8][9], { foreground: 13, background: 27 });
  assert.equal(hydrated.tileFlags[8][9], CPP_TILE_FLAG_WATER | CPP_TILE_FLAG_FIRE);
  assert.equal(hydrated.metadata.objects[0].count, 4);
  assert.equal(hydrated.metadata.trees[0].seedItemId, 'native_10');
  assert.equal(hydrated.metadata.trees[0].growTimeMs, 60000);
  assert.equal(hydrated.width, 100);
  assert.equal(hydrated.height, 60);
});

test('rejects malformed compact block records', () => {
  const world = generateCppStyleWorld('BAD_RECORD', { random: () => 0 });
  const document = createWorldDocument(world);
  document.blocks[0] = [null, null];
  assert.throws(() => hydrateWorldDocument(document), /harus berisi 8, 9, atau 11 nilai/);
});

test('exports native TileProperties bit masks from world.hpp', () => {
  assert.deepEqual([
    CPP_TILE_FLAG_TILE_DATA, CPP_TILE_FLAG_LOCKED, CPP_TILE_FLAG_SPLICED,
    CPP_TILE_FLAG_SEED_DROP, CPP_TILE_FLAG_IS_TREE, CPP_TILE_FLAG_FACING_LEFT,
    CPP_TILE_FLAG_TOGGLED, CPP_TILE_FLAG_PUBLIC, CPP_TILE_FLAG_BGTOGGLE,
    CPP_TILE_FLAG_SILENCED, CPP_TILE_FLAG_WATER, CPP_TILE_FLAG_GLUE,
    CPP_TILE_FLAG_FIRE, CPP_TILE_FLAG_PAINT_RED, CPP_TILE_FLAG_PAINT_GREEN,
    CPP_TILE_FLAG_PAINT_BLUE
  ], [1,2,4,8,16,32,64,128,256,512,1024,2048,4096,8192,16384,32768]);
});
