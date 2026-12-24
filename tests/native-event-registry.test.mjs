import test from "node:test";
import assert from "node:assert/strict";
import { parseNativeEventButtonPacket, updateNativeEventRegistry, getVisibleNativeEventButtons } from "../src/systems/NativeEventRegistry.js";

const activePacket = [
  "AuctionButton",
  1,
  JSON.stringify({
    active:true, buttonAction:"show_auction_ui", buttonState:0,
    buttonTemplate:"BaseEventButton", counter:0, counterMax:0,
    itemIdIcon:0, name:"AuctionButton", notification:0, order:30,
    rcssClass:"AuctionButton", text:"Find Auction", visibilityFlag:10
  })
];

test("parses the exact EventButtonDataSet packet shape", () => {
  const event = parseNativeEventButtonPacket(activePacket);
  assert.equal(event.variant, "AuctionButton");
  assert.equal(event.buttonAction, "show_auction_ui");
  assert.equal(event.text, "Find Auction");
  assert.equal(event.active, true);
});

test("supports multiple event buttons and orders them by native order", () => {
  const registry = new Map();
  updateNativeEventRegistry(registry, activePacket);
  updateNativeEventRegistry(registry, [
    "WinterButton", 1, JSON.stringify({
      active:true, buttonAction:"open_winter_event", buttonState:0,
      buttonTemplate:"BaseEventButton", counter:0, counterMax:0,
      itemIdIcon:0, name:"WinterButton", notification:0, order:10,
      rcssClass:"WinterButton", text:"Winter", visibilityFlag:10
    })
  ]);
  assert.deepEqual(getVisibleNativeEventButtons(registry).map(x => x.name), ["WinterButton", "AuctionButton"]);
});

test("keeps an inactive native button out of the visible list", () => {
  const registry = new Map();
  updateNativeEventRegistry(registry, [
    "ActiveAuctionButton", 0, JSON.stringify({
      active:false, buttonAction:"", buttonState:0,
      buttonTemplate:"ActiveAuctionEventButton", counter:0, counterMax:20,
      itemIdIcon:0, name:"ActiveAuctionButton", notification:0, order:30,
      rcssClass:"ActiveAuctionButton", text:"", visibilityFlag:0
    })
  ]);
  assert.equal(getVisibleNativeEventButtons(registry).length, 0);
});

test("rejects malformed packets, JSON, and invalid numeric fields", () => {
  assert.throws(() => parseNativeEventButtonPacket([]), /3 field/);
  assert.throws(() => parseNativeEventButtonPacket(["x", 1, "{bad"]), /JSON/);
  assert.throws(() => parseNativeEventButtonPacket(["x", 2, "{}"]), /Flag/);
  assert.throws(() => parseNativeEventButtonPacket([
    "x", 1, JSON.stringify({active:true, counter:-1})
  ]), /counter/);
});

test("empty registry yields no active events", () => {
  assert.deepEqual(getVisibleNativeEventButtons(new Map()), []);
});
