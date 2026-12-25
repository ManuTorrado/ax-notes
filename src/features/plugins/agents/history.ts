export type Agent = "codex" | "claude";
export type Turn = { prompt: string; answer: string };
export type Chat = { agent: Agent; turns: Turn[] };
const key = "ax-agents-chats-v1";

export function loadChats(): Chat[] {
  const chats: Chat[] = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (
    !Array.isArray(chats) ||
    !chats.every(
      (chat) =>
        (chat.agent === "codex" || chat.agent === "claude") &&
        Array.isArray(chat.turns) &&
        chat.turns.length &&
        chat.turns.every(
          (t) => typeof t.prompt === "string" && typeof t.answer === "string",
        ),
    )
  )
    throw Error("Invalid history");
  return chats;
}

export function saveChats(chats: Chat[]) {
  localStorage.setItem(key, JSON.stringify(chats));
}

// Each CLI invocation is ephemeral. Only include complete recent exchanges.
export function context(chat: Chat, prompt: string) {
  const encoder = new TextEncoder();
  let remaining = 128 * 1024 - encoder.encode(prompt).length;
  let result = prompt;
  for (const turn of chat.turns.toReversed()) {
    const prefix = `User: ${turn.prompt}\nAssistant: ${turn.answer}\n`;
    const suffix = result === prompt ? "User: " : "";
    remaining -= encoder.encode(prefix + suffix).length;
    if (remaining < 0) break;
    result = prefix + suffix + result;
  }
  return result;
}
