<script setup lang="ts">
/**
 * TraceBadge · 顶栏右侧 traceId 标签
 * 订阅 traceStore.current, 点击复制到剪贴板 + 弹 toast
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useTraceStore } from '@shared/stores/trace';
import { useToast } from '@shared/composables/useToast';

const trace = useTraceStore();
const { t } = useI18n();
const toast = useToast();

// 默认显示 8 位前缀; 未拿到 traceId 时显示占位
const display = computed(() => {
  const v = trace.current;
  if (!v) return 'θ tr-…';
  return 'θ ' + v.slice(0, 16);
});

async function copy(): Promise<void> {
  if (!trace.current) return;
  try {
    await navigator.clipboard.writeText(trace.current);
    toast.ok(t('common.copied') + ' · ' + trace.current);
  } catch {
    toast.warn('clipboard unavailable');
  }
}
</script>

<template>
  <span class="trace-badge" :title="t('topbar.trace')" @click="copy">
    <span class="trace-badge__dot" />
    <span class="mono">{{ display }}</span>
  </span>
</template>

<style scoped>
.trace-badge {
  display: inline-flex; align-items: center; gap: var(--s-2);
  padding: 4px 8px;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  font-size: var(--fs-xsmall);
  color: var(--fg-secondary);
  cursor: pointer;
  transition: border-color 120ms;
  user-select: none;
}
.trace-badge:hover { border-color: var(--accent); color: var(--fg-primary); }
.trace-badge__dot {
  width: 6px; height: 6px; border-radius: 50%;
  background: var(--status-up);
  box-shadow: 0 0 6px var(--status-up);
}
</style>
