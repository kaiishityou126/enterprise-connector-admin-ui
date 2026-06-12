/**
 * Tenants · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:           '租户',
  subtitle:        '三栏 · 列表 / 详情 / SQL 编辑器',

  /* 左栏 */
  leftTitle:       '租户列表',
  leftSearch:      '搜索 T-... 或名称',
  leftEmpty:       '暂无租户',
  leftAdd:         '+ 新建租户',
  leftLoading:     '加载中…',
  leftLoadFailed:  '加载失败',
  leftRetry:       '重试',

  /* 选中前的空态 */
  selectHint:      '从左侧选择一个租户',

  /* 中栏 · header */
  midEdit:         '编辑',
  midRefreshCache: '刷新缓存',
  midDisable:      '禁用',
  midEnable:       '启用',
  midPurge:        '物理删除',
  midSoftDel:      '软删',
  midRestore:      '恢复',

  /* 中栏 · tabs */
  tabInfo:         '信息',
  tabDatasources:  '数据源',
  tabActions:      '操作',

  /* INFO tab */
  infoTenantId:    '租户 ID',
  infoName:        '名称',
  infoTier:        '等级',
  infoRateQps:     '限流 QPS',
  infoEnabled:     '启用状态',
  infoCreated:     '创建时间',
  infoUpdated:     '上次更新',
  infoSoftDeleted: '已软删',

  /* DATASOURCES tab */
  dsEmpty:         '该租户暂未配数据源',
  dsColName:       '名称',
  dsColType:       '类型',
  dsColTarget:     '地址',
  dsColEnabled:    '状态',

  /* ACTIONS tab */
  actEmpty:        '该租户未授权任何 action',
  actGrantAll:     '+ 一键授权所有默认',
  actCustomSql:    '自定义 SQL',
  actDisabled:     '已禁用',

  /* 右栏 · SQL 编辑器 */
  rightTitleSql:   '自定义 SQL',
  rightTitleInfo:  '模板信息',
  rightDescription:'说明',
  rightTemplate:   '模板 SQL',
  rightParamSchema:'paramSchema',
  rightPlaceholders:'占位符',
  rightSubsetFail: '占位符引用了模板未声明的字段:',
  rightRevert:     '还原',
  rightSave:       '校验并保存',
  rightSaving:     '保存中…',
  rightSelectAction:'选一个 action 查看 / 编辑 SQL',
  rightOnlyPremium:'STANDARD 租户不能改 SQL (升级后可用)',
  rightSqlEmpty:   '使用模板默认 SQL (未自定义)',

  /* customParams 面板 */
  cpTitle:         '自定义参数',
  cpNone:          '无 (仅用模板字段)',
  cpEdit:          '编辑',
  cpAddMissing:    '+ 声明缺失参数',
  cpAdded:         '已补充 {n} 个参数',
  cpNoneToAdd:     '没有需要补充的参数',
  cpInvalid:       '自定义参数 JSON 格式错误',
  cpModalTitle:    '编辑自定义参数',
  cpModalHint:     'paramSchema 形状的 JSON: 字段名 → { type, required?, maxLength?, pattern?, description? }。只声明模板未含的额外参数。',
  cpApply:         '应用',

  /* 新建 modal */
  newTitle:        '新建租户',
  newTenantId:     '租户 ID',
  newTenantIdHint: '形如 T-XXXX, 4-30 位大写字母数字',
  newName:         '名称',
  newTier:         '等级',
  newRateLimit:    '限流 QPS',
  newCreate:       '创建',
  newCancel:       '取消',

  /* 编辑 modal */
  editTitle:       '编辑租户',
  editSave:        '保存',

  /* purge 提示 */
  purgeTitle:      '物理删除租户',
  purgeCascadeDs:  'datasources',
  purgeCascadeAct: 'action grants',
  purgeCascadeTasks:'async tasks RETAINED (audit evidence)',

  /* toast */
  toastCreated:    '租户已创建',
  toastUpdated:    '已更新',
  toastSoftDeleted:'已软删',
  toastRestored:   '已恢复',
  toastPurged:     '已物理删除',
  toastRefreshed:  '缓存已刷新',
  toastGranted:    '已授权 action',
  toastRevoked:    '已撤销授权',
  toastSqlSaved:   'custom SQL 已保存',
  toastSqlInvalid: '占位符校验失败, 已阻止保存',
};

const ja: typeof zh = {
  title:           'テナント',
  subtitle:        '3カラム · 一覧 / 詳細 / SQL エディタ',

  leftTitle:       'テナント一覧',
  leftSearch:      'T-... または名称検索',
  leftEmpty:       'テナントなし',
  leftAdd:         '+ 新規テナント',
  leftLoading:     '読み込み中…',
  leftLoadFailed:  '読み込み失敗',
  leftRetry:       '再試行',

  selectHint:      '左から1件選択',

  midEdit:         '編集',
  midRefreshCache: 'キャッシュ更新',
  midDisable:      '無効化',
  midEnable:       '有効化',
  midPurge:        '物理削除',
  midSoftDel:      '論理削除',
  midRestore:      '復元',

  tabInfo:         '情報',
  tabDatasources:  'データソース',
  tabActions:      '操作',

  infoTenantId:    'テナント ID',
  infoName:        '名称',
  infoTier:        'プラン',
  infoRateQps:     '流量制限 QPS',
  infoEnabled:     '有効',
  infoCreated:     '作成日時',
  infoUpdated:     '最終更新',
  infoSoftDeleted: '論理削除済',

  dsEmpty:         'データソース未設定',
  dsColName:       '名称',
  dsColType:       '種別',
  dsColTarget:     '接続先',
  dsColEnabled:    '状態',

  actEmpty:        '権限付与なし',
  actGrantAll:     '+ デフォルトを一括付与',
  actCustomSql:    'カスタム SQL',
  actDisabled:     '無効',

  rightTitleSql:   'カスタム SQL',
  rightTitleInfo:  'テンプレート情報',
  rightDescription:'説明',
  rightTemplate:   'テンプレート SQL',
  rightParamSchema:'paramSchema',
  rightPlaceholders:'プレースホルダ',
  rightSubsetFail: 'テンプレート未宣言フィールドを参照:',
  rightRevert:     '元に戻す',
  rightSave:       '検証して保存',
  rightSaving:     '保存中…',
  rightSelectAction:'操作を選んで SQL を表示 / 編集',
  rightOnlyPremium:'STANDARD では SQL 編集不可',
  rightSqlEmpty:   'テンプレートデフォルト SQL を使用',

  cpTitle:         'カスタムパラメータ',
  cpNone:          'なし (テンプレート項目のみ)',
  cpEdit:          '編集',
  cpAddMissing:    '+ 不足分を宣言',
  cpAdded:         '{n} 件のパラメータを追加',
  cpNoneToAdd:     '追加するパラメータなし',
  cpInvalid:       'カスタムパラメータの JSON 形式エラー',
  cpModalTitle:    'カスタムパラメータ編集',
  cpModalHint:     'paramSchema 形式の JSON: フィールド名 → { type, required?, maxLength?, pattern?, description? }。テンプレートに無い追加項目のみ宣言。',
  cpApply:         '適用',

  newTitle:        '新規テナント',
  newTenantId:     'テナント ID',
  newTenantIdHint: 'T-XXXX 形式, 4-30 文字',
  newName:         '名称',
  newTier:         'プラン',
  newRateLimit:    '流量制限 QPS',
  newCreate:       '作成',
  newCancel:       'キャンセル',

  editTitle:       'テナント編集',
  editSave:        '保存',

  purgeTitle:      'テナント物理削除',
  purgeCascadeDs:  'datasources',
  purgeCascadeAct: 'action grants',
  purgeCascadeTasks:'async tasks 保持 (監査証跡)',

  toastCreated:    'テナント作成済',
  toastUpdated:    '更新済',
  toastSoftDeleted:'論理削除済',
  toastRestored:   '復元済',
  toastPurged:     '物理削除済',
  toastRefreshed:  'キャッシュ更新済',
  toastGranted:    '操作を付与',
  toastRevoked:    '権限解除',
  toastSqlSaved:   'カスタム SQL 保存',
  toastSqlInvalid: 'プレースホルダ検証失敗、保存中止',
};

const en: typeof zh = {
  title:           'TENANTS',
  subtitle:        '3-column · list / detail / SQL editor',

  leftTitle:       'TENANTS',
  leftSearch:      'search T-... or name',
  leftEmpty:       'no tenants',
  leftAdd:         '+ ADD TENANT',
  leftLoading:     'loading…',
  leftLoadFailed:  'load failed',
  leftRetry:       'retry',

  selectHint:      'select a tenant from the left',

  midEdit:         'edit',
  midRefreshCache: 'refresh cache',
  midDisable:      'disable',
  midEnable:       'enable',
  midPurge:        'PURGE',
  midSoftDel:      'soft delete',
  midRestore:      'restore',

  tabInfo:         'INFO',
  tabDatasources:  'DATASOURCES',
  tabActions:      'ACTIONS',

  infoTenantId:    'tenant id',
  infoName:        'name',
  infoTier:        'tier',
  infoRateQps:     'rate limit qps',
  infoEnabled:     'enabled',
  infoCreated:     'created',
  infoUpdated:     'updated',
  infoSoftDeleted: 'soft-deleted',

  dsEmpty:         'no datasources for this tenant',
  dsColName:       'NAME',
  dsColType:       'TYPE',
  dsColTarget:     'TARGET',
  dsColEnabled:    'STATE',

  actEmpty:        'no action granted',
  actGrantAll:     '+ grant all defaults',
  actCustomSql:    'CUSTOM SQL',
  actDisabled:     'disabled',

  rightTitleSql:   'CUSTOM SQL',
  rightTitleInfo:  'TEMPLATE INFO',
  rightDescription:'description',
  rightTemplate:   'template sql',
  rightParamSchema:'paramSchema',
  rightPlaceholders:'placeholders',
  rightSubsetFail: 'placeholders reference fields not in template:',
  rightRevert:     'Revert',
  rightSave:       'Validate & Save',
  rightSaving:     'saving…',
  rightSelectAction:'select an action to view / edit SQL',
  rightOnlyPremium:'STANDARD tier cannot edit SQL (upgrade to use)',
  rightSqlEmpty:   'using template default SQL (not customized)',

  cpTitle:         'CUSTOM PARAMS',
  cpNone:          'none (template fields only)',
  cpEdit:          'edit',
  cpAddMissing:    '+ declare missing',
  cpAdded:         'added {n} param(s)',
  cpNoneToAdd:     'nothing to add',
  cpInvalid:       'invalid customParams JSON',
  cpModalTitle:    'EDIT CUSTOM PARAMS',
  cpModalHint:     'paramSchema-shaped JSON: field → { type, required?, maxLength?, pattern?, description? }. Declare only params beyond the template.',
  cpApply:         'APPLY',

  newTitle:        'NEW TENANT',
  newTenantId:     'tenant id',
  newTenantIdHint: 'format T-XXXX, 4-30 uppercase alnum',
  newName:         'name',
  newTier:         'tier',
  newRateLimit:    'rate limit qps',
  newCreate:       'CREATE',
  newCancel:       'cancel',

  editTitle:       'EDIT TENANT',
  editSave:        'SAVE',

  purgeTitle:      'PURGE TENANT',
  purgeCascadeDs:  'datasources',
  purgeCascadeAct: 'action grants',
  purgeCascadeTasks:'async tasks RETAINED (audit evidence)',

  toastCreated:    'tenant created',
  toastUpdated:    'updated',
  toastSoftDeleted:'soft deleted',
  toastRestored:   'restored',
  toastPurged:     'purged',
  toastRefreshed:  'cache refreshed',
  toastGranted:    'action granted',
  toastRevoked:    'action revoked',
  toastSqlSaved:   'custom sql saved',
  toastSqlInvalid: 'subset check failed, save aborted',
};

let registered = false;

export function registerTenantsLocale(): void {
  if (registered) return;
  registerLocale('tenants', { zh, ja, en });
  registered = true;
}
