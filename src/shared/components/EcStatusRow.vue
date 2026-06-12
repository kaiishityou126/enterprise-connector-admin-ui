<script setup lang="ts">
/**
 * EcStatusRow · 行容器 (左侧色条 + slot)
 *
 * 这是全后台所有表格行的【签名细节】: 4px 状态色条 + 等宽 ID。
 * 默认是 <li>, 可通过 :as 改成 'tr' / 'div' / 'a'。
 *
 * 用法:
 *   <EcStatusRow kind="up" :active="isActive">
 *     <span class="mono">T-7F2A</span>
 *     <span>上海蓝鲸贸易</span>
 *     <EcPill kind="tier-premium">PREMIUM</EcPill>
 *   </EcStatusRow>
 */
import { computed } from 'vue';
import type { StatusKind } from './EcStatusDot.vue';

export type RowKind = StatusKind | 'premium';

const props = withDefaults(defineProps<{
  kind?: RowKind;
  active?: boolean;
  clickable?: boolean;
  as?: 'li' | 'div' | 'tr' | 'a';
}>(), {
  kind: 'up',
  active: false,
  clickable: true,
  as: 'li',
});

const classes = computed(() => [
  'ec-row',
  `ec-row--${props.kind}`,
  {
    'is-active':    props.active,
    'is-clickable': props.clickable,
  },
]);
</script>

<template>
  <component :is="as" :class="classes">
    <span class="ec-row__bar" aria-hidden="true" />
    <slot />
  </component>
</template>

<style scoped>
.ec-row {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--s-3);
  min-height: var(--row-h);
  padding: 0 var(--s-3) 0 var(--s-4);
  border-bottom: 1px solid var(--line-soft);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  background: transparent;
  transition: background 120ms;
  text-decoration: none;
  list-style: none;
}
.ec-row:last-child { border-bottom: 0; }
.is-clickable { cursor: pointer; }
.is-clickable:hover { background: var(--bg-elev-2); }
.is-active {
  background: var(--bg-elev-2);
}
.is-active::after {
  content: '';
  position: absolute; right: 0; top: 0; bottom: 0;
  width: 2px; background: var(--accent);
}

.ec-row__bar {
  position: absolute; left: 0; top: 0; bottom: 0;
  width: 3px;
  background: var(--status-disabled);
  transition: width 120ms;
}
.ec-row:hover .ec-row__bar { width: 5px; }

.ec-row--up       .ec-row__bar { background: var(--status-up); }
.ec-row--degraded .ec-row__bar { background: var(--status-degraded); }
.ec-row--down     .ec-row__bar { background: var(--status-down); }
.ec-row--disabled .ec-row__bar { background: var(--status-disabled); }
.ec-row--premium  .ec-row__bar { background: var(--accent); }

.ec-row--disabled { opacity: 0.45; }
</style>
