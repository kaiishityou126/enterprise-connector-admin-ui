/**
 * 共通组件 barrel
 *
 * views 层统一这样 import:
 *   import { EcStatusDot, EcStatusRow, EcPill, EcDialectPill, EcMonoNumber, EcEmpty } from '@shared/components';
 *
 * 全局共通 (Modal / Toast) 不在这里 export, 因为它们由 AppLayout 顶层挂一份, views 不直接渲染。
 */
export { default as EcStatusDot }   from './EcStatusDot.vue';
export { default as EcStatusRow }   from './EcStatusRow.vue';
export { default as EcDialectPill } from './EcDialectPill.vue';
export { default as EcPill }        from './EcPill.vue';
export { default as EcMonoNumber }  from './EcMonoNumber.vue';
export { default as EcEmpty }       from './EcEmpty.vue';

export type { StatusKind, StatusSize } from './EcStatusDot.vue';
export type { RowKind } from './EcStatusRow.vue';
export type { PillKind } from './EcPill.vue';
