/**
 * C++-style world data model for GROW WORLD.
 * Independent JavaScript implementation: 100x60 grid, row-major tiles,
 * foreground/background layers, and deterministic starter terrain.
 */

export const CPP_WORLD_WIDTH = 100;
export const CPP_WORLD_HEIGHT = 60;
export const CPP_SURFACE_Y = 37;
export const CPP_BEDROCK_Y = 54;

function randomRangeInclusive(min, max, random) {
  return min + Math.floor(random() * (max - min + 1));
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

  if (width !== 100 || height !== 60) {
    throw new RangeError('Generator acuan Gurotopia menggunakan world 100x60.');
  }
  if (surfaceY !== 37 || bedrockY !== 54) {
    throw new RangeError('Lapisan generator harus mengikuti source: surface 37, bedrock 54.');
  }

  // Port of Gurotopia/include/database/world.cpp::generate_world.
  // RandomRange(2, 56) selects the main-door column.
  const mainDoorX = randomRangeInclusive(2, 56, random);
  const tiles = Array.from({ length: 60 }, () => Array(100).fill(null));
  const bgTiles = Array.from({ length: 60 }, () => Array(100).fill(null));

  for (let index = 0; index < 6000; index++) {
    const x = index % 100;
    const y = Math.floor(index / 100);
    if (index >= 3700) {
      bgTiles[y][x] = 'cave_bg'; // item 14
      if (index >= 3800 && index < 5000 && randomRangeInclusive(0, 38, random) <= 1) {
        tiles[y][x] = 'rock'; // item 10
      } else if (index > 5000 && index < 5400 && randomRangeInclusive(0, 8, random) < 3) {
        tiles[y][x] = 'lava'; // item 4
      } else {
        tiles[y][x] = index >= 5400 ? 'bedrock' : 'dirt'; // items 8 / 2
      }
    }

    if (index === mainDoorX + 36 * 100) {
      tiles[y][x] = 'door'; // main door item 6
    } else if (index === mainDoorX + 37 * 100) {
      tiles[y][x] = 'bedrock'; // bedrock directly below the door
    }
  }

  return {
    version: 2,
    width: 100,
    height: 60,
    surfaceY: 37,
    bedrockY: 54,
    spawn: { x: mainDoorX, y: 35 },
    tiles,
    bgTiles,
    generator: 'gurotopia.generate_world'
  };
}

