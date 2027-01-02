---
title: "Telegram Chat ID Finder: Groups, Channels and Topics"
titleTemplate: false
description: "Paste a message link, a number or the getUpdates answer and get the chat ID your bot needs. Works for private chats, groups, supergroups, channels and topics."
headline: "Finding a Telegram chat ID for private chats, groups and channels"
date: "2026-11-28"
updated: "2027-01-02"
keyword: "telegram chat id"
faq: [{"q": "How do I get a Telegram chat ID?", "a": "Send a message in the chat, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser. The number under message.chat.id is the chat ID. In a Telegraf handler it is ctx.chat.id."}, {"q": "Why is my Telegram group chat ID negative?", "a": "In the Bot API, group, supergroup and channel IDs are negative numbers and private chat IDs are positive. Copy the whole value, minus sign included."}, {"q": "Is the chat ID the same as the user ID?", "a": "In a private chat with the bot, the chat ID equals the user's ID. In a group the chat ID belongs to the group, and the sender's ID is in message.from.id."}, {"q": "Why does a Telegram chat ID start with -100?", "a": "Supergroups and channels have their own number range. The Bot API adds 1000000000000 to that number and puts a minus in front, so 1234567890 becomes -1001234567890. Small basic groups have a minus sign but no 100."}, {"q": "Why does Telegram say chat not found?", "a": "The ID is wrong, often because -100 is missing, or the bot cannot see the chat. Add the bot to the group or channel. In a private chat, the person has to press Start first."}]
---

# Finding a Telegram chat ID for private chats, groups and channels

<p class="post-meta">By <a href="https://halit.org">Halit Sever</a> · <time datetime="2026-11-28">28 November 2026</time> · Updated <time datetime="2027-01-02">2 January 2027</time></p>

<p class="lead">Your bot needs the chat ID to send a message to a person, group or channel. Paste what you have: a message link that contains t.me/c/, a number, or the whole getUpdates answer. It is read in your browser and not sent anywhere.</p>

<script setup>
import ChatIdFinder from "../.vitepress/components/ChatIdFinder.vue";
</script>

<ChatIdFinder />

For a private group or channel, the quickest way is a message link. In Telegram Desktop, right-click a message in it and choose **Copy Message Link**. Basic groups and private chats have no such link, so use `getUpdates` there.

## What the chat ID is

Every update your bot receives carries a `chat` object. The [Bot API reference](https://core.telegram.org/bots/api) describes `Chat.id` as a unique identifier that may have more than 32 significant bits but at most 52, so a signed 64-bit integer or a JavaScript number holds it safely. `Chat.type` says what kind of chat it is: `private`, `group`, `supergroup` or `channel`.

Two rules cover most confusion:

- In a **private chat** with your bot, the chat ID is the same number as the user's ID.
- **Groups, supergroups and channels** have their own IDs, and in the Bot API they are negative. Keep the minus sign.

You can tell the kind of chat from the number:

| ID looks like | Chat |
| --- | --- |
| `123456789` | person or bot |
| `-123456789` | basic group |
| `-1001234567890` | supergroup or channel |

The `-100` is arithmetic, not a prefix you can skip. Telegram [adds 1000000000000 to the number and makes it negative](https://core.telegram.org/api/bots/ids). That is why the link `t.me/c/1234567890/42` belongs to the chat `-1001234567890`. The 42 at the end is the message.

## Method 1: getUpdates in the browser

1. Send any message to your bot, or in a group where the bot is a member.
2. Open this URL, with your token in place of the placeholder (the [token guide](/blog/telegram-bot-token) shows where to get it):

```text
https://api.telegram.org/bot<TOKEN>/getUpdates
```

3. Look for `"chat":{"id": ... }` in the JSON.

Two catches from the Bot API docs:

- `getUpdates` does not work while a webhook is set. Remove it with `deleteWebhook` first, or read the ID from your webhook handler. The [webhook vs polling post](/blog/telegram-bot-webhook-vs-polling) explains the two modes.
- If your bot is running and polling, it confirms updates as it reads them, so the browser may show an empty list. Stop the bot, send a new message, then call `getUpdates`.

In a group, a bot with privacy mode on only receives some messages. Send a command addressed to it, such as `/start@your_bot`, so the update reaches it.

## Method 2: log it from the bot

In Telegraf, every handler gets the chat on `ctx.chat`:

```js
bot.on("message", (ctx) => {
  console.log(ctx.chat.id, ctx.chat.type, ctx.from.id);
});
```

Advanced Telegram Economy reads the sender, not the chat: its handlers use `ctx.update.message.from.id` to look up balances, because money belongs to a person, not to the group. In a group, `ctx.chat.id` and `ctx.from.id` are different numbers. For the user side, the Nuxt Telegram Auth project has a post on [getting a Telegram user ID](https://projects.halit.org/nuxt-telegram-auth/blog/telegram-user-id.html).

## Channels

A bot only receives channel posts if it is a member, and to post it must be an administrator with the right to post messages. Once it is, a channel post update carries the channel's ID. For a public channel you can skip the number: the `chat_id` parameter of `sendMessage` also accepts the username in the form `@channelusername`.

## Topics in a group

A group with topics has one chat ID, and each topic has its own number on top. To post into a topic, send both:

```js
await bot.telegram.sendMessage(-1001234567890, "Backup finished", { message_thread_id: 7 });
```

The topic number is the middle one in a link such as `t.me/c/1234567890/7/42`. In `getUpdates` it is `message_thread_id`.

## "Chat not found" and other errors

- **`chat not found`:** the ID is wrong, or the bot cannot see the chat. Check the minus sign and the `-100`, and add the bot to the group or channel.
- **The bot cannot write to a person first.** They have to open the bot and press Start.
- **Empty `getUpdates`:** Telegram keeps updates for 24 hours at most, and a running bot has already picked them up. Send a new message while the bot is stopped.

## Using the ID

```js
await bot.telegram.sendMessage(-1001234567890, "Daily ranking is ready");
```

The number above is a placeholder in the usual supergroup shape. Use the exact value from your own updates rather than building one, and see the [sendMessage examples](/blog/telegram-bot-api-sendmessage) for formatting and replies.

## When the ID changes

When a basic group is upgraded to a supergroup, it gets a new ID. The Bot API reports this with the `migrate_to_chat_id` field on a service message in the old group, and sending to the old ID fails. If you store group IDs, handle that message and update the stored value.

## Keep it private-ish

A chat ID alone does not let anyone read the chat, but together with a leaked bot token it tells an attacker where to post. Treat the token as the secret and keep both out of public repositories.

## FAQ

### How do I get a Telegram chat ID?

Send a message in the chat, then open `https://api.telegram.org/bot<TOKEN>/getUpdates` in a browser. The number under message.chat.id is the chat ID. In a Telegraf handler it is ctx.chat.id.

### Why is my Telegram group chat ID negative?

In the Bot API, group, supergroup and channel IDs are negative numbers and private chat IDs are positive. Copy the whole value, minus sign included.

### Is the chat ID the same as the user ID?

In a private chat with the bot, the chat ID equals the user's ID. In a group the chat ID belongs to the group, and the sender's ID is in message.from.id.

### Why does a Telegram chat ID start with -100?

Supergroups and channels have their own number range. The Bot API adds `1000000000000` to that number and puts a minus in front, so `1234567890` becomes `-1001234567890`. Small basic groups have a minus sign but no 100.

### Why does Telegram say chat not found?

The ID is wrong, often because -100 is missing, or the bot cannot see the chat. Add the bot to the group or channel. In a private chat, the person has to press Start first.

## Related posts

- [Telegram Bot API sendMessage, explained with Node.js examples](/blog/telegram-bot-api-sendmessage)
- [Get a Telegram bot token from BotFather and keep it safe](/blog/telegram-bot-token)
- [Telegram bot commands: rules, the / menu and per-language lists](/blog/telegram-bot-commands)
- [All posts](/blog/)
