/**
 * C++-style world data model for GROW WORLD.
 * Independent JavaScript implementation: 100x60 grid, row-major tiles,
 * foreground/background layers, and deterministic starter terrain.
 */

export const CPP_WORLD_WIDTH = 100;
export const CPP_WORLD_HEIGHT = 60;
export const CPP_SURFACE_Y = 37;
export const CPP_BEDROCK_Y = 54;

function hashSeed(value) {
  let hash = 2166136261;
  for (const char of String(value ?? 'START')) {
    hash ^= char.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state += 0x6D2B79F5;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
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
  if (!Number.isInteger(width) || width < 16 || !Number.isInteger(height) || height < 20) {
    throw new RangeError('Dimensi world minimal 16x20 dan harus berupa integer.');
  }
  if (surfaceY < 2 || surfaceY >= height - 4 || bedrockY <= surfaceY || bedrockY >= height) {
    throw new RangeError('Batas surface/bedrock tidak valid.');
  }

  const random = seededRandom(hashSeed(String(worldName).toUpperCase()));
  const tiles = Array.from({ length: height }, () => Array(width).fill(null));
  const bgTiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, () => y >= surfaceY ? 'cave_bg' : null)
  );

  const doorX = Math.max(2, Math.min(width - 3, Math.floor(width * 0.5 + (random() - 0.5) * width * 0.54)));
  for (let y = surfaceY; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (y >= bedrockY) {
        tiles[y][x] = 'bedrock';
      } else if (y === surfaceY && x === doorX) {
        tiles[y][x] = 'bedrock';
      } else if (y >= surfaceY + 1 && y < surfaceY + 13 && random() < 1 / 39) {
        tiles[y][x] = 'rock';
      } else if (y > surfaceY + 13 && y < bedrockY && random() < 3 / 9) {
        tiles[y][x] = 'lava';
      } else {
        tiles[y][x] = 'dirt';
      }
    }
  }

  // Entrance is placed immediately above the first underground row.
  tiles[surfaceY - 1][doorX] = 'door';
  return {
    version: 2,
    width,
    height,
    surfaceY,
    bedrockY,
    spawn: { x: doorX, y: surfaceY - 2 },
    tiles,
    bgTiles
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

  for (let y = 0; y < oldHeight; y++) {
    for (let x = 0; x < oldWidth; x++) {
      if (x < saved.tiles[y].length) {
        const legacyBottomBedrock = saved.tiles.length < height && y >= oldHeight - 3 && saved.tiles[y][x] === 'bedrock';
        if (!legacyBottomBedrock) tiles[y][x] = saved.tiles[y][x] ?? null;
      }
      if (y < saved.bgTiles.length && x < saved.bgTiles[y].length) {
        bgTiles[y][x] = saved.bgTiles[y][x] ?? null;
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
    migrated: saved.tiles.length !== height || saved.tiles.some(row => row.length !== width)
  };
}
