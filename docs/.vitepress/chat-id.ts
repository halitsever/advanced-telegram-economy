/**
 * Reads a chat ID out of whatever people have at hand: a getUpdates answer, a message link or a bare number.
 * Ranges follow https://core.telegram.org/api/bots/ids, read 2 January 2027.
 */
export interface Found {
  id: string;
  kind: string;
  name?: string;
  topic?: string;
  note?: string;
}

export interface Reading {
  found: Found[];
  message?: string;
}

const CHANNEL_BASE = 1000000000000;
const MAX_CHANNEL = 997852516352;
const MAX_GROUP = 999999999999;
const MAX_USER = 1099511627775;

const KINDS: Record<string, string> = { private: "private chat", group: "basic group", supergroup: "supergroup", channel: "channel" };

export function fromChannelNumber(n: number): string {
  return String(-(CHANNEL_BASE + n));
}

function fromNumber(text: string): Reading {
  const n = Number(text);
  if (n > 0 && n <= MAX_USER) {
    const found: Found[] = [{ id: text, kind: "person or bot", note: "A positive number is a private chat. The bot can only write there after that person has started it." }];
    if (n <= MAX_CHANNEL) found.push({ id: fromChannelNumber(n), kind: "the same number as a channel or supergroup", note: "Use this one if the number came from a t.me/c/ link." });
    return { found };
  }
  if (n < -CHANNEL_BASE && n >= -(CHANNEL_BASE + MAX_CHANNEL)) {
    return { found: [{ id: text, kind: "supergroup or channel", note: "This is the full form. Use it as it is, with the minus sign." }] };
  }
  if (n < 0 && n >= -MAX_GROUP) {
    return {
      found: [
        { id: text, kind: "basic group", note: "Correct for a small group that was never upgraded." },
        { id: fromChannelNumber(-n), kind: "supergroup or channel", note: 'Try this one if Telegram answers "chat not found".' },
      ],
    };
  }
  return { found: [], message: "This number is outside the ranges Telegram uses for people, groups and channels." };
}

function fromJson(data: unknown): Reading {
  const root = data as { ok?: boolean; description?: string; result?: unknown };
  if (root && root.ok === false) return { found: [], message: `Telegram answered with an error: ${root.description ?? "no description"}` };
  if (root && Array.isArray(root.result) && root.result.length === 0) {
    return { found: [], message: "The list is empty. Stop the bot if it is running, send a new message in the chat, then load getUpdates again." };
  }
  const found = new Map<string, Found>();
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== "object") return;
    const o = node as Record<string, unknown>;
    const chat = o.chat as Record<string, unknown> | undefined;
    if (chat && typeof chat === "object" && typeof chat.id === "number") {
      const name = (chat.title ?? [chat.first_name, chat.last_name].filter(Boolean).join(" ")) as string;
      const topic = o.is_topic_message && o.message_thread_id ? String(o.message_thread_id) : undefined;
      found.set(`${chat.id}/${topic ?? ""}`, { id: String(chat.id), kind: KINDS[String(chat.type)] ?? "chat", name: name || undefined, topic });
    }
    if (typeof o.migrate_to_chat_id === "number") {
      const id = String(o.migrate_to_chat_id);
      found.set(`${id}/`, { id, kind: "supergroup", note: "The group was upgraded. This is its new ID." });
    }
    Object.values(o).forEach(walk);
  };
  walk(data);
  return found.size ? { found: [...found.values()] } : { found: [], message: "There is no chat in this JSON." };
}

export function readChatId(input: string): Reading {
  const text = input.trim();
  if (!text) return { found: [] };
  if (/\d{6,}:[\w-]{30,}/.test(text)) {
    return { found: [], message: "This contains a bot token. It has not left your browser, but do not paste it into websites. Open the address yourself and paste only the answer." };
  }
  const link = text.match(/t\.me\/c\/(\d+)(?:\/(\d+))?(?:\/(\d+))?/);
  if (link) {
    const n = Number(link[1]);
    if (n < 1 || n > MAX_CHANNEL) return { found: [], message: "The number in this link is too large for a channel or supergroup." };
    const topic = link[3] ? link[2] : text.match(/[?&]thread=(\d+)/)?.[1];
    return { found: [{ id: fromChannelNumber(n), kind: "supergroup or channel", topic }] };
  }
  const name = text.match(/^(?:https?:\/\/)?t\.me\/([A-Za-z]\w{3,31})(?:[/?].*)?$/)?.[1] ?? text.match(/^@([A-Za-z]\w{3,31})$/)?.[1];
  if (name) {
    return { found: [{ id: `@${name}`, kind: "public username", note: "For a public channel or supergroup, chat_id accepts this name instead of a number. For a person it does not work: they have to start the bot first." }] };
  }
  if (/^-?\d+$/.test(text)) return fromNumber(text);
  if (/^[[{]/.test(text)) {
    try {
      return fromJson(JSON.parse(text));
    } catch {
      return { found: [], message: "This JSON is cut off or changed. Select the whole page and copy it again." };
    }
  }
  return { found: [], message: "Paste the getUpdates answer, a message link that contains t.me/c/, or a number." };
}
