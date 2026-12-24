const LIMITS = Object.freeze({ requestedName: 16, tankIDName: 24, tankIDPass: 24, rid: 32, country: 3 });

function boundedString(value, field, min, max) {
  const result = String(value ?? "");
  if (result.length < min || result.length > max) {
    throw new RangeError(field + " harus memiliki " + min + "–" + max + " karakter.");
  }
  return result;
}

/**
 * Builds the text fields consumed by the audited C++ TankInfo::Serialize
 * implementation. This is only a request adapter; a real ENet gateway and
 * server-side authentication are still required to establish an online session.
 */
export function buildNativeLoginFields(input = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new TypeError("Data login harus berupa object.");
  }
  const requestedName = boundedString(input.requestedName, "requestedName", 1, LIMITS.requestedName);
  const country = boundedString(input.country, "country", 1, LIMITS.country);
  const rid = boundedString(input.rid, "rid", 1, LIMITS.rid);
  const tankIDName = boundedString(input.tankIDName, "tankIDName", 1, LIMITS.tankIDName);
  const tankIDPass = boundedString(input.tankIDPass, "tankIDPass", 1, LIMITS.tankIDPass);
  const gameVersion = Number(input.gameVersion);
  if (!Number.isFinite(gameVersion) || gameVersion <= 0) {
    throw new RangeError("gameVersion harus angka positif.");
  }
  const platformId = Number(input.platformId);
  if (!Number.isInteger(platformId) || platformId < 0 || platformId > 9) {
    throw new RangeError("platformId tidak dikenal oleh enum platform C++.");
  }

  return Object.freeze({
    requestedName,
    country,
    rid,
    game_version: String(gameVersion),
    platformID: String(platformId),
    tankIDName,
    tankIDPass
  });
}

/**
 * Builds the Gurotopia protocol header consumed by action::protocol:
 * action|protocol|ltoken|BASE64(growId=...&password=...&reg=0|1).
 * This is a client-side encoder only; credentials must be sent to a trusted
 * ENet server gateway over a protected connection, never stored in localStorage.
 */
export function buildGurotopiaProtocolHeader({ growId, password, register = false } = {}) {
  const name = boundedString(growId, "growId", 1, 24);
  const pass = boundedString(password, "password", 1, 128);
  if (typeof register !== "boolean") throw new TypeError("register harus boolean.");
  const query = new URLSearchParams({
    growId: name,
    password: pass,
    reg: register ? "1" : "0"
  }).toString();
  const bytes = new TextEncoder().encode(query);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  const encoded = btoa(binary);
  return "action|protocol|ltoken|" + encoded;
}

export function encodeNativeLoginFields(fields) {
  if (!fields || typeof fields !== "object" || Array.isArray(fields)) {
    throw new TypeError("Field login native tidak valid.");
  }
  return new URLSearchParams(fields).toString();
}

export const NATIVE_LOGIN_FIELD_LIMITS = LIMITS;
