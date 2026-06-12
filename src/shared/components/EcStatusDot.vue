<script setup lang="ts">
/**
 * EcStatusDot · 状态灯
 *
 * 视觉规则:
 *   - UP       静止绿点
 *   - DEGRADED 2s 柔脉冲 (橙)
 *   - DOWN     1.2s 硬脉冲 + 外扩散环 (红)
 *   - DISABLED 灰色无动效
 *
 * 用法: <EcStatusDot kind="up" />
 *      <EcStatusDot kind="down" size="lg" />
 */
import { computed } from 'vue';

export type StatusKind = 'up' | 'degraded' | 'down' | 'disabled';
export type StatusSize = 'sm' | 'md' | 'lg';

const props = withDefaults(defineProps<{
  kind: StatusKind;
  size?: StatusSize;
}>(), {
  size: 'md',
});

const classes = computed(() => [
  'ec-dot',
  `ec-dot--${props.kind}`,
  `ec-dot--${props.size}`,
]);
</script>

<template>
  <span :class="classes" />
</template>

<style scoped>
.ec-dot {
  display: inline-block;
  border-radius: 50%;
  position: relative;
  flex-shrink: 0;
}
.ec-dot--sm { width: 6px;  height: 6px; }
.ec-dot--md { width: 8px;  height: 8px; }
.ec-dot--lg { width: 10px; height: 10px; }

.ec-dot--up       { background: var(--status-up); }
.ec-dot--degraded { background: var(--status-degraded); animation: ec-pulse-soft 2s ease-in-out infinite; }
.ec-dot--down     { background: var(--status-down);     animation: ec-pulse-hard 1.2s ease-in-out infinite; }
.ec-dot--down::after {
  content: ''; position: absolute; inset: -4px;
  border-radius: 50%; border: 1px solid var(--status-down);
  animation: ec-ring-expand 1.2s ease-out infinite;
}
.ec-dot--disabled { background: var(--status-disabled); }

@keyframes ec-pulse-soft {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.55; }
}
@keyframes ec-pulse-hard {
  0%, 100% { opacity: 1; }
  50%      { opacity: 0.3; }
}
@keyframes ec-ring-expand {
  0%   { transform: scale(0.6); opacity: 1; }
  100% { transform: scale(1.8); opacity: 0; }
}
</style>
