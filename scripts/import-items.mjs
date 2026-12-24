#!/usr/bin/env node
/**
 * GROW WORLD item database importer.
 *
 * Supports normalized JSON and CSV. Numeric IDs must come from a verified
 * source; this tool never guesses or derives them from item names.
 *
 * Usage:
 *   node scripts/import-items.mjs --input ./items-export.json
 *   node scripts/import-items.mjs --input ./items.csv --write
 *   node scripts/import-items.mjs --input ./items.json --write --allow-new
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ITEMS_PATH = path.join(ROOT, 'data/items.json');
const args = process.argv.slice(2);

function option(name) {
  const index = args.indexOf(name);
  return index < 0 ? null : (args[index + 1] ?? null);
}
const inputPath = option('--input');
const write = args.includes('--write');
const allowNew = args.includes('--allow-new');
const sourceLabel = option('--source') || 'external-import';

if (!inputPath || args.includes('--help') || args.length === 0) {
  console.log('Usage: node scripts/import-items.mjs --input <file.json|file.csv> [--write] [--allow-new] [--source <label>]');
  console.log('--write      Simpan hasil ke data/items.json (default hanya pratinjau).');
  console.log('--allow-new  Izinkan membuat local item ID baru.');
  process.exit(inputPath ? 0 : 1);
}

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (quoted) throw new Error('CSV memiliki tanda kutip yang tidak ditutup.');
  if (cell.length || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
  const headers = (rows.shift() || []).map(value => value.trim());
  if (!headers.length || headers.some(value => !value)) throw new Error('Header CSV kosong/tidak valid.');
  return rows.filter(values => values.some(value => value.trim() !== '')).map(values =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? '']))
  );
}

function readImport(file) {
  const raw = fs.readFileSync(file, 'utf8');
  if (path.extname(file).toLowerCase() === '.csv') return { meta: {}, items: parseCsv(raw) };
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) return { meta: {}, items: parsed };
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.items)) {
    throw new Error('Format JSON harus berupa array item atau object dengan properti items[].');
  }
  return parsed;
}

function cleanRecord(record, index) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    throw new Error('Baris item #' + (index + 1) + ' bukan object.');
  }
  const localId = String(record.localId ?? record.id ?? '').trim().toLowerCase().replace(/\s+/g, '_');
  if (!localId) throw new Error('Item #' + (index + 1) + ' wajib memiliki localId atau id.');
  if (!Object.hasOwn(record, 'numericId') || String(record.numericId).trim() === '') {
    throw new Error('Item ' + localId + ' tidak memiliki numericId terverifikasi.');
  }
  const numericId = Number(record.numericId);
  if (!Number.isSafeInteger(numericId) || numericId < 0 || numericId > 0xFFFFFFFF) {
    throw new Error('numericId item ' + localId + ' harus integer unsigned 32-bit.');
  }
  const output = { id: localId, numericId, source: String(record.source || sourceLabel) };
  const allowed = ['name', 'category', 'type', 'description', 'texture', 'textureKey',
    'icon', 'stackable', 'maxStack', 'breakable', 'placeable', 'rarity', 'price'];
  for (const key of allowed) {
    if (record[key] !== undefined && record[key] !== '') {
      let value = record[key];
      if (['stackable', 'breakable', 'placeable'].includes(key) && typeof value === 'string') {
        if (!['true', 'false', '1', '0'].includes(value.toLowerCase())) {
          throw new Error(key + ' item ' + localId + ' harus true/false.');
        }
        value = ['true', '1'].includes(value.toLowerCase());
      }
      if (['maxStack', 'rarity', 'price'].includes(key)) value = Number(value);
      output[key] = value;
    }
  }
  if (record.properties && typeof record.properties === 'object' && !Array.isArray(record.properties)) {
    output.properties = record.properties;
  }
  return output;
}

function main() {
  const resolvedInput = path.resolve(process.cwd(), inputPath);
  if (!fs.existsSync(resolvedInput)) throw new Error('File input tidak ditemukan: ' + resolvedInput);
  const database = JSON.parse(fs.readFileSync(ITEMS_PATH, 'utf8'));
  if (!Array.isArray(database.items)) throw new Error('data/items.json tidak memiliki items[].');

  const incoming = readImport(resolvedInput).items.map(cleanRecord);
  const seenLocal = new Set();
  const seenNumeric = new Map();
  for (const item of incoming) {
    if (seenLocal.has(item.id)) throw new Error('Local ID duplikat dalam file import: ' + item.id);
    seenLocal.add(item.id);
    if (seenNumeric.has(item.numericId)) {
      throw new Error('Numeric ID ' + item.numericId + ' dipakai oleh ' + seenNumeric.get(item.numericId) + ' dan ' + item.id + '.');
    }
    seenNumeric.set(item.numericId, item.id);
  }

  const existingById = new Map(database.items.map(item => [String(item.id).toLowerCase(), item]));
  const existingByNumeric = new Map();
  for (const item of database.items) {
    if (item.numericId !== null && item.numericId !== undefined) {
      const id = Number(item.numericId);
      if (existingByNumeric.has(id)) throw new Error('Database saat ini memiliki numeric ID duplikat: ' + id);
      existingByNumeric.set(id, item);
    }
  }

  const incomingIds = new Set(incoming.map(item => item.id));
  const merged = database.items.map(item => ({ ...item, properties: { ...(item.properties || {}) } }));
  const mergedIndex = new Map(merged.map((item, index) => [String(item.id).toLowerCase(), index]));
  const changes = [];
  for (const item of incoming) {
    const collision = existingByNumeric.get(item.numericId);
    if (collision && String(collision.id).toLowerCase() !== item.id && !incomingIds.has(String(collision.id).toLowerCase())) {
      throw new Error('Numeric ID ' + item.numericId + ' sudah dimiliki local ID ' + collision.id + ', bukan ' + item.id + '.');
    }
    const index = mergedIndex.get(item.id);
    if (index === undefined) {
      if (!allowNew) throw new Error('Local ID ' + item.id + ' belum ada. Gunakan --allow-new hanya jika memang ingin membuat item baru.');
      mergedIndex.set(item.id, merged.length);
      merged.push({ ...item, properties: item.properties || {} });
      changes.push({ id: item.id, action: 'new', numericId: item.numericId });
    } else {
      const previous = merged[index];
      const next = {
        ...previous,
        ...item,
        properties: { ...(previous.properties || {}), ...(item.properties || {}) }
      };
      merged[index] = next;
      changes.push({ id: item.id, action: previous.numericId == null ? 'assigned' : 'updated', numericId: item.numericId });
    }
  }

  const finalNumericIds = new Map();
  for (const item of merged) {
    if (item.numericId === null || item.numericId === undefined || item.numericId === '') continue;
    const id = Number(item.numericId);
    if (!Number.isSafeInteger(id) || id < 0 || id > 0xFFFFFFFF) throw new Error('numericId akhir tidak valid pada item ' + item.id + '.');
    if (finalNumericIds.has(id)) throw new Error('numericId akhir duplikat: ' + id + ' dipakai oleh ' + finalNumericIds.get(id) + ' dan ' + item.id + '.');
    finalNumericIds.set(id, item.id);
  }

  const result = {
    ...database,
    meta: {
      ...(database.meta || {}),
      lastImport: {
        source: sourceLabel,
        input: path.basename(resolvedInput),
        importedAt: new Date().toISOString(),
        records: incoming.length
      }
    },
    items: merged
  };
  console.log(JSON.stringify({
    mode: write ? 'WRITE' : 'DRY RUN',
    imported: incoming.length,
    totalItems: merged.length,
    changes,
    note: 'Texture paths are metadata references only; this importer does not copy or decode RTTEX files.'
  }, null, 2));

  if (write) {
    const tempPath = ITEMS_PATH + '.tmp';
    fs.writeFileSync(tempPath, JSON.stringify(result, null, 2) + '\n');
    fs.renameSync(tempPath, ITEMS_PATH);
    console.log('Database tersimpan: data/items.json');
  } else {
    console.log('Belum ada file yang diubah. Tambahkan --write untuk menyimpan.');
  }
}

try { main(); }
catch (error) {
  console.error('Import gagal:', error.message);
  process.exitCode = 1;
}
