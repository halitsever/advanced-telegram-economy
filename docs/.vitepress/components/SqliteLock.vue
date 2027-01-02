<script setup lang="ts">
import { computed, ref } from "vue";
import { CASES, CLIENTS } from "../sqlite-lock";

const client = ref("python");
const when = ref("busy");
const copied = ref(false);
const current = computed(() => CLIENTS[client.value]);

async function copy() {
  try {
    await navigator.clipboard.writeText(current.value.code);
    copied.value = true;
  } catch {
    copied.value = false;
  }
  setTimeout(() => (copied.value = false), 1800);
}
</script>

<template>
  <section class="sl" aria-label="Fix for SQLite database is locked">
    <div class="pick">
      <label>
        When does it happen?
        <select v-model="when">
          <option v-for="(item, key) in CASES" :key="key" :value="key">{{ item.label }}</option>
        </select>
      </label>
      <label>
        What do you use?
        <select v-model="client">
          <option v-for="(item, key) in CLIENTS" :key="key" :value="key">{{ item.label }}</option>
        </select>
      </label>
    </div>
    <div aria-live="polite">
      <p>{{ CASES[when].cause }}</p>
      <template v-if="when !== 'network'">
        <pre tabindex="0"><code>{{ current.code }}</code></pre>
        <button type="button" @click="copy">{{ copied ? "Copied" : "Copy code" }}</button>
        <p>{{ current.wait }}</p>
      </template>
    </div>
  </section>
</template>

<style scoped>
.sl {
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
}
label {
  display: grid;
  gap: 6px;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
}
select {
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
  font-size: 16px;
  font-weight: 400;
  appearance: auto;
}
.sl p {
  margin: 14px 0 0;
  font-size: 15px;
  line-height: 1.6;
}
pre {
  margin: 14px 0 10px;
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
:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}
@media (max-width: 560px) {
  .sl {
    padding: 16px 14px;
  }
  .pick {
    grid-template-columns: 1fr;
  }
}
</style>
