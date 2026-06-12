<script setup lang="ts">
/**
 * LangSwitch · 中/日/英三格分段控件
 */
import { useUiStore } from '@shared/stores/ui';
import type { SupportedLang } from '@shared/i18n';

const ui = useUiStore();

const langs: { code: SupportedLang; label: string }[] = [
  { code: 'zh', label: '中' },
  { code: 'ja', label: '日' },
  { code: 'en', label: 'EN' },
];

function set(lang: SupportedLang): void {
  ui.setLang(lang);
}
</script>

<template>
  <div class="lang-switch" role="tablist">
    <button
      v-for="l in langs"
      :key="l.code"
      class="lang-btn"
      :class="{ 'is-active': ui.lang === l.code }"
      :data-lang="l.code"
      :aria-selected="ui.lang === l.code"
      @click="set(l.code)"
    >
      {{ l.label }}
    </button>
  </div>
</template>

<style scoped>
.lang-switch {
  display: inline-flex;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  overflow: hidden;
  height: 28px;
}
.lang-btn {
  height: 28px;
  min-width: 30px;
  padding: 0 8px;
  background: transparent;
  border: 0;
  border-right: 1px solid var(--line-strong);
  color: var(--fg-muted);
  font-family: var(--font-mono);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.04em;
  cursor: pointer;
  transition: all 120ms;
}
.lang-btn:last-child { border-right: 0; }
.lang-btn:hover { color: var(--fg-primary); background: var(--bg-elev-1); }
.lang-btn.is-active {
  background: var(--accent-soft);
  color: var(--accent);
}
</style>
