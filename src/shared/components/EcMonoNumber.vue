<script setup lang="ts">
/**
 * EcMonoNumber · 等宽大数字
 *
 * Overview / 详情页 KPI 显示用, 自动千分位, 可选单位 / 趋势箭头。
 *
 * 用法:
 *   <EcMonoNumber :value="308" suffix="req/s" />
 *   <EcMonoNumber :value="47" :total="300" />     (47 / 300 形式)
 *   <EcMonoNumber :value="12.3" suffix="%" trend="up" />
 *
 * trend 颜色:
 *   up   绿 (变好, 上升)  ─ 业务含义比"数值上升"重要
 *   down 红 (变差, 下降)
 */
import { computed } from 'vue';
import { formatNumber } from '@shared/utils/format';

const props = withDefaults(defineProps<{
  value: number | string | null;
  total?: number;
  suffix?: string;
  trend?: 'up' | 'down' | 'flat';
  size?: 'sm' | 'md' | 'lg';
}>(), {
  size: 'lg',
});

const display = computed(() => {
  if (props.value == null) return '—';
  if (typeof props.value === 'string') return props.value;
  return formatNumber(props.value);
});

const totalDisplay = computed(() => (props.total != null ? formatNumber(props.total) : null));

const trendArrow = computed(() => {
  switch (props.trend) {
    case 'up':   return '↗';
    case 'down': return '↘';
    case 'flat': return '→';
    default:     return '';
  }
});

const classes = computed(() => ['ec-num', `ec-num--${props.size}`]);
</script>

<template>
  <span :class="classes">
    <span class="ec-num__main mono">{{ display }}</span>
    <span v-if="totalDisplay" class="ec-num__total mono">/ {{ totalDisplay }}</span>
    <span v-if="suffix" class="ec-num__suffix">{{ suffix }}</span>
    <span v-if="trendArrow" class="ec-num__trend" :class="`ec-num__trend--${props.trend}`">{{ trendArrow }}</span>
  </span>
</template>

<style scoped>
.ec-num {
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  color: var(--fg-primary);
  font-feature-settings: 'tnum';
  line-height: 1.1;
}
.ec-num--sm .ec-num__main { font-size: 16px; font-weight: 500; }
.ec-num--md .ec-num__main { font-size: 22px; font-weight: 500; }
.ec-num--lg .ec-num__main { font-size: var(--fs-num-lg); font-weight: 500; letter-spacing: -0.02em; }

.ec-num__total {
  color: var(--fg-muted);
  font-size: 0.5em;
  letter-spacing: 0;
}
.ec-num__suffix {
  color: var(--fg-muted);
  font-size: var(--fs-small);
  font-family: var(--font-body);
  letter-spacing: 0;
}
.ec-num__trend {
  font-family: var(--font-mono);
  font-size: var(--fs-small);
}
.ec-num__trend--up   { color: var(--status-up); }
.ec-num__trend--down { color: var(--status-down); }
.ec-num__trend--flat { color: var(--fg-muted); }
</style>
