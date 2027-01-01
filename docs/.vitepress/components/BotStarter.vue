<script setup lang="ts">
import { computed, reactive, ref } from "vue";
import { JOBS, LANGS, SAMPLE, starter, type Job, type Lang } from "../bot-starter";

const lang = ref<Lang>("node");
const job = ref<Job>("commands");
const lines = reactive<Record<string, string>>({ ...SAMPLE });
const copied = ref("");

const result = computed(() => starter(lang.value, job.value, lines[job.value] ?? ""));

async function copy(name: string, text: string) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = name;
  } catch {
    copied.value = "failed";
  }
  setTimeout(() => (copied.value = ""), 1800);
}
</script>

<template>
  <section class="bs" aria-label="Telegram bot starter code">
    <div class="pick">
      <label>
        What should the bot do?
        <select v-model="job">
          <option v-for="(label, key) in JOBS" :key="key" :value="key">{{ label }}</option>
        </select>
      </label>
      <label>
        Language
        <select v-model="lang">
          <option v-for="(item, key) in LANGS" :key="key" :value="key">{{ item.label }}</option>
        </select>
      </label>
    </div>
    <label v-if="job in SAMPLE">
      {{ job === "faq" ? "Words to look for = answer, one per line" : "Command = answer, one per line" }}
      <textarea v-model="lines[job]" rows="4" spellcheck="false" />
    </label>
    <div aria-live="polite">
      <ul v-if="result.problems.length" class="bad">
        <li v-for="line in result.problems" :key="line">{{ line }}</li>
      </ul>
    </div>
    <template v-if="!result.problems.length">
      <p class="name">{{ result.file }}</p>
      <pre tabindex="0"><code>{{ result.code }}</code></pre>
      <button type="button" @click="copy('code', result.code)">{{ copied === "code" ? "Copied" : "Copy code" }}</button>
      <p class="name">Run it</p>
      <pre tabindex="0" class="short"><code>{{ result.shell }}</code></pre>
      <button type="button" @click="copy('shell', result.shell)">{{ copied === "shell" ? "Copied" : "Copy commands" }}</button>
      <p v-if="copied === 'failed'">Your browser blocked copying. Select the code and copy it by hand.</p>
      <p v-for="note in result.notes" :key="note">{{ note }}</p>
    </template>
  </section>
</template>

<style scoped>
.bs {
  margin: 24px 0 32px;
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg-soft);
}
.pick {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-bottom: 14px;
}
label {
  display: grid;
  gap: 6px;
  font-size: 14px;
  font-weight: 600;
}
select,
textarea {
  width: 100%;
  padding: 9px 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 400;
}
select {
  height: 44px;
  appearance: auto;
}
textarea {
  font-family: var(--vp-font-family-mono);
  font-size: 14px;
  line-height: 1.6;
  resize: vertical;
}
.name {
  margin: 18px 0 8px;
  font-size: 14px;
  font-weight: 600;
}
pre {
  max-height: 380px;
  margin: 0 0 10px;
  padding: 14px;
  overflow: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: var(--vp-c-bg);
  font-size: 13px;
  line-height: 1.6;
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
.bs p:not(.name) {
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 1.6;
}
.bad {
  margin: 14px 0 0;
  color: var(--vp-c-danger-1);
  font-size: 15px;
}
:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
@media (max-width: 560px) {
  .bs {
    padding: 16px 14px;
  }
  .pick {
    grid-template-columns: 1fr;
  }
}
</style>
