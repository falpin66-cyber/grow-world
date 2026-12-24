const TEXT_FIELDS = ["buttonAction", "buttonTemplate", "name", "rcssClass", "text"];
const NUMBER_FIELDS = ["buttonState", "counter", "counterMax", "itemIdIcon", "notification", "order", "visibilityFlag"];

function safeText(value, key, max = 120) {
  if (typeof value !== "string" || value.length > max) throw new TypeError("Field event " + key + " tidak valid.");
  return value;
}

/**
 * Parses the three values sent by Gurotopia's EventButtonDataSet:
 * [variant name, active flag, JSON event-button metadata].
 * Actions are retained as identifiers only; never evaluated as code.
 */
export function parseNativeEventButtonPacket(packet) {
  if (!Array.isArray(packet) || packet.length < 3) throw new TypeError("Packet event native harus berisi 3 field.");
  const [variant, activeFlag, raw] = packet;
  if (typeof variant !== "string" || !/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(variant)) {
    throw new TypeError("Nama variant event tidak valid.");
  }
  if (activeFlag !== 0 && activeFlag !== 1) throw new RangeError("Flag aktif event harus 0 atau 1.");
  let data;
  try { data = typeof raw === "string" ? JSON.parse(raw) : raw; }
  catch { throw new SyntaxError("JSON event native tidak valid."); }
  if (!data || typeof data !== "object" || Array.isArray(data)) throw new TypeError("Metadata event harus object.");

  const result = { variant, activeFlag: Boolean(activeFlag) };
  for (const key of TEXT_FIELDS) result[key] = safeText(data[key] ?? "", key, key === "text" ? 500 : 120);
  for (const key of NUMBER_FIELDS) {
    const n = Number(data[key] ?? 0);
    if (!Number.isSafeInteger(n) || n < 0 || n > 0x7fffffff) throw new RangeError("Field event " + key + " di luar batas.");
    result[key] = n;
  }
  if (typeof data.active !== "boolean") throw new TypeError("Field event active harus boolean.");
  result.active = data.active && Boolean(activeFlag);
  return Object.freeze(result);
}

export function updateNativeEventRegistry(registry, packet) {
  if (!(registry instanceof Map)) throw new TypeError("Registry event harus Map.");
  const event = parseNativeEventButtonPacket(packet);
  registry.set(event.name || event.variant, event);
  return event;
}

export function getVisibleNativeEventButtons(registry) {
  if (!(registry instanceof Map)) throw new TypeError("Registry event harus Map.");
  return [...registry.values()]
    .filter(event => event.active && event.visibilityFlag > 0)
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}
