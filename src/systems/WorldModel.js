/**
 * C++-style world data model for GROW WORLD.
 * Independent JavaScript implementation: 100x60 grid, row-major tiles,
 * foreground/background layers, and deterministic starter terrain.
 */

export const CPP_WORLD_WIDTH = 100;
export const CPP_WORLD_HEIGHT = 60;
export const CPP_SURFACE_Y = 37;
export const CPP_BEDROCK_Y = 54;
// Values verified from OSGT-QOL Android world.hpp::TileProperties.
export const CPP_TILE_FLAG_TILE_DATA = 1;
export const CPP_TILE_FLAG_LOCKED = 1 << 1;
export const CPP_TILE_FLAG_SPLICED = 1 << 2;
export const CPP_TILE_FLAG_SEED_DROP = 1 << 3;
export const CPP_TILE_FLAG_IS_TREE = 1 << 4;
export const CPP_TILE_FLAG_FACING_LEFT = 1 << 5;
export const CPP_TILE_FLAG_TOGGLED = 1 << 6;
export const CPP_TILE_FLAG_PUBLIC = 1 << 7;
export const CPP_TILE_FLAG_BGTOGGLE = 1 << 8;
export const CPP_TILE_FLAG_SILENCED = 1 << 9;
export const CPP_TILE_FLAG_WATER = 1 << 10;
export const CPP_TILE_FLAG_GLUE = 1 << 11;
export const CPP_TILE_FLAG_FIRE = 1 << 12;
export const CPP_TILE_FLAG_PAINT_RED = 1 << 13;
export const CPP_TILE_FLAG_PAINT_GREEN = 1 << 14;
export const CPP_TILE_FLAG_PAINT_BLUE = 1 << 15;

function randomRangeExclusive(min, max, random) {
  return min + Math.floor(random() * (max - min));
}

export function worldTileIndex(x, y, width = CPP_WORLD_WIDTH, height = CPP_WORLD_HEIGHT) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= width || y >= height) {
    return -1;
  }
  return y * width + x;
}

export function generateCppStyleWorld(worldName = 'START', options = {}) {
  const width = options.width ?? CPP_WORLD_WIDTH;
  const height = options.height ?? CPP_WORLD_HEIGHT;
  const surfaceY = options.surfaceY ?? CPP_SURFACE_Y;
  const bedrockY = options.bedrockY ?? CPP_BEDROCK_Y;
  const random = typeof options.random === 'function' ? options.random : Math.random;

  if (width !== 100 || height !== 60) throw new RangeError('Generator acuan Gurotopia menggunakan world 100x60.');
  if (surfaceY !== 37 || bedrockY !== 54) throw new RangeError('Lapisan generator harus mengikuti source: surface 37, bedrock 54.');

  // Port of Gurotopia/include/database/world.cpp::generate_world.
  const mainDoorX = randomRangeExclusive(2, 56, random); // C++ RandomRange upper bound is exclusive.
  const tiles = Array.from({ length: 60 }, () => Array(100).fill(null));
  const bgTiles = Array.from({ length: 60 }, () => Array(100).fill(null));
  const tileFlags = Array.from({ length: 60 }, () => Array(100).fill(0));
  const tileVisuals = Array.from({ length: 60 }, () => Array.from({ length: 100 }, () => ({ foreground: 0, background: 0 })));

  for (let index = 0; index < 6000; index++) {
    const x = index % 100;
    const y = Math.floor(index / 100);
    if (index >= 3700) {
      bgTiles[y][x] = 'cave_bg'; // item 14
      if (index >= 3800 && index < 5000 && randomRangeExclusive(0, 38, random) <= 1) {
        tiles[y][x] = 'rock'; // item 10
      } else if (index > 5000 && index < 5400 && randomRangeExclusive(0, 8, random) < 3) {
        tiles[y][x] = 'lava'; // item 4
      } else {
        tiles[y][x] = index >= 5400 ? 'bedrock' : 'dirt'; // items 8 / 2
      }
    }
    if (index === mainDoorX + 36 * 100) tiles[y][x] = 'door'; // item 6
    else if (index === mainDoorX + 37 * 100) tiles[y][x] = 'bedrock';
  }

  return {
    version: 2, width: 100, height: 60, surfaceY: 37, bedrockY: 54,
    spawn: { x: mainDoorX, y: 35 }, tiles, bgTiles, tileFlags, tileVisuals,
    generator: 'gurotopia.generate_world'
  };
}

/**
 * Migrate an older 2D save without discarding its placed blocks.
 * Old rows/columns are copied over a freshly generated deeper world.
 */
export function migrateWorldGrid(saved, generated) {
  if (!generated || !Array.isArray(generated.tiles) || !Array.isArray(generated.bgTiles)) {
    throw new TypeError('Generated world tidak valid.');
  }
  const width = generated.width;
  const height = generated.height;
  const validGrid = (grid) => Array.isArray(grid) && grid.length > 0 &&
    grid.every(row => Array.isArray(row) && row.length > 0);
  if (!saved || !validGrid(saved.tiles) || !validGrid(saved.bgTiles)) {
    return { ...generated, migrated: false };
  }

  const oldHeight = Math.min(saved.tiles.length, height);
  const oldWidth = Math.min(
    width,
    Math.max(0, ...saved.tiles.slice(0, oldHeight).map(row => row.length))
  );
  const tiles = generated.tiles.map(row => row.slice());
  const bgTiles = generated.bgTiles.map(row => row.slice());
  const tileFlags = Array.isArray(generated.tileFlags) ? generated.tileFlags.map(row => row.slice()) :
    Array.from({ length: height }, () => Array(width).fill(0));
  const tileVisuals = Array.isArray(generated.tileVisuals) ? generated.tileVisuals.map(row => row.map(v => ({ ...v }))) :
    Array.from({ length: height }, () => Array.from({ length: width }, () => ({ foreground: 0, background: 0 })));

  for (let y = 0; y < oldHeight; y++) {
    for (let x = 0; x < oldWidth; x++) {
      if (x < saved.tiles[y].length) {
        const legacyBottomBedrock = saved.tiles.length < height && y >= oldHeight - 3 && saved.tiles[y][x] === 'bedrock';
        if (!legacyBottomBedrock) tiles[y][x] = saved.tiles[y][x] ?? null;
      }
      if (y < saved.bgTiles.length && x < saved.bgTiles[y].length) {
        bgTiles[y][x] = saved.bgTiles[y][x] ?? null;
      }
      if (Array.isArray(saved.tileFlags) && y < saved.tileFlags.length && x < (saved.tileFlags[y]?.length ?? 0)) {
        tileFlags[y][x] = Number(saved.tileFlags[y][x]) & 0xFFFF;
      }
      if (Array.isArray(saved.tileVisuals) && y < saved.tileVisuals.length && x < (saved.tileVisuals[y]?.length ?? 0)) {
        const visual = saved.tileVisuals[y][x] ?? {};
        tileVisuals[y][x] = { foreground: Number(visual.foreground) & 0xFFFF, background: Number(visual.background) & 0xFFFF };
      }
    }
  }

  // If an older save had no valid entrance, keep the generated entrance.
  const hasDoor = tiles.some(row => row.includes('door'));
  if (!hasDoor) tiles[generated.spawn.y + 1][generated.spawn.x] = 'door';

  return {
    ...generated,
    tiles,
    bgTiles,
    tileFlags,
    tileVisuals,
    migrated: saved.tiles.length !== height || saved.tiles.some(row => row.length !== width)
  };
}

/**
 * Convert the runtime 2D layers into a C++-style flat block table and
 * attach the world-owned collections used by doors, signs, trees and drops.
 * This is a local persistence model, not a network packet serializer.
 */
export function createWorldDocument(world, metadata = {}) {
  if (!world || !Array.isArray(world.tiles) || !Array.isArray(world.bgTiles) ||
      world.tiles.length !== world.height || world.bgTiles.length !== world.height) {
    throw new TypeError('World grid tidak valid untuk dibuat menjadi dokumen.');
  }
  const blocks = [];
  for (let y = 0; y < world.height; y++) {
    if (!Array.isArray(world.tiles[y]) || !Array.isArray(world.bgTiles[y]) ||
        world.tiles[y].length !== world.width || world.bgTiles[y].length !== world.width) {
      throw new TypeError('Ukuran baris world tidak konsisten.');
    }
    for (let x = 0; x < world.width; x++) {
      // Native-inspired record: [fg, bg, state0..state3, fgHits, bgHits, flags, visualFG, visualBG].
      const flags = Array.isArray(world.tileFlags?.[y]) ? Number(world.tileFlags[y][x]) & 0xFFFF : 0;
      const visual = world.tileVisuals?.[y]?.[x] ?? {};
      blocks.push([world.tiles[y][x] ?? null, world.bgTiles[y][x] ?? null, 0, 0, 0, 0, 0, 0, flags, Number(visual.foreground) & 0xFFFF, Number(visual.background) & 0xFFFF]);
    }
  }

  return {
    schemaVersion: 1,
    name: String(metadata.name ?? 'START').toUpperCase().slice(0, 18),
    width: world.width,
    height: world.height,
    surfaceY: world.surfaceY,
    spawn: { ...world.spawn },
    ownerId: metadata.ownerId ?? null,
    isPublic: metadata.isPublic === true,
    lockState: Number(metadata.lockState ?? 0) >>> 0,
    minimumEntryLevel: Math.max(1, Number(metadata.minimumEntryLevel ?? 1) || 1),
    tempo: Math.max(1, Number(metadata.tempo ?? 100) || 100),
    worldTimer: Math.max(0, Number(metadata.worldTimer ?? 0) || 0),
    access: Array.isArray(metadata.access) ? [...new Set(metadata.access)] : [],
    accessOffers: Array.isArray(metadata.accessOffers) ? [...new Set(metadata.accessOffers)] : [],
    blocks,
    tileLocks: Array.isArray(metadata.tileLocks) ? metadata.tileLocks.map(lock => ({ ...lock })) : [],
    objects: Array.isArray(metadata.objects) ? metadata.objects.map(object => ({ ...object })) : [],
    doors: Array.isArray(metadata.doors) ? metadata.doors.map(door => ({ ...door })) : [
      { x: world.spawn.x, y: world.spawn.y + 1, label: 'EXIT', destination: '' }
    ],
    signs: Array.isArray(metadata.signs) ? metadata.signs.map(sign => ({ ...sign })) : [],
    trees: Array.isArray(metadata.trees) ? metadata.trees.map(tree => ({ ...tree })) : [],
    randomBlocks: Array.isArray(metadata.randomBlocks) ? metadata.randomBlocks.map(block => ({ ...block })) : [],
    weather: metadata.weather ?? { id: 0, x: 0, y: 0 }
  };
}



/** Restore runtime 2D layers from the compact flat block table. */
export function hydrateWorldDocument(document) {
  if (!document || document.schemaVersion !== 1 ||
      !Number.isInteger(document.width) || !Number.isInteger(document.height) ||
      document.width < 1 || document.height < 1 ||
      !Array.isArray(document.blocks) ||
      document.blocks.length !== document.width * document.height) {
    throw new TypeError('World document tidak valid atau ukurannya tidak cocok.');
  }
  const tiles = Array.from({ length: document.height }, () => Array(document.width).fill(null));
  const bgTiles = Array.from({ length: document.height }, () => Array(document.width).fill(null));
  const tileFlags = Array.from({ length: document.height }, () => Array(document.width).fill(0));
  const tileVisuals = Array.from({ length: document.height }, () => Array.from({ length: document.width }, () => ({ foreground: 0, background: 0 })));
  const blockStates = [];
  for (let index = 0; index < document.blocks.length; index++) {
    const record = document.blocks[index];
    if (!Array.isArray(record) || ![8, 9, 11].includes(record.length)) {
      throw new TypeError('Record block ke-' + index + ' harus berisi 8, 9, atau 11 nilai.');
    }
    const x = index % document.width;
    const y = Math.floor(index / document.width);
    tiles[y][x] = record[0] ?? null;
    bgTiles[y][x] = record[1] ?? null;
    blockStates.push({
      state: record.slice(2, 6).map(value => Number(value) & 0xFF),
      hits: record.slice(6, 8).map(value => Math.max(0, Number(value) || 0))
    });
    tileFlags[y][x] = record.length >= 9 ? Number(record[8]) & 0xFFFF : 0;
    if (record.length === 11) tileVisuals[y][x] = { foreground: Number(record[9]) & 0xFFFF, background: Number(record[10]) & 0xFFFF };
  }
  return {
    version: 2,
    width: document.width,
    height: document.height,
    surfaceY: Number(document.surfaceY) || CPP_SURFACE_Y,
    spawn: document.spawn && Number.isInteger(document.spawn.x) && Number.isInteger(document.spawn.y)
      ? { x: document.spawn.x, y: document.spawn.y }
      : { x: 2, y: CPP_SURFACE_Y - 2 },
    tiles,
    bgTiles,
    tileFlags,
    tileVisuals,
    blockStates,
    metadata: {
      name: document.name,
      ownerId: document.ownerId ?? null,
      isPublic: document.isPublic === true,
      lockState: Number(document.lockState) || 0,
      minimumEntryLevel: Math.max(1, Number(document.minimumEntryLevel) || 1),
      tempo: Math.max(1, Number(document.tempo) || 100),
      worldTimer: Math.max(0, Number(document.worldTimer) || 0),
      access: Array.isArray(document.access) ? [...document.access] : [],
      accessOffers: Array.isArray(document.accessOffers) ? [...document.accessOffers] : [],
      tileLocks: Array.isArray(document.tileLocks) ? document.tileLocks.map(lock => ({ ...lock })) : [],
      objects: Array.isArray(document.objects) ? document.objects.map(object => ({ ...object })) : [],
      doors: Array.isArray(document.doors) ? document.doors.map(door => ({ ...door })) : [],
      signs: Array.isArray(document.signs) ? document.signs.map(sign => ({ ...sign })) : [],
      trees: Array.isArray(document.trees) ? document.trees.map(tree => ({ ...tree })) : [],
      randomBlocks: Array.isArray(document.randomBlocks) ? document.randomBlocks.map(block => ({ ...block })) : [],
      weather: document.weather ?? { id: 0, x: 0, y: 0 }
    }
  };
}
