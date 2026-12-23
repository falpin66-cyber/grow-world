/**
 * RTTEXLoader.js — Growtopia Proton SDK RTTEX / RTPACK Decoder & Loader
 * Kompatibel dengan index.html modular GROW WORLD (falpin66-cyber/grow-world).
 *
 * Exports:
 *  - loadRTTEX(urlOrBuffer, options)       [named + default export]
 *  - decodeRTTEX(buffer, options)          [named export]
 *  - decodeRTTEXToCanvas(buffer, options)  [named export]
 *  - RTTEXLoader                           [class wrapper untuk kompatibilitas modul lain]
 */

const ASCII_DEC = new TextDecoder('ascii');

const GL_UNSIGNED_BYTE = 0x1401;          // 5121
const GL_UNSIGNED_SHORT_4_4_4_4 = 0x8033; // 32819
const GL_UNSIGNED_SHORT_5_5_5_1 = 0x8034; // 32820
const GL_UNSIGNED_SHORT_5_6_5 = 0x8363;   // 33635

function toUint8Array(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (ArrayBuffer.isView(input)) {
    return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
  }
  throw new TypeError('Input harus berupa ArrayBuffer, TypedArray, atau URL string.');
}

function readMagic(bytes, offset = 0, len = 6) {
  if (bytes.byteLength < offset + len) return '';
  return ASCII_DEC.decode(bytes.subarray(offset, offset + len));
}

function isStandardImage(bytes) {
  if (bytes.byteLength < 12) return null;
  // PNG: 89 50 4E 47
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) {
    return 'image/png';
  }
  // JPEG: FF D8 FF
  if (bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) {
    return 'image/jpeg';
  }
  // GIF: GIF8
  if (bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return 'image/gif';
  }
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

async function inflateStream(compressed, format) {
  const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream(format));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

async function decompressRTPack(bytes) {
  if (bytes.byteLength < 32) {
    throw new Error(`Header RTPACK terlalu pendek (${bytes.byteLength} byte).`);
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const compressedSize = view.getUint32(8, true);
  const decompressedSize = view.getUint32(12, true);
  const compressionType = bytes[16]; // 0 = none, 1 = zlib

  const payloadEnd =
    compressedSize > 0 && 32 + compressedSize <= bytes.byteLength
      ? 32 + compressedSize
      : bytes.byteLength;
  const payload = bytes.subarray(32, payloadEnd);

  if (compressionType === 0) {
    return { data: payload, compressed: false, decompressedSize };
  }

  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser tidak mendukung DecompressionStream untuk dekompresi RTPACK (zlib).');
  }

  let out;
  try {
    out = await inflateStream(payload, 'deflate');
  } catch (errDeflate) {
    try {
      out = await inflateStream(payload, 'deflate-raw');
    } catch {
      throw new Error(`Gagal dekompresi payload RTPACK/zlib: ${errDeflate.message}`);
    }
  }

  return { data: out, compressed: true, decompressedSize };
}

async function decodeStandardImage(bytes, mime) {
  const blob = new Blob([bytes], { type: mime });
  const objectUrl = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.decoding = 'sync';
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error(`Gagal memuat gambar fallback (${mime}).`));
      img.src = objectUrl;
    });
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return {
      canvas,
      width: canvas.width,
      height: canvas.height,
      originalWidth: canvas.width,
      originalHeight: canvas.height,
      mipWidth: canvas.width,
      mipHeight: canvas.height,
      format: mime,
      usesAlpha: mime !== 'image/jpeg',
      compressed: false,
      bytesPerPixel: 4
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

function decodePixelsToRGBA(pixelBytes, mipWidth, mipHeight, format, usesAlpha, dataSize, flipY) {
  const pixelCount = mipWidth * mipHeight;
  const rgba = new Uint8ClampedArray(pixelCount * 4);
  const effectiveSize = Math.min(dataSize || pixelBytes.byteLength, pixelBytes.byteLength);
  const inferredBpp = Math.floor(effectiveSize / pixelCount);

  let bpp = inferredBpp;
  if (bpp !== 2 && bpp !== 3 && bpp !== 4) {
    if (
      format === GL_UNSIGNED_SHORT_4_4_4_4 ||
      format === GL_UNSIGNED_SHORT_5_5_5_1 ||
      format === GL_UNSIGNED_SHORT_5_6_5
    ) {
      bpp = 2;
    } else {
      bpp = usesAlpha ? 4 : 3;
    }
  }

  const minRequired = pixelCount * bpp;
  if (pixelBytes.byteLength < minRequired) {
    throw new Error(
      `Data pixel RTTEX kurang: butuh ${minRequired} byte (${mipWidth}x${mipHeight}x${bpp}), tersedia ${pixelBytes.byteLength} byte.`
    );
  }

  const view = bpp === 2
    ? new DataView(pixelBytes.buffer, pixelBytes.byteOffset, pixelBytes.byteLength)
    : null;

  for (let y = 0; y < mipHeight; y++) {
    const srcY = flipY ? mipHeight - 1 - y : y;
    const srcRowOffset = srcY * mipWidth * bpp;
    const dstRowOffset = y * mipWidth * 4;

    if (bpp === 4) {
      const rowSlice = pixelBytes.subarray(srcRowOffset, srcRowOffset + mipWidth * 4);
      rgba.set(rowSlice, dstRowOffset);
      if (!usesAlpha) {
        for (let x = 0; x < mipWidth; x++) {
          rgba[dstRowOffset + x * 4 + 3] = 255;
        }
      }
    } else if (bpp === 3) {
      for (let x = 0; x < mipWidth; x++) {
        const s = srcRowOffset + x * 3;
        const d = dstRowOffset + x * 4;
        rgba[d] = pixelBytes[s];
        rgba[d + 1] = pixelBytes[s + 1];
        rgba[d + 2] = pixelBytes[s + 2];
        rgba[d + 3] = 255;
      }
    } else if (bpp === 2) {
      for (let x = 0; x < mipWidth; x++) {
        const v = view.getUint16(srcRowOffset + x * 2, true);
        const d = dstRowOffset + x * 4;
        if (format === GL_UNSIGNED_SHORT_5_6_5) {
          rgba[d] = Math.round(((v >> 11) & 0x1F) * 255 / 31);
          rgba[d + 1] = Math.round(((v >> 5) & 0x3F) * 255 / 63);
          rgba[d + 2] = Math.round((v & 0x1F) * 255 / 31);
          rgba[d + 3] = 255;
        } else if (format === GL_UNSIGNED_SHORT_5_5_5_1) {
          rgba[d] = Math.round(((v >> 11) & 0x1F) * 255 / 31);
          rgba[d + 1] = Math.round(((v >> 6) & 0x1F) * 255 / 31);
          rgba[d + 2] = Math.round(((v >> 1) & 0x1F) * 255 / 31);
          rgba[d + 3] = (v & 1) ? 255 : 0;
        } else {
          // Default GL_UNSIGNED_SHORT_4_4_4_4
          rgba[d] = ((v >> 12) & 0xF) * 17;
          rgba[d + 1] = ((v >> 8) & 0xF) * 17;
          rgba[d + 2] = ((v >> 4) & 0xF) * 17;
          rgba[d + 3] = (v & 0xF) * 17;
        }
      }
    }
  }

  return { rgba, bytesPerPixel: bpp };
}

/**
 * Decode binary ArrayBuffer / Uint8Array (.rttex / RTPACK / fallback PNG/WebP/JPG)
 * menjadi objek berisi HTMLCanvasElement dan metadata header RTTEX.
 */
export async function decodeRTTEX(buffer, options = {}) {
  const { flipY = true, cropToOriginal = true } = options;
  let bytes = toUint8Array(buffer);

  // Fallback jika file ternyata gambar standar (PNG/JPEG/GIF/WebP)
  const stdMime = isStandardImage(bytes);
  if (stdMime) {
    return decodeStandardImage(bytes, stdMime);
  }

  let wasCompressed = false;
  let magic = readMagic(bytes, 0, 6);

  if (magic === 'RTPACK') {
    const unpacked = await decompressRTPack(bytes);
    bytes = unpacked.data;
    wasCompressed = unpacked.compressed;
    magic = readMagic(bytes, 0, 6);
  }

  if (magic !== 'RTTXTR') {
    throw new Error(`Format file bukan RTTXTR/RTPACK valid (magic: "${magic || 'unknown'}").`);
  }

  if (bytes.byteLength < 124) {
    throw new Error(`Header RTTXTR terlalu pendek (${bytes.byteLength} byte, minimal 124 byte).`);
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  // Proton SDK rttex_header (100 bytes)
  const texHeight = view.getInt32(8, true);
  const texWidth = view.getInt32(12, true);
  const format = view.getUint32(16, true);
  const originalHeight = view.getInt32(20, true);
  const originalWidth = view.getInt32(24, true);
  const usesAlpha = bytes[28] !== 0;
  const alreadyCompressed = bytes[29] !== 0;
  const mipmapCount = view.getInt32(32, true);

  if (alreadyCompressed) {
    throw new Error(
      `Texture RTTEX memakai format GPU terkompresi (alreadyCompressed=1, format=${format}) yang tidak bisa didekode langsung ke Canvas 2D.`
    );
  }

  // Proton SDK rttex_mip_header level 0 (24 bytes, offset 100..123)
  const mipHeight = view.getInt32(100, true) || texHeight;
  const mipWidth = view.getInt32(104, true) || texWidth;
  const dataSize = view.getUint32(108, true);
  const mipLevel = view.getInt32(112, true);

  if (mipWidth <= 0 || mipHeight <= 0 || mipWidth > 8192 || mipHeight > 8192) {
    throw new Error(`Dimensi RTTEX tidak valid: ${mipWidth} x ${mipHeight}`);
  }

  const pixelEnd =
    dataSize > 0 && 124 + dataSize <= bytes.byteLength
      ? 124 + dataSize
      : bytes.byteLength;
  const pixelBytes = bytes.subarray(124, pixelEnd);

  const { rgba, bytesPerPixel } = decodePixelsToRGBA(
    pixelBytes,
    mipWidth,
    mipHeight,
    format,
    usesAlpha,
    dataSize,
    flipY
  );

  // Buat canvas penuh (mipWidth x mipHeight)
  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = mipWidth;
  fullCanvas.height = mipHeight;
  const fctx = fullCanvas.getContext('2d');
  const imgData = new ImageData(rgba, mipWidth, mipHeight);
  fctx.putImageData(imgData, 0, 0);

  // Potong ke originalWidth x originalHeight bila valid (menghilangkan padding power-of-two)
  let outCanvas = fullCanvas;
  const validOrigW = originalWidth > 0 && originalWidth <= mipWidth;
  const validOrigH = originalHeight > 0 && originalHeight <= mipHeight;
  if (cropToOriginal && validOrigW && validOrigH && (originalWidth !== mipWidth || originalHeight !== mipHeight)) {
    const cropped = document.createElement('canvas');
    cropped.width = originalWidth;
    cropped.height = originalHeight;
    const cctx = cropped.getContext('2d');
    cctx.drawImage(fullCanvas, 0, 0, originalWidth, originalHeight, 0, 0, originalWidth, originalHeight);
    outCanvas = cropped;
  }

  return {
    canvas: outCanvas,
    width: outCanvas.width,
    height: outCanvas.height,
    originalWidth: validOrigW ? originalWidth : mipWidth,
    originalHeight: validOrigH ? originalHeight : mipHeight,
    mipWidth,
    mipHeight,
    texWidth,
    texHeight,
    mipmapCount,
    mipLevel,
    dataSize: dataSize || pixelBytes.byteLength,
    format,
    usesAlpha,
    compressed: wasCompressed,
    bytesPerPixel,
    data: rgba
  };
}

/**
 * Helper kompatibilitas: mengembalikan langsung HTMLCanvasElement.
 */
export async function decodeRTTEXToCanvas(buffer, options = {}) {
  const result = await decodeRTTEX(buffer, options);
  return result.canvas;
}

/**
 * Loader utama yang dipanggil oleh index.html modular:
 * Menerima URL string (akan di-fetch) atau ArrayBuffer/Uint8Array langsung.
 */
export async function loadRTTEX(source, options = {}) {
  if (typeof source === 'string') {
    const response = await fetch(source);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status} saat memuat ${source}`);
    }
    const buffer = await response.arrayBuffer();
    return decodeRTTEX(buffer, options);
  }
  return decodeRTTEX(source, options);
}

/**
 * Class wrapper untuk kompatibilitas jika modul lain (ItemRegistry / TextureAtlas)
 * mengimpor RTTEXLoader sebagai class.
 */
export class RTTEXLoader {
  static load(source, options = {}) {
    return loadRTTEX(source, options);
  }
  static decode(buffer, options = {}) {
    return decodeRTTEX(buffer, options);
  }
  load(source, options = {}) {
    return loadRTTEX(source, options);
  }
  decode(buffer, options = {}) {
    return decodeRTTEX(buffer, options);
  }
}

export default loadRTTEX;
