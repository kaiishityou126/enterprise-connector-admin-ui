/**
 * Action Configs · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:           '操作授权',
  subtitle:        '6 endpoints · 跨租户视角 · action / 商户双视图',

  search:          '搜索 action / 租户',
  filterDialect:   '全部方言',
  loading:         '加载中…',
  loadFailed:      '加载失败',
  retry:           '重试',
  empty:           '暂无授权数据',
  addNew:          '+ 新增授权',
  viewByAction:    '按 action',
  viewByTenant:    '按商户',

  /* group */
  groupGrantCount: '已授权',
  groupActionCount: '项授权',
  groupTenant:     '租户',
  groupNoGrants:   '此 action 还没有租户授权',

  /* row */
  rowAction:       'action',
  rowDialect:      '方言',
  rowTier:         '等级',
  rowCustomSql:    'custom SQL',
  rowDsOverride:   'ds 覆盖',
  rowDisabled:     '已禁用',
  rowJumpEdit:     '到租户页编辑',
  rowDisable:      '禁用',
  rowEnable:       '启用',
  rowRevoke:       '撤销',

  /* 抽屉 */
  drawerTitle:     '新增授权',
  drawerSelectTenant: '选择租户',
  drawerSelectTemplate: '选择模板 (action + 方言)',
  drawerDupHint:   '该商户已授权的 action 对应模板已置灰 (同一 action 只能授权一次)',
  drawerAlreadyGranted: '已授权',
  drawerDsOverride: '数据源覆盖 (可选, 留空走模板默认)',
  drawerCustomSql:  'custom SQL (可选, 仅 PREMIUM)',
  drawerCustomSqlHint: 'PREMIUM 租户可填. 占位符必须 ⊆ 模板 paramSchema. 复杂编辑建议到 /tenants 页用 Monaco',
  drawerGrantAllDefaults: '或: 一键授权所有 enabled 默认模板',
  drawerCancel:    '取消',
  drawerSubmit:    '授权',
  drawerSubmitting:'授权中…',
  drawerNotPremiumWarn: '该租户非 PREMIUM, custom_sql 字段会被后端忽略',

  /* toast */
  toastGranted:    '授权已创建',
  toastRevoked:    '已撤销',
  toastUpdated:    '已更新',
  toastGrantAll:   '一键授权完成',
};

const ja: typeof zh = {
  title:           '権限管理',
  subtitle:        '6 endpoints · クロステナント · action / テナント二視点',

  search:          'action / テナント検索',
  filterDialect:   '全方言',
  loading:         '読み込み中…',
  loadFailed:      '読み込み失敗',
  retry:           '再試行',
  empty:           '権限データなし',
  addNew:          '+ 新規権限付与',
  viewByAction:    'action 別',
  viewByTenant:    'テナント別',

  groupGrantCount: '権限付与済',
  groupActionCount: '件付与',
  groupTenant:     'テナント',
  groupNoGrants:   'この action は未付与',

  rowAction:       'アクション',
  rowDialect:      '方言',
  rowTier:         'プラン',
  rowCustomSql:    'カスタム SQL',
  rowDsOverride:   'ds 上書き',
  rowDisabled:     '無効',
  rowJumpEdit:     'テナントページで編集',
  rowDisable:      '無効化',
  rowEnable:       '有効化',
  rowRevoke:       '解除',

  drawerTitle:     '新規権限付与',
  drawerSelectTenant: 'テナント選択',
  drawerSelectTemplate: 'テンプレート選択 (action + 方言)',
  drawerDupHint:   '既に付与済みの action のテンプレートは選択不可 (同一 action は1回のみ)',
  drawerAlreadyGranted: '付与済',
  drawerDsOverride: 'データソース上書き (省略可)',
  drawerCustomSql:  'custom SQL (省略可, PREMIUM のみ)',
  drawerCustomSqlHint: 'PREMIUM テナントのみ. プレースホルダはテンプレート paramSchema の部分集合. 複雑な編集は /tenants で Monaco 使用推奨',
  drawerGrantAllDefaults: 'または: 全 enabled テンプレートを一括付与',
  drawerCancel:    'キャンセル',
  drawerSubmit:    '付与',
  drawerSubmitting:'付与中…',
  drawerNotPremiumWarn: 'PREMIUM 以外のテナントは custom_sql は無視される',

  toastGranted:    '権限付与済',
  toastRevoked:    '解除済',
  toastUpdated:    '更新済',
  toastGrantAll:   '一括付与完了',
};

const en: typeof zh = {
  title:           'ACTION GRANTS',
  subtitle:        '6 endpoints · cross-tenant view · toggle action / merchant',

  search:          'search action / tenant',
  filterDialect:   'all dialects',
  loading:         'loading…',
  loadFailed:      'load failed',
  retry:           'retry',
  empty:           'no grant data',
  addNew:          '+ NEW GRANT',
  viewByAction:    'by action',
  viewByTenant:    'by merchant',

  groupGrantCount: 'granted',
  groupActionCount: 'grants',
  groupTenant:     'TENANT',
  groupNoGrants:   'no tenants granted for this action yet',

  rowAction:       'action',
  rowDialect:      'dialect',
  rowTier:         'tier',
  rowCustomSql:    'CUSTOM SQL',
  rowDsOverride:   'ds override',
  rowDisabled:     'disabled',
  rowJumpEdit:     'edit on tenant page',
  rowDisable:      'disable',
  rowEnable:       'enable',
  rowRevoke:       'revoke',

  drawerTitle:     'NEW GRANT',
  drawerSelectTenant: 'select tenant',
  drawerSelectTemplate: 'select template (action + dialect)',
  drawerDupHint:   'templates whose action this merchant already has are greyed out (one grant per action)',
  drawerAlreadyGranted: 'granted',
  drawerDsOverride: 'datasource override (optional, blank = template default)',
  drawerCustomSql:  'custom SQL (optional, PREMIUM only)',
  drawerCustomSqlHint: 'PREMIUM only. placeholders must be subset of template paramSchema. complex edits should use Monaco on /tenants',
  drawerGrantAllDefaults: 'or: grant all enabled default templates',
  drawerCancel:    'cancel',
  drawerSubmit:    'GRANT',
  drawerSubmitting:'granting…',
  drawerNotPremiumWarn: 'tenant is not PREMIUM, custom_sql will be ignored by backend',

  toastGranted:    'grant created',
  toastRevoked:    'revoked',
  toastUpdated:    'updated',
  toastGrantAll:   'batch grant done',
};

let registered = false;
export function registerActionConfigsLocale(): void {
  if (registered) return;
  registerLocale('action-configs', { zh, ja, en });
  registered = true;
}
