/**
 * Danger Zone · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:           '危险区',
  subtitle:        '集中入口 · restore + cross-entity purge · 需 X-Purge-Api-Key',
  warn:            '所有 PURGE 操作不可逆. 物理删除会同事务级联清理子表 (datasources/grants). audit_log 保留作合规证据.',

  /* tabs */
  tabTenants:      '租户',
  tabDatasources:  '数据源',
  tabTemplates:    '模板',

  /* per-tab toolbar */
  reload:          '刷新',
  loading:         '加载中…',
  loadFailed:      '加载失败',
  retry:           '重试',

  /* empty state */
  empty:           '暂无软删项',
  emptyHint:       '该类型当前没有已软删的资源. 软删后会出现在这里, 可恢复 (restore) 或物理删除 (purge).',

  /* row 列 */
  colSubject:      '资源',
  colDeletedAt:    '软删时间',
  colActions:      '操作',

  /* row 按钮 */
  btnRestore:      '恢复',
  btnPurge:        '物理删除',

  /* purge */
  purgeTitleTenant: '物理删除租户',
  purgeTitleDs:     '物理删除数据源',
  purgeTitleTpl:    '物理删除模板',
  purgeCascadeMsg:  '此操作不可逆, 子表级联清理',

  /* toast */
  toastRestored:   '已恢复',
  toastPurged:     '已物理删除',
};

const ja: typeof zh = {
  title:           '危険区域',
  subtitle:        '集約入口 · restore + cross-entity purge · X-Purge-Api-Key 必須',
  warn:            'PURGE 操作は元に戻せません. 物理削除は同一トランザクションで子テーブル (datasources/grants) を連鎖削除. audit_log は監査証跡として保持.',

  tabTenants:      'テナント',
  tabDatasources:  'データソース',
  tabTemplates:    'テンプレート',

  reload:          '更新',
  loading:         '読み込み中…',
  loadFailed:      '読み込み失敗',
  retry:           '再試行',

  empty:           '論理削除済の項目なし',
  emptyHint:       'このタイプに論理削除済リソースはありません. 論理削除後ここに表示され, 復元 (restore) または物理削除 (purge) できます.',

  colSubject:      'リソース',
  colDeletedAt:    '論理削除日時',
  colActions:      '操作',

  btnRestore:      '復元',
  btnPurge:        '物理削除',

  purgeTitleTenant: 'テナント物理削除',
  purgeTitleDs:     'データソース物理削除',
  purgeTitleTpl:    'テンプレート物理削除',
  purgeCascadeMsg:  'この操作は元に戻せません. 子テーブル連鎖削除',

  toastRestored:   '復元済',
  toastPurged:     '物理削除済',
};

const en: typeof zh = {
  title:           'DANGER ZONE',
  subtitle:        'central entry · restore + cross-entity purge · requires X-Purge-Api-Key',
  warn:            'PURGE is irreversible. Physical delete cascades to child tables (datasources/grants) in the same tx. audit_log retained for compliance evidence.',

  tabTenants:      'TENANTS',
  tabDatasources:  'DATASOURCES',
  tabTemplates:    'TEMPLATES',

  reload:          'reload',
  loading:         'loading…',
  loadFailed:      'load failed',
  retry:           'retry',

  empty:           'no soft-deleted items',
  emptyHint:       'No soft-deleted resources of this type. Soft-deleted items appear here for restore or purge.',

  colSubject:      'SUBJECT',
  colDeletedAt:    'SOFT-DELETED AT',
  colActions:      'ACTIONS',

  btnRestore:      'restore',
  btnPurge:        'PURGE',

  purgeTitleTenant: 'PURGE TENANT',
  purgeTitleDs:     'PURGE DATASOURCE',
  purgeTitleTpl:    'PURGE TEMPLATE',
  purgeCascadeMsg:  'irreversible · cascade child tables',

  toastRestored:   'restored',
  toastPurged:     'purged',
};

let registered = false;
export function registerDangerZoneLocale(): void {
  if (registered) return;
  registerLocale('danger-zone', { zh, ja, en });
  registered = true;
}
