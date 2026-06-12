<script setup lang="ts">
/**
 * EcDialectPill · 方言胶囊
 *
 * 对应后端 action_template.accessType 枚举: POSTGRES / MYSQL / ORACLE / SQLSERVER / API
 * 加两个特殊态:
 *   - empty (虚框灰字 ·····): 该方言尚未配置, 可点击 + 触发新建
 *   - inconsistent (⚠ 红色): 模板族一致性破坏, 对应 INCONSISTENT_TEMPLATE_FAMILY
 *
 * 用法:
 *   <EcDialectPill dialect="POSTGRES" />
 *   <EcDialectPill dialect="MYSQL" :inconsistent="true" />
 *   <EcDialectPill dialect="ORACLE" empty />
 */
import { computed } from 'vue';
import type { AccessType } from '@shared/api/datasources';

const props = withDefaults(defineProps<{
  dialect: AccessType;
  empty?: boolean;
  inconsistent?: boolean;
}>(), {
  empty: false,
  inconsistent: false,
});

/** 简短显示: POSTGRES → PG, SQLSERVER → MSSQL */
const label = computed(() => {
  if (props.empty) return '·····';
  if (props.inconsistent) return '⚠ ' + shortLabel(props.dialect);
  return shortLabel(props.dialect);
});

function shortLabel(d: AccessType): string {
  switch (d) {
    case 'POSTGRES':  return 'PG';
    case 'SQLSERVER': return 'MSSQL';
    default:          return d;
  }
}

const classes = computed(() => [
  'ec-pill-d',
  `ec-pill-d--${props.dialect.toLowerCase()}`,
  {
    'ec-pill-d--empty':        props.empty,
    'ec-pill-d--inconsistent': props.inconsistent,
  },
]);
</script>

<template>
  <span :class="classes">{{ label }}</span>
</template>

<style scoped>
.ec-pill-d {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  font-family: var(--font-mono);
  font-size: var(--fs-tiny);
  letter-spacing: 0.06em;
  border: 1px solid currentColor;
  border-radius: var(--r-sm);
  line-height: 1.6;
}
.ec-pill-d--postgres  { color: var(--dialect-pg);     background: rgba(74, 222, 128, 0.12); border-color: rgba(74, 222, 128, 0.5); }
.ec-pill-d--mysql     { color: var(--dialect-mysql);  background: rgba(245, 179, 66, 0.12); border-color: rgba(245, 179, 66, 0.5); }
.ec-pill-d--oracle    { color: var(--dialect-oracle); background: rgba(200, 66, 26, 0.14);  border-color: rgba(200, 66, 26, 0.5); }
.ec-pill-d--sqlserver { color: var(--dialect-sqlsrv); background: rgba(111, 168, 245, 0.12); border-color: rgba(111, 168, 245, 0.5); }
.ec-pill-d--api       { color: var(--dialect-api);    background: rgba(184, 136, 245, 0.12); border-color: rgba(184, 136, 245, 0.5); }

.ec-pill-d--empty {
  color: var(--fg-disabled);
  background: transparent;
  border-style: dashed;
}
.ec-pill-d--inconsistent {
  color: var(--status-down) !important;
  background: var(--status-down-soft) !important;
  border-color: var(--status-down) !important;
}
</style>
