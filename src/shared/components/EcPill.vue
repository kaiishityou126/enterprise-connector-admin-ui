<script setup lang="ts">
/**
 * EcPill · 通用 pill 标签
 *
 * 内置 kind:
 *   - tier-premium / tier-std    租户等级
 *   - ok / fail                  任务状态
 *   - async                      模板异步标志
 *   - custom                     custom_sql 标志
 *   - disabled                   软删/禁用
 *   - neutral (默认)              中性
 *
 * 用法:
 *   <EcPill kind="tier-premium">PREMIUM</EcPill>
 *   <EcPill kind="ok">OK</EcPill>
 *   <EcPill>FREE_TEXT</EcPill>
 */
import { computed } from 'vue';

export type PillKind =
  | 'tier-premium'
  | 'tier-std'
  | 'ok'
  | 'fail'
  | 'async'
  | 'custom'
  | 'disabled'
  | 'neutral';

const props = withDefaults(defineProps<{
  kind?: PillKind;
}>(), {
  kind: 'neutral',
});

const classes = computed(() => ['ec-pill', `ec-pill--${props.kind}`]);
</script>

<template>
  <span :class="classes">
    <slot />
  </span>
</template>

<style scoped>
.ec-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-tiny);
  letter-spacing: 0.08em;
  border-radius: var(--r-sm);
  border: 1px solid currentColor;
  color: var(--fg-muted);
  text-transform: uppercase;
  line-height: 1.6;
  white-space: nowrap;
}
.ec-pill--ok           { color: var(--status-up);       background: var(--status-up-soft); }
.ec-pill--fail         { color: var(--status-down);     background: var(--status-down-soft); }
.ec-pill--async        { color: var(--dialect-api);     background: rgba(184, 136, 245, 0.10); }
.ec-pill--custom       { color: var(--accent);          background: var(--accent-soft); }
.ec-pill--disabled     { color: var(--status-disabled); }
.ec-pill--tier-premium { color: var(--accent); background: var(--accent-soft); border-color: var(--accent); }
.ec-pill--tier-std     { color: var(--fg-muted); border-color: var(--line-strong); }
.ec-pill--neutral      { color: var(--fg-secondary); border-color: var(--line-strong); }
</style>
