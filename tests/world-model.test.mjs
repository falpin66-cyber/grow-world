import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPP_WORLD_WIDTH, CPP_WORLD_HEIGHT, CPP_SURFACE_Y, CPP_BEDROCK_Y,
  generateCppStyleWorld, migrateWorldGrid, worldTileIndex
} from '../src/systems/WorldModel.js';

test('generates the C++-style 100x60 world grid and row-major indexes', () => {
  const world = generateCppStyleWorld('TEST_WORLD');
  assert.equal(world.width, 100);
  assert.equal(world.height, 60);
  assert.equal(world.tiles.length, 60);
  assert.equal(world.tiles[0].length, 100);
  assert.equal(worldTileIndex(4, 3), 304);
  assert.equal(worldTileIndex(-1, 0), -1);
});

test('generates entrance, cave background and bedrock strata', () => {
  const world = generateCppStyleWorld('ENTRANCE');
  assert.equal(world.tiles[world.spawn.y + 1][world.spawn.x], 'door');
  assert.equal(world.tiles[CPP_BEDROCK_Y][0], 'bedrock');
  assert.equal(world.bgTiles[CPP_SURFACE_Y][0], 'cave_bg');
  assert.equal(world.bgTiles[CPP_SURFACE_Y - 1][0], null);
});

test('generation is deterministic for the same world name', () => {
  assert.deepEqual(generateCppStyleWorld('SAME').tiles, generateCppStyleWorld('SAME').tiles);
  assert.notDeepEqual(generateCppStyleWorld('ALPHA').tiles, generateCppStyleWorld('BETA').tiles);
});

test('migrates a legacy 80x36 save while preserving its placed blocks', () => {
  const generated = generateCppStyleWorld('MIGRATION');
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

test('keeps generated terrain if there is no usable save', () => {
  const generated = generateCppStyleWorld('FRESH');
  const migrated = migrateWorldGrid(null, generated);
  assert.deepEqual(migrated.tiles, generated.tiles);
  assert.equal(migrated.migrated, false);
});
