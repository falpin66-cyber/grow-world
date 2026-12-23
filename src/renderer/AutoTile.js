/**
 * AutoTile.js — Seamless Connected Dirt, Dynamic Surface Grass & Growtopia Cave Background
 * Digunakan oleh index.html modular GROW WORLD (falpin66-cyber/grow-world).
 *
 * Fitur:
 *  - Membersihkan border hitam / padding transparan pada dirt.rttex (mis. 600x600)
 *  - Memisahkan warna rumput atas & inti tanah cokelat tanpa rumput
 *  - Menormalkan pencahayaan diagonal agar antar-blok dirt menyambung rata tanpa garis pisah
 *  - Auto-tiling 4 arah (rumput otomatis hanya muncul di dirt yang atasnya kosong/udara/pintu)
 *  - Saat dirt atas dihancurkan, dirt tepat di bawahnya otomatis memunculkan rumput
 *  - Membuat sprite Cave Background (dinding gua cokelat khas Growtopia) yang mulus + bayangan kedalaman
 */

export const SOLID_TERRAIN = new Set(['dirt', 'grass', 'rock', 'bedrock', 'lava', 'wood', 'brick']);

function hash2D(x, y, seed = 0) {
  let n = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : v | 0;
}

function rgbStr(c, alpha = 1) {
  const r = clampByte(c[0]);
  const g = clampByte(c[1]);
  const b = clampByte(c[2]);
  return alpha < 1 ? `rgba(${r},${g},${b},${alpha})` : `rgb(${r},${g},${b})`;
}

function shade(c, factor) {
  return [clampByte(c[0] * factor), clampByte(c[1] * factor), clampByte(c[2] * factor)];
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function isBgPixel(r, g, b, a) {
  return a < 30 || (r < 28 && g < 28 && b < 28);
}

function isGreenPixel(r, g, b, a) {
  return a >= 80 && g > r + 14 && g > b + 14 && g > 48;
}

function isBrownDirtPixel(r, g, b, a) {
  if (a < 180) return false;
  if (r < 34 && g < 30 && b < 26) return false;
  if (g > r + 10) return false;
  return r >= g && r >= b - 4;
}

function percentile(sortedArr, p) {
  if (!sortedArr.length) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.max(0, Math.floor((sortedArr.length - 1) * p)));
  return sortedArr[idx];
}

function sampleMedianColor(list, fallback) {
  if (!list.length) return fallback.slice();
  const rs = list.map((c) => c[0]).sort((a, b) => a - b);
  const gs = list.map((c) => c[1]).sort((a, b) => a - b);
  const bs = list.map((c) => c[2]).sort((a, b) => a - b);
  return [percentile(rs, 0.5), percentile(gs, 0.5), percentile(bs, 0.5)];
}

function samplePercentileColor(list, p, fallback) {
  if (!list.length) return fallback.slice();
  const byLum = list.slice().sort((a, b) => (a[0] + a[1] + a[2]) - (b[0] + b[1] + b[2]));
  return byLum[Math.min(byLum.length - 1, Math.max(0, Math.floor((byLum.length - 1) * p)))].slice();
}

/**
 * Apakah tile tetangga (nx, ny) dianggap solid sehingga menahan rumput
 * atau membuat dirt menyambung rata tanpa garis batas.
 */
export function isTerrainSolid(tiles, nx, ny, worldW, worldH) {
  if (nx < 0 || nx >= worldW || ny >= worldH) return true;
  if (ny < 0) return false;
  const id = tiles[ny]?.[nx];
  return Boolean(id && SOLID_TERRAIN.has(id));
}

export function isExposedTop(tiles, x, y, worldW, worldH) {
  if (y <= 0) return true;
  const above = tiles[y - 1]?.[x];
  return !above || !SOLID_TERRAIN.has(above);
}

/**
 * Ekstrak sprite dirt polos (tanpa rumput, tanpa border hitam, rata & seamless)
 * sekaligus palet & strip rumput atas dari canvas hasil decode dirt.rttex (mis. 600x600).
 */
export function extractDirtSprites(srcCanvas, tileSize = 32) {
  const defaultPalette = {
    base: [122, 79, 44],
    mid: [104, 66, 36],
    dark: [78, 48, 25],
    light: [148, 99, 58],
    border: [50, 30, 14],
    grassTop: [106, 212, 58],
    grassMid: [68, 174, 38],
    grassDark: [42, 120, 26],
    grassLip: [29, 82, 18]
  };

  const palette = { ...defaultPalette };
  let rawCoreCanvas = null;
  let usedSourceTexture = false;

  if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
    try {
      const workW = Math.min(srcCanvas.width, 160);
      const workH = Math.min(srcCanvas.height, 160);
      const wc = makeCanvas(workW, workH);
      const wg = wc.getContext('2d', { willReadFrequently: true });
      wg.drawImage(srcCanvas, 0, 0, workW, workH);
      const data = wg.getImageData(0, 0, workW, workH).data;

      // 1) Deteksi bounding box blok asli (lewati margin hitam / transparan di sekeliling)
      const rowFg = new Float32Array(workH);
      const colFg = new Float32Array(workW);
      for (let y = 0; y < workH; y++) {
        for (let x = 0; x < workW; x++) {
          const i = (y * workW + x) * 4;
          if (!isBgPixel(data[i], data[i + 1], data[i + 2], data[i + 3])) {
            rowFg[y] += 1 / workW;
            colFg[x] += 1 / workH;
          }
        }
      }

      let top = 0, bottom = workH - 1, left = 0, right = workW - 1;
      while (top < workH - 1 && rowFg[top] < 0.30) top++;
      while (bottom > top && rowFg[bottom] < 0.30) bottom--;
      while (left < workW - 1 && colFg[left] < 0.30) left++;
      while (right > left && colFg[right] < 0.30) right--;

      const bw = Math.max(8, right - left + 1);
      const bh = Math.max(8, bottom - top + 1);

      // Potong sedikit ke dalam supaya outline gelap tepi kiri/kanan/bawah ikut terbuang
      const ix0 = left + Math.max(1, Math.floor(bw * 0.08));
      const ix1 = right - Math.max(1, Math.floor(bw * 0.08));
      const iy1 = bottom - Math.max(1, Math.floor(bh * 0.08));

      // 2) Deteksi batas bawah rumput hijau
      const grassEnds = [];
      const greenSamples = [];
      for (let x = ix0; x <= ix1; x++) {
        let lastGreen = -1;
        for (let y = top; y <= iy1; y++) {
          const i = (y * workW + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (isGreenPixel(r, g, b, a)) {
            lastGreen = y;
            if ((x + y) % 3 === 0) greenSamples.push([r, g, b]);
          }
        }
        if (lastGreen >= top) grassEnds.push(lastGreen);
      }

      grassEnds.sort((a, b) => a - b);
      const grassMax = grassEnds.length
        ? percentile(grassEnds, 0.96)
        : top + Math.floor(bh * 0.25);

      const dirtTop = Math.min(iy1 - 4, grassMax + Math.max(2, Math.floor(bh * 0.05)));

      // 3) Kumpulkan warna cokelat asli dari inti dirt (bebas rumput & bebas garis hitam)
      const brownSamples = [];
      for (let y = dirtTop; y <= iy1; y++) {
        for (let x = ix0; x <= ix1; x++) {
          const i = (y * workW + x) * 4;
          const r = data[i], g = data[i + 1], b = data[i + 2], a = data[i + 3];
          if (isBrownDirtPixel(r, g, b, a)) {
            brownSamples.push([r, g, b]);
          }
        }
      }

      if (brownSamples.length >= 20) {
        const base = sampleMedianColor(brownSamples, defaultPalette.base);
        const light = samplePercentileColor(brownSamples, 0.85, defaultPalette.light);
        const dark = samplePercentileColor(brownSamples, 0.20, defaultPalette.dark);
        palette.base = base;
        palette.light = light;
        palette.dark = dark;
        palette.mid = [
          Math.round((base[0] + dark[0]) * 0.5),
          Math.round((base[1] + dark[1]) * 0.5),
          Math.round((base[2] + dark[2]) * 0.5)
        ];
        palette.border = shade(dark, 0.58);
      }

      if (greenSamples.length >= 12) {
        palette.grassTop = samplePercentileColor(greenSamples, 0.88, defaultPalette.grassTop);
        palette.grassMid = sampleMedianColor(greenSamples, defaultPalette.grassMid);
        palette.grassDark = samplePercentileColor(greenSamples, 0.16, defaultPalette.grassDark);
        palette.grassLip = shade(palette.grassDark, 0.65);
      }

      // 4) Buat texture 32x32 dirt murni dari core RTTEX yang dinormalisasi pencahayaannya
      const coreW = Math.max(4, ix1 - ix0 + 1);
      const coreH = Math.max(4, iy1 - dirtTop + 1);
      if (coreW >= 8 && coreH >= 8 && brownSamples.length >= 20) {
        rawCoreCanvas = makeCanvas(tileSize, tileSize);
        const rg = rawCoreCanvas.getContext('2d', { willReadFrequently: true });
        rg.imageSmoothingEnabled = true;
        rg.drawImage(wc, ix0, dirtTop, coreW, coreH, 0, 0, tileSize, tileSize);

        const img = rg.getImageData(0, 0, tileSize, tileSize);
        const px = img.data;

        const clean = new Float32Array(tileSize * tileSize * 3);
        for (let idx = 0; idx < tileSize * tileSize; idx++) {
          const i = idx * 4;
          const r = px[i], g = px[i + 1], b = px[i + 2], a = px[i + 3];
          if (!isBrownDirtPixel(r, g, b, a)) {
            clean[idx * 3] = palette.base[0];
            clean[idx * 3 + 1] = palette.base[1];
            clean[idx * 3 + 2] = palette.base[2];
          } else {
            clean[idx * 3] = r;
            clean[idx * 3 + 1] = g;
            clean[idx * 3 + 2] = b;
          }
        }

        // High-pass leveling agar shading diagonal hilang & sambungan antar-blok mulus rata
        const rad = 5;
        const detailStrength = 0.55;
        for (let y = 0; y < tileSize; y++) {
          for (let x = 0; x < tileSize; x++) {
            let sr = 0, sg = 0, sb = 0, cnt = 0;
            for (let dy = -rad; dy <= rad; dy += 2) {
              const yy = Math.min(tileSize - 1, Math.max(0, y + dy));
              for (let dx = -rad; dx <= rad; dx += 2) {
                const xx = Math.min(tileSize - 1, Math.max(0, x + dx));
                const k = (yy * tileSize + xx) * 3;
                sr += clean[k];
                sg += clean[k + 1];
                sb += clean[k + 2];
                cnt++;
              }
            }
            const idx = y * tileSize + x;
            const k = idx * 3;
            const o = idx * 4;
            const localR = sr / cnt;
            const localG = sg / cnt;
            const localB = sb / cnt;
            px[o] = clampByte(palette.base[0] + (clean[k] - localR) * detailStrength);
            px[o + 1] = clampByte(palette.base[1] + (clean[k + 1] - localG) * detailStrength);
            px[o + 2] = clampByte(palette.base[2] + (clean[k + 2] - localB) * detailStrength);
            px[o + 3] = 255;
          }
        }

        // Cross-fade tepi toroidal agar pinggir kiri=kanan & atas=bawah benar-benar nyambung
        const wrapped = new Uint8ClampedArray(px);
        const edge = 6;
        const half = tileSize >> 1;
        for (let y = 0; y < tileSize; y++) {
          const wy = y < edge
            ? 0.5 - 0.5 * Math.cos(Math.PI * (y / edge))
            : y >= tileSize - edge
              ? 0.5 - 0.5 * Math.cos(Math.PI * ((tileSize - 1 - y) / edge))
              : 1;
          for (let x = 0; x < tileSize; x++) {
            const wx = x < edge
              ? 0.5 - 0.5 * Math.cos(Math.PI * (x / edge))
              : x >= tileSize - edge
                ? 0.5 - 0.5 * Math.cos(Math.PI * ((tileSize - 1 - x) / edge))
                : 1;
            const w = Math.min(wx, wy);
            if (w >= 0.999) continue;
            const sx = (x + half) % tileSize;
            const sy = (y + half) % tileSize;
            const dIdx = (y * tileSize + x) * 4;
            const sIdx = (sy * tileSize + sx) * 4;
            wrapped[dIdx] = clampByte(px[dIdx] * w + px[sIdx] * (1 - w));
            wrapped[dIdx + 1] = clampByte(px[dIdx + 1] * w + px[sIdx + 1] * (1 - w));
            wrapped[dIdx + 2] = clampByte(px[dIdx + 2] * w + px[sIdx + 2] * (1 - w));
            wrapped[dIdx + 3] = 255;
          }
        }
        img.data.set(wrapped);
        rg.putImageData(img, 0, 0);
        usedSourceTexture = true;
      }
    } catch {
      // Fallback ke palet default jika canvas gagal dibaca
    }
  }

  // 5) Buat 4 varian tile dirt polos seamless (pakai core RTTEX asli + bintik tanah halus gaya Growtopia)
  const dirtVariants = [];
  for (let v = 0; v < 4; v++) {
    const c = makeCanvas(tileSize, tileSize);
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    if (rawCoreCanvas) {
      g.drawImage(rawCoreCanvas, 0, 0, tileSize, tileSize);
    } else {
      g.fillStyle = rgbStr(palette.base);
      g.fillRect(0, 0, tileSize, tileSize);
    }

    const speckCount = 12;
    for (let s = 0; s < speckCount; s++) {
      const px = Math.floor(hash2D(s, v, 11) * (tileSize - 6)) + 3;
      const py = Math.floor(hash2D(s, v, 29) * (tileSize - 6)) + 3;
      const kind = hash2D(s, v, 47);
      const pw = kind > 0.72 ? 4 : 2;
      const ph = kind > 0.85 ? 4 : 2;
      g.fillStyle = kind < 0.36
        ? rgbStr(palette.dark, 0.45)
        : kind < 0.72
          ? rgbStr(palette.light, 0.36)
          : rgbStr(palette.mid, 0.42);
      g.fillRect(px, py, pw, ph);
    }

    for (let p = 0; p < 5; p++) {
      const px = 4 + Math.floor(hash2D(p, v, 73) * (tileSize - 12));
      const py = 4 + Math.floor(hash2D(p, v, 97) * (tileSize - 10));
      g.fillStyle = rgbStr(p % 2 === 0 ? palette.dark : palette.light, 0.20);
      g.fillRect(px, py, 6, 2);
    }

    dirtVariants.push(c);
  }

  // 6) Buat 4 varian overlay rumput atas seamless (lebar penuh 0..tileSize, kiri-kanan tersambung)
  const grassVariants = [];
  for (let v = 0; v < 4; v++) {
    const c = makeCanvas(tileSize, tileSize);
    const g = c.getContext('2d');
    const step = 2;
    const cols = Math.floor(tileSize / step);

    const heights = [];
    for (let i = 0; i < cols; i++) {
      const t = (i / cols) * Math.PI * 2;
      const wave = Math.sin(t * 2 + v * 1.4) * 1.5 + Math.cos(t * 3 - v * 0.9) * 1.0;
      const tuft = (i === 0 || i === cols - 1) ? 0 : (hash2D(i, v, 211) - 0.5) * 3.0;
      const h = Math.round(7 + wave + tuft);
      heights.push(Math.max(5, Math.min(11, h)));
    }
    heights[0] = 7;
    heights[cols - 1] = 7;

    // Bayangan tanah tipis tepat di bawah rumput
    for (let i = 0; i < cols; i++) {
      g.fillStyle = rgbStr(palette.border, 0.45);
      g.fillRect(i * step, heights[i], step, 2);
    }

    // Lapisan rumput 3 tone (bawah gelap, tengah hijau, atas cerah)
    for (let i = 0; i < cols; i++) {
      const x = i * step;
      const h = heights[i];
      g.fillStyle = rgbStr(palette.grassDark);
      g.fillRect(x, 0, step, h);

      g.fillStyle = rgbStr(palette.grassMid);
      g.fillRect(x, 0, step, Math.max(2, h - 2));

      const topH = (i % 3 === v % 3) ? 3 : 2;
      g.fillStyle = rgbStr(palette.grassTop);
      g.fillRect(x, 0, step, topH);
    }

    g.fillStyle = rgbStr(shade(palette.grassTop, 1.08), 0.72);
    g.fillRect(0, 0, tileSize, 1);

    grassVariants.push(c);
  }

  // 7) Buat sprite gabungan dirt + rumput untuk preview diagnostik
  const dirtGrass = makeCanvas(tileSize, tileSize);
  const dg = dirtGrass.getContext('2d');
  dg.imageSmoothingEnabled = false;
  dg.drawImage(dirtVariants[0], 0, 0, tileSize, tileSize);
  dg.drawImage(grassVariants[0], 0, 0, tileSize, tileSize);

  return {
    palette,
    dirtVariants,
    grassVariants,
    dirt: dirtVariants[0],
    dirtGrass,
    usedSourceTexture
  };
}

/**
 * Gambar 1 blok dirt dengan sistem sambung otomatis (auto-tiling 4 arah) gaya Growtopia:
 *  - Bagian tengah & dalam menyambung polos tanpa garis pisah dan tanpa rumput
 *  - Rumput hijau otomatis hanya muncul bila tile tepat di atasnya kosong/udara/pintu
 *  - Saat dirt atas di-break, tile dirt di bawahnya langsung memunculkan rumput
 *  - Garis tepi gelap hanya digambar di sisi yang berhadapan dengan udara terbuka
 */
export function drawAutoDirt(ctx, tiles, x, y, T, dirtPack, worldW, worldH) {
  const px = x * T;
  const py = y * T;
  const v = Math.abs(Math.floor(hash2D(x, y, 5) * dirtPack.dirtVariants.length)) % dirtPack.dirtVariants.length;

  const solidUp = !isExposedTop(tiles, x, y, worldW, worldH);
  const solidDown = isTerrainSolid(tiles, x, y + 1, worldW, worldH);
  const solidLeft = isTerrainSolid(tiles, x - 1, y, worldW, worldH);
  const solidRight = isTerrainSolid(tiles, x + 1, y, worldW, worldH);

  // Tanah polos full 0..T tanpa celah
  ctx.drawImage(dirtPack.dirtVariants[v], px, py, T, T);

  const borderCol = rgbStr(dirtPack.palette.border, 0.85);
  const innerShadow = rgbStr(dirtPack.palette.dark, 0.45);
  const innerHi = rgbStr(dirtPack.palette.light, 0.28);

  if (!solidDown) {
    ctx.fillStyle = innerShadow;
    ctx.fillRect(px, py + T - 4, T, 2);
    ctx.fillStyle = borderCol;
    ctx.fillRect(px, py + T - 2, T, 2);
  }

  if (!solidLeft) {
    ctx.fillStyle = innerHi;
    ctx.fillRect(px + 2, py, 2, T);
    ctx.fillStyle = borderCol;
    ctx.fillRect(px, py, 2, T);
  }

  if (!solidRight) {
    ctx.fillStyle = innerShadow;
    ctx.fillRect(px + T - 4, py, 2, T);
    ctx.fillStyle = borderCol;
    ctx.fillRect(px + T - 2, py, 2, T);
  }

  // Rumput atas otomatis HANYA bila tile di atasnya kosong / non-solid
  if (!solidUp) {
    const gv = Math.abs(Math.floor(hash2D(x, y, 17) * dirtPack.grassVariants.length)) % dirtPack.grassVariants.length;
    ctx.drawImage(dirtPack.grassVariants[gv], px, py, T, T);

    const grassEdge = rgbStr(dirtPack.palette.grassLip, 0.85);
    if (!solidLeft) {
      ctx.fillStyle = grassEdge;
      ctx.fillRect(px, py, 2, 7);
    }
    if (!solidRight) {
      ctx.fillStyle = grassEdge;
      ctx.fillRect(px + T - 2, py, 2, 7);
    }

    ctx.fillStyle = rgbStr(dirtPack.palette.grassLip, 0.55);
    ctx.fillRect(px, py, T, 1);

    // Sedikit helai rumput halus 1px menyembul di permukaan atas
    ctx.fillStyle = rgbStr(dirtPack.palette.grassTop);
    const tuftX = 4 + Math.floor(hash2D(x, y, 61) * (T - 10));
    ctx.fillRect(px + tuftX, py - 1, 2, 1);
    if (hash2D(x, y, 83) > 0.45) {
      const tuftX2 = 6 + Math.floor(hash2D(x, y, 89) * (T - 12));
      ctx.fillRect(px + tuftX2, py - 1, 2, 1);
    }
  }
}

/**
 * Buat 4 varian tile Cave Background (32x32) bernuansa cokelat tua khas Growtopia asli.
 * Seamless kiri-kanan & atas-bawah sehingga dinding gua menyatu rapi tanpa garis kotak.
 */
export function buildCaveBackgroundSprites(tileSize = 32) {
  const base = [74, 52, 37];
  const layerDark = [58, 40, 28];
  const layerMid = [66, 46, 32];
  const highlight = [92, 66, 47];
  const crevice = [42, 28, 19];

  const variants = [];
  for (let v = 0; v < 4; v++) {
    const c = makeCanvas(tileSize, tileSize);
    const g = c.getContext('2d');

    g.fillStyle = rgbStr(base);
    g.fillRect(0, 0, tileSize, tileSize);

    // Pita strata horizontal bergelombang khas cave background Growtopia
    const bands = [
      { y: 2, h: 6, col: layerMid },
      { y: 11, h: 5, col: layerDark },
      { y: 18, h: 7, col: layerMid },
      { y: 27, h: 4, col: layerDark }
    ];
    for (const b of bands) {
      g.fillStyle = rgbStr(b.col, 0.72);
      for (let x = 0; x < tileSize; x += 4) {
        const dy = Math.round(Math.sin((x / tileSize) * Math.PI * 2 + v * 1.1) * 1.0);
        g.fillRect(x, b.y + dy, 4, b.h);
      }
    }

    // Batuan tumpul membulat (rounded pixel rock clusters)
    for (let p = 0; p < 6; p++) {
      const rx = 2 + Math.floor(hash2D(p, v, 307) * (tileSize - 10));
      const ry = 2 + Math.floor(hash2D(p, v, 331) * (tileSize - 8));
      const rw = 4 + (hash2D(p, v, 353) > 0.5 ? 2 : 0);
      const rh = 4;

      g.fillStyle = rgbStr(crevice, 0.35);
      g.fillRect(rx, ry + 1, rw, rh);
      g.fillStyle = rgbStr(p % 2 === 0 ? layerDark : highlight, 0.42);
      g.fillRect(rx, ry, rw, rh - 1);
      g.fillStyle = rgbStr(highlight, 0.25);
      g.fillRect(rx + 1, ry, Math.max(2, rw - 2), 1);
    }

    for (let s = 0; s < 10; s++) {
      const sx = Math.floor(hash2D(s, v, 401) * tileSize);
      const sy = Math.floor(hash2D(s, v, 419) * tileSize);
      g.fillStyle = rgbStr(s % 3 === 0 ? crevice : highlight, 0.30);
      g.fillRect(sx, sy, 2, 2);
    }

    variants.push(c);
  }

  return variants;
}

/**
 * Gambar 1 tile Cave Background lengkap dengan bayangan ambient di bawah / samping blok padat
 * agar terasa berdimensi seperti Growtopia asli.
 */
export function drawCaveBackground(ctx, bgTiles, tiles, x, y, T, caveVariants, worldW, worldH) {
  const px = x * T;
  const py = y * T;
  const v = Math.abs(Math.floor(hash2D(x, y, 23) * caveVariants.length)) % caveVariants.length;

  ctx.drawImage(caveVariants[v], px, py, T, T);

  const hasBgUp = y > 0 && Boolean(bgTiles[y - 1]?.[x]);
  if (!hasBgUp) {
    ctx.fillStyle = 'rgba(28, 18, 12, 0.52)';
    ctx.fillRect(px, py, T, 2);
  }

  if (y > 0 && tiles[y - 1]?.[x] && SOLID_TERRAIN.has(tiles[y - 1][x])) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.fillRect(px, py, T, 5);
  }
  if (x > 0 && tiles[y]?.[x - 1] && SOLID_TERRAIN.has(tiles[y][x - 1])) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(px, py, 3, T);
  }
  if (x < worldW - 1 && tiles[y]?.[x + 1] && SOLID_TERRAIN.has(tiles[y][x + 1])) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(px + T - 3, py, 3, T);
  }
}

export default {
  SOLID_TERRAIN,
  isTerrainSolid,
  isExposedTop,
  extractDirtSprites,
  drawAutoDirt,
  buildCaveBackgroundSprites,
  drawCaveBackground
};
