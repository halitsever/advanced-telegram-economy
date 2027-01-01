/** Writes a small Telegram bot that runs as it is, in Node.js or Python. */
export type Lang = "node" | "python" | "telegraf";
export type Job = "commands" | "faq" | "notify" | "links";

export const LANGS: Record<Lang, { label: string; file: string; setup: string; run: string }> = {
  node: { label: "Node.js, no packages", file: "bot.mjs", setup: "", run: "node bot.mjs" },
  python: { label: "Python, no packages", file: "bot.py", setup: "", run: "python3 bot.py" },
  telegraf: { label: "Node.js with Telegraf", file: "bot.mjs", setup: "npm install telegraf", run: "node bot.mjs" },
};
export const JOBS: Record<Job, string> = {
  commands: "Answer commands",
  faq: "Answer questions",
  notify: "Send me notifications",
  links: "Delete links in a group",
};
export const SAMPLE: Partial<Record<Job, string>> = {
  commands: "/start = Hello! Send /hours to see when we are open.\n/hours = Monday to Friday, 9 to 18.",
  faq: "price, cost = A ticket costs 5 euros.\nopening hours, open = Monday to Friday, 9 to 18.",
};

/** "a, b = answer" lines; anything that cannot work comes back as a problem. */
export function readLines(text: string, job: Job) {
  const pairs: [string, string][] = [];
  const problems: string[] = [];
  const seen = new Set<string>();
  text.split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const at = line.indexOf("=");
    const answer = at < 0 ? "" : line.slice(at + 1).trim();
    const keys =
      at < 0
        ? []
        : line
            .slice(0, at)
            .split(",")
            .map((key) => key.trim())
            .filter(Boolean);
    if (!answer || !keys.length) return void problems.push(`Line ${i + 1}: write it as "${job === "faq" ? "word" : "/command"} = answer".`);
    if (answer.length > 4096) return void problems.push(`Line ${i + 1}: Telegram allows 4,096 characters in a message.`);
    for (const raw of keys) {
      const key =
        job === "commands"
          ? raw.replace(/^\//, "")
          : raw
              .toLowerCase()
              .replace(/[^\p{L}\p{N}]+/gu, " ")
              .trim();
      if (job === "commands" && !/^[a-z0-9_]{1,32}$/.test(key)) problems.push(`Line ${i + 1}: a command has 1 to 32 characters: a to z, 0 to 9 and _.`);
      else if (!key) problems.push(`Line ${i + 1}: use a word with letters or digits.`);
      else if (seen.has(key)) problems.push(`Line ${i + 1}: "${raw}" is already used above.`);
      else {
        seen.add(key);
        pairs.push([key, answer]);
      }
    }
  });
  if (!pairs.length && !problems.length) problems.push("Write at least one line.");
  return { pairs, problems };
}

const q = (text: string) => JSON.stringify(text);

const NODE_CALL = `const api = \`https://api.telegram.org/bot\${process.env.TELEGRAM_BOT_TOKEN}\`;

async function call(method, body = {}) {
  const response = await fetch(\`\${api}/\${method}\`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(70_000),
  });
  const reply = await response.json();
  if (reply.ok) return reply.result;
  const error = new Error(\`\${method}: \${reply.description}\`);
  error.code = reply.error_code;
  error.wait = reply.parameters?.retry_after;
  throw error;
}

const sleep = (seconds) => new Promise((done) => setTimeout(done, seconds * 1000));
`;

const PY_CALL = `import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

API = "https://api.telegram.org/bot" + os.environ["TELEGRAM_BOT_TOKEN"]


class ApiError(Exception):
    pass


def call(method, **body):
    request = urllib.request.Request(
        f"{API}/{method}",
        data=json.dumps(body).encode(),
        headers={"content-type": "application/json"},
    )
    try:
        with urllib.request.urlopen(request, timeout=70) as response:
            return json.load(response)["result"]
    except urllib.error.HTTPError as failed:
        reply = json.load(failed)
        error = ApiError(f"{method}: {reply['description']}")
        error.code = reply["error_code"]
        error.wait = reply.get("parameters", {}).get("retry_after")
        raise error from None
`;

function nodeHandler(job: Job, pairs: [string, string][]) {
  const map = (name: string) => `const ${name} = new Map([\n${pairs.map(([k, v]) => `  [${q(k)}, ${q(v)}],`).join("\n")}\n]);\n`;
  if (job === "commands")
    return `${map("answers")}
async function handle(message, me) {
  const [, name, bot] = message.text?.match(/^\\/(\\w+)(?:@(\\w+))?/) ?? [];
  if (bot && bot.toLowerCase() !== me.username.toLowerCase()) return;
  const answer = answers.get(name?.toLowerCase());
  if (answer) await call("sendMessage", { chat_id: message.chat.id, text: answer });
}
`;
  if (job === "faq")
    return `${map("answers")}
async function handle(message) {
  const words = \` \${(message.text ?? "").toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ").trim()} \`;
  for (const [key, answer] of answers) {
    if (!words.includes(\` \${key} \`)) continue;
    await call("sendMessage", {
      chat_id: message.chat.id,
      text: answer,
      reply_parameters: { message_id: message.message_id },
    });
    return;
  }
}
`;
  return `async function handle(message) {
  const parts = [...(message.entities ?? []), ...(message.caption_entities ?? [])];
  const hasLink = parts.some((part) => part.type === "url" || part.type === "text_link");
  if (!hasLink || message.chat.type === "private" || message.sender_chat) return;
  const member = await call("getChatMember", { chat_id: message.chat.id, user_id: message.from.id });
  if (["creator", "administrator"].includes(member.status)) return;
  await call("deleteMessage", { chat_id: message.chat.id, message_id: message.message_id });
}
`;
}

function pyHandler(job: Job, pairs: [string, string][]) {
  const map = `ANSWERS = {\n${pairs.map(([k, v]) => `    ${q(k)}: ${q(v)},`).join("\n")}\n}\n`;
  if (job === "commands")
    return `${map}

def handle(message, me):
    found = re.match(r"/(\\w+)(?:@(\\w+))?", message.get("text", ""))
    if not found:
        return
    name, bot = found.groups()
    if bot and bot.lower() != me["username"].lower():
        return
    answer = ANSWERS.get(name.lower())
    if answer:
        call("sendMessage", chat_id=message["chat"]["id"], text=answer)
`;
  if (job === "faq")
    return `${map}

def handle(message, me):
    words = " " + re.sub(r"[\\W_]+", " ", message.get("text", "").lower()).strip() + " "
    for key, answer in ANSWERS.items():
        if f" {key} " in words:
            call(
                "sendMessage",
                chat_id=message["chat"]["id"],
                text=answer,
                reply_parameters={"message_id": message["message_id"]},
            )
            return
`;
  return `def handle(message, me):
    parts = message.get("entities", []) + message.get("caption_entities", [])
    has_link = any(part["type"] in ("url", "text_link") for part in parts)
    chat = message["chat"]
    if not has_link or chat["type"] == "private" or "sender_chat" in message:
        return
    member = call("getChatMember", chat_id=chat["id"], user_id=message["from"]["id"])
    if member["status"] in ("creator", "administrator"):
        return
    call("deleteMessage", chat_id=chat["id"], message_id=message["message_id"])
`;
}

function telegraf(job: Job, pairs: [string, string][]) {
  const start = `const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);\n`;
  const end = `
bot.catch((error) => console.error(error.message));
bot.launch(() => console.log("Bot started"));
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
`;
  const map = `const answers = new Map([\n${pairs.map(([k, v]) => `  [${q(k)}, ${q(v)}],`).join("\n")}\n]);\n`;
  if (job === "commands")
    return `import { Telegraf } from "telegraf";

${start}
${pairs.map(([k, v]) => `bot.command(${q(k)}, (ctx) => ctx.reply(${q(v)}));`).join("\n")}
${end}`;
  if (job === "faq")
    return `import { Telegraf } from "telegraf";
import { message } from "telegraf/filters";

${start}
${map}
bot.on(message("text"), async (ctx) => {
  const words = \` \${ctx.message.text.toLowerCase().replace(/[^\\p{L}\\p{N}]+/gu, " ").trim()} \`;
  for (const [key, answer] of answers) {
    if (!words.includes(\` \${key} \`)) continue;
    await ctx.reply(answer, { reply_parameters: { message_id: ctx.message.message_id } });
    return;
  }
});
${end}`;
  return `import { Telegraf } from "telegraf";

${start}
bot.on(["message", "edited_message"], async (ctx) => {
  const message = ctx.message ?? ctx.editedMessage;
  const parts = [...(message.entities ?? []), ...(message.caption_entities ?? [])];
  const hasLink = parts.some((part) => part.type === "url" || part.type === "text_link");
  if (!hasLink || ctx.chat.type === "private" || message.sender_chat) return;
  const member = await ctx.getChatMember(message.from.id);
  if (["creator", "administrator"].includes(member.status)) return;
  await ctx.deleteMessage(message.message_id);
});
${end}`;
}

const NODE_LOOP = (updates: string) => `
const me = await call("getMe");
console.log(\`@\${me.username} is running, stop it with Ctrl+C\`);

let offset = 0;
while (true) {
  let updates = [];
  try {
    updates = await call("getUpdates", { offset, timeout: 50, allowed_updates: [${updates}] });
  } catch (error) {
    console.error(error.message);
    await sleep(error.wait ?? 5);
  }
  for (const update of updates) {
    offset = update.update_id + 1;
    const message = update.message ?? update.edited_message;
    await handle(message, me).catch((error) => console.error(error.message));
  }
}
`;
const PY_LOOP = (updates: string) => `

me = call("getMe")
print(f"@{me['username']} is running, stop it with Ctrl+C", flush=True)

offset = 0
while True:
    try:
        updates = call("getUpdates", offset=offset, timeout=50, allowed_updates=[${updates}])
    except (ApiError, OSError) as error:
        print(error, file=sys.stderr)
        time.sleep(getattr(error, "wait", None) or 5)
        continue
    for update in updates:
        offset = update["update_id"] + 1
        try:
            handle(update.get("message") or update["edited_message"], me)
        except (ApiError, OSError) as error:
            print(error, file=sys.stderr)
`;

const NODE_NOTIFY = `${NODE_CALL}
const text = process.argv.slice(2).join(" ").slice(0, 4096) || "It works";
const message = { chat_id: process.env.TELEGRAM_CHAT_ID, text };
// Only for a group with topics
if (process.env.TELEGRAM_TOPIC_ID) message.message_thread_id = Number(process.env.TELEGRAM_TOPIC_ID);

for (let attempt = 1; ; attempt++) {
  try {
    await call("sendMessage", message);
    break;
  } catch (error) {
    if (!error.wait || attempt === 3) throw error;
    await sleep(error.wait);
  }
}
`;
const PY_NOTIFY = `${PY_CALL.replace("import re\n", "")}

text = " ".join(sys.argv[1:])[:4096] or "It works"
message = {"chat_id": os.environ["TELEGRAM_CHAT_ID"], "text": text}
# Only for a group with topics
if os.environ.get("TELEGRAM_TOPIC_ID"):
    message["message_thread_id"] = int(os.environ["TELEGRAM_TOPIC_ID"])

for attempt in range(1, 4):
    try:
        call("sendMessage", **message)
        break
    except ApiError as error:
        if not error.wait or attempt == 3:
            raise
        time.sleep(error.wait)
`;
const TELEGRAF_NOTIFY = `import { Telegram } from "telegraf";

const telegram = new Telegram(process.env.TELEGRAM_BOT_TOKEN);
const text = process.argv.slice(2).join(" ").slice(0, 4096) || "It works";
// Only for a group with topics
const topic = process.env.TELEGRAM_TOPIC_ID;

await telegram.sendMessage(process.env.TELEGRAM_CHAT_ID, text, topic ? { message_thread_id: Number(topic) } : {});
`;

export function starter(lang: Lang, job: Job, text: string) {
  const { pairs, problems } = job === "commands" || job === "faq" ? readLines(text, job) : { pairs: [], problems: [] };
  const updates = job === "links" ? '"message", "edited_message"' : '"message"';
  const code =
    job === "notify"
      ? { node: NODE_NOTIFY, python: PY_NOTIFY, telegraf: TELEGRAF_NOTIFY }[lang]
      : lang === "node"
        ? `${NODE_CALL}\n${nodeHandler(job, pairs)}${NODE_LOOP(updates)}`
        : lang === "python"
          ? `${job === "links" ? PY_CALL.replace("import re\n", "") : PY_CALL}\n\n${pyHandler(job, pairs)}${PY_LOOP(updates)}`
          : telegraf(job, pairs);
  const { setup, run } = LANGS[lang];
  const env = ["export TELEGRAM_BOT_TOKEN='token from BotFather'"];
  if (job === "notify") env.push("export TELEGRAM_CHAT_ID='your chat ID'");
  const shell = [setup, ...env, job === "notify" ? `${run} "Backup finished"` : run].filter(Boolean).join("\n");

  const notes: string[] = [];
  if (job === "commands" && pairs.length && !pairs.some(([key]) => key === "start")) notes.push("Add a /start line. The Start button in a new chat sends it.");
  if (job === "faq") notes.push("In a group the bot sees only commands and replies to it, until you make it an admin or turn privacy mode off in BotFather.");
  if (job === "links") notes.push("Make the bot an admin with the right to delete messages. Links from admins stay.");
  if (job === "notify") notes.push("Open your bot and press Start first. A bot cannot write to a person who never wrote to it.");
  else notes.push("The bot answers only while the program runs.");
  return { code, shell, notes, problems, file: LANGS[lang].file };
}
