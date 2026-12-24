import test from "node:test";
import assert from "node:assert/strict";
import { buildNativeLoginFields, encodeNativeLoginFields, buildGurotopiaProtocolHeader } from "../src/systems/NativeLoginProtocol.js";

const valid = {
  requestedName: "PlayerOne",
  country: "ID",
  rid: "device-rid-123",
  gameVersion: "5.0",
  platformId: 4,
  tankIDName: "Alpin",
  tankIDPass: "example-pass"
};

test("builds the fields consumed by the C++ TankInfo login parser", () => {
  const fields = buildNativeLoginFields(valid);
  assert.deepEqual(fields, {
    requestedName: "PlayerOne",
    country: "ID",
    rid: "device-rid-123",
    game_version: "5",
    platformID: "4",
    tankIDName: "Alpin",
    tankIDPass: "example-pass"
  });
});

test("encodes login fields without changing their names", () => {
  const encoded = encodeNativeLoginFields(buildNativeLoginFields(valid));
  const params = new URLSearchParams(encoded);
  assert.equal(params.get("requestedName"), "PlayerOne");
  assert.equal(params.get("platformID"), "4");
  assert.equal(params.get("tankIDName"), "Alpin");
});

test("rejects names and credentials outside C++ field limits", () => {
  assert.throws(() => buildNativeLoginFields({...valid, requestedName: "x".repeat(17)}), /requestedName/);
  assert.throws(() => buildNativeLoginFields({...valid, tankIDPass: "x".repeat(25)}), /tankIDPass/);
  assert.throws(() => buildNativeLoginFields({...valid, rid: ""}), /rid/);
});

test("rejects invalid game version and platform ID", () => {
  assert.throws(() => buildNativeLoginFields({...valid, gameVersion: "NaN"}), /gameVersion/);
  assert.throws(() => buildNativeLoginFields({...valid, platformId: 99}), /platformId/);
});

test("builds the Gurotopia ltoken header expected by action::protocol", () => {
  const header = buildGurotopiaProtocolHeader({growId:"PlayerOne",password:"secret123",register:false});
  const parts = header.split("|");
  assert.deepEqual(parts.slice(0,3), ["action","protocol","ltoken"]);
  const decoded = new TextDecoder().decode(Uint8Array.from(atob(parts[3]), c => c.charCodeAt(0)));
  const params = new URLSearchParams(decoded);
  assert.equal(params.get("growId"), "PlayerOne");
  assert.equal(params.get("password"), "secret123");
  assert.equal(params.get("reg"), "0");
});

test("rejects malformed Gurotopia protocol credentials", () => {
  assert.throws(() => buildGurotopiaProtocolHeader({growId:"",password:"secret"}), /growId/);
  assert.throws(() => buildGurotopiaProtocolHeader({growId:"PlayerOne",password:"secret",register:1}), /register/);
});
