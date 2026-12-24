import test from "node:test";
import assert from "node:assert/strict";
import { parseChatCommand, dispatchChatCommand } from "../src/systems/ChatCommandRouter.js";

test("parses command names and arguments with normalized whitespace", () => {
  assert.deepEqual(parseChatCommand("  /FIND   dirt   2  "), {
    name: "find",
    args: ["dirt", "2"],
    raw: "/FIND   dirt   2"
  });
});

test("ordinary chat is untouched", () => {
  assert.equal(parseChatCommand("hello world"), null);
  assert.equal(dispatchChatCommand("hello", {}).handled, false);
});

test("empty slash command remains an unknown command", () => {
  const result = dispatchChatCommand("/", {});
  assert.equal(result.handled, true);
  assert.equal(result.known, false);
  assert.equal(result.command.name, "");
});

test("known commands receive immutable argument arrays and command metadata", () => {
  let received;
  const result = dispatchChatCommand("/help extra", {
    help: (args, command) => {
      received = { args, command };
      return 42;
    }
  });

  assert.equal(result.known, true);
  assert.equal(result.result, 42);
  assert.deepEqual(received.args, ["extra"]);
  assert.equal(received.command.name, "help");
  assert.equal(Object.isFrozen(received.args), true);
});

test("unknown commands are reported without invoking a handler", () => {
  let called = false;
  const result = dispatchChatCommand("/not-a-command", {
    help: () => { called = true; }
  });
  assert.equal(result.handled, true);
  assert.equal(result.known, false);
  assert.equal(called, false);
});
