<script setup lang="ts">
import { computed, ref } from "vue";
import { readChatId } from "../chat-id";

const text = ref("https://t.me/c/1234567890/42");
const copied = ref("");
const result = computed(() => readChatId(text.value));

async function copy(id: string) {
  try {
    await navigator.clipboard.writeText(id);
    copied.value = id;
  } catch {
    copied.value = "";
  }
  setTimeout(() => (copied.value = ""), 1800);
}
</script>

<template>
  <section class="cf" aria-label="Telegram chat ID finder">
    <label>
      Message link, number or getUpdates answer
      <textarea v-model="text" rows="3" spellcheck="false" autocapitalize="off" autocomplete="off" />
    </label>
    <div aria-live="polite">
      <div v-for="item in result.found" :key="item.id + (item.topic ?? '')" class="hit">
        <p class="kind">{{ item.kind }}<template v-if="item.name">: {{ item.name }}</template></p>
        <div class="row">
          <code>{{ item.id }}</code>
          <button type="button" @click="copy(item.id)">{{ copied === item.id ? "Copied" : "Copy" }}</button>
        </div>
        <p v-if="item.topic">Topic: send <code>message_thread_id</code> {{ item.topic }} as well.</p>
        <p v-if="item.note">{{ item.note }}</p>
      </div>
      <p v-if="result.message" class="say">{{ result.message }}</p>
    </div>
  </section>
</template>

<style scoped>
.cf {
  margin: 24px 0 32px;
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
}
label {
  display: grid;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}
textarea {
  width: 100%;
  padding: 10px 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font: 400 16px/1.5 var(--vp-font-family-mono);
  resize: vertical;
}
.hit {
  margin-top: 16px;
}
.cf p {
  margin: 6px 0 0;
  font-size: 15px;
  line-height: 1.6;
}
.cf .kind {
  margin: 0;
  font-size: 14px;
  color: var(--vp-c-text-2);
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
}
.row code {
  padding: 0;
  background: none;
  color: var(--vp-c-text-1);
  font-size: 22px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
button {
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background: var(--vp-c-bg);
  font-size: 14px;
  font-weight: 600;
}
button:hover {
  border-color: var(--vp-c-text-2);
}
.cf .say {
  margin-top: 16px;
}
:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
@media (max-width: 560px) {
  .cf {
    padding: 16px 14px;
  }
  .row code {
    font-size: 19px;
  }
}
</style>
