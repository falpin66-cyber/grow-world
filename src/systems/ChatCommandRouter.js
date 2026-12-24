export function parseChatCommand(input) {
  const raw = String(input ?? "").trim();
  if (!raw.startsWith("/")) return null;

  const parts = raw.slice(1).trim().split(/\s+/).filter(Boolean);
  const name = String(parts.shift() ?? "").toLowerCase();
  const args = Object.freeze(parts);

  return Object.freeze({ name, args, raw });
}

export function dispatchChatCommand(input, handlers = {}) {
  const command = parseChatCommand(input);
  if (!command) return { handled: false, command: null };

  const handler = handlers[command.name];
  if (typeof handler !== "function") {
    return { handled: true, known: false, command };
  }

  return {
    handled: true,
    known: true,
    command,
    result: handler(command.args, command)
  };
}
