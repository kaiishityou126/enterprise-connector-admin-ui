/**
 * Templates · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:           '模板',
  subtitle:        '7 endpoints · 按 action 分组 · 多方言一致性',

  /* toolbar */
  search:          '搜索 action / 描述',
  filterDialect:   '全部方言',
  filterEnabled:   '全部状态',
  filterEnabledY:  '已启用',
  filterEnabledN:  '已禁用',
  filterDeleted:   '已软删',
  addNew:          '+ 新建模板',
  reload:          '重新加载',
  retry:           '重试',

  loading:         '加载中…',
  loadFailed:      '加载失败',
  empty:           '暂无模板',

  /* group 头 */
  groupCount:      '行',
  groupAsync:      '异步',
  groupInconsistent: '族不一致',

  /* row */
  rowCustomDsLabel:'ds=',
  rowMaxRows:      'max_rows=',
  rowTimeout:      'timeout=',

  /* SQL preview / paramSchema */
  sectionSql:      'SQL / API 模板',
  sectionParams:   'paramSchema',
  sectionMeta:     '元数据',
  noSql:           '(空 — 由 API 类模板填 apiPath)',
  noParams:        '无参数',

  /* paramSchema 表 */
  psCol:           '字段',
  psType:          '类型',
  psRequired:      '必填',
  psMaxLen:        '最大长度',
  psPattern:       '正则',
  psDesc:          '描述',

  /* 元数据 */
  metaName:        '名称',
  metaDescription: '描述',
  metaDatasource:  '数据源',
  metaMaxRows:     '最大行数',
  metaTimeout:     '超时(秒)',
  metaLongRunning: '异步任务',
  metaTemplateId:  '模板 ID',
  metaCreated:     '创建时间',
  metaUpdated:     '上次更新',

  /* 行内按钮 */
  btnEdit:         '编辑',
  btnDisable:      '禁用',
  btnEnable:       '启用',
  btnSoftDel:      '软删',
  btnRestore:      '恢复',
  btnPurge:        '物理删除',

  /* 抽屉 */
  drawerCreateTitle: '新建模板',
  drawerEditTitle:   '编辑模板',

  fAction:           'action 名',
  fActionHint:       '如 order.query, 同 action 多方言行须保持 description/paramSchema 一致',
  fAccessType:       '接入类型',
  fName:             '模板名称(显示给运维)',
  fDescription:      '描述(显示给 AI tool description)',
  fDatasource:       '数据源名 (default 留空)',
  fSqlTemplate:      'sqlTemplate (DB)',
  fApiPath:          'apiPath (API)',
  fApiMethod:        'apiMethod',
  fApiBodyTemplate:  'apiBodyTemplate (API)',
  fParamSchema:      'paramSchema (JSON)',
  fParamSchemaHint:  'JSON 对象, key 是参数名, value 含 type / required / maxLength / pattern / description',
  fMaxRows:          'max_rows 行数上限 (1–10000, 默认 500)',
  fIsLongRunning:    '异步任务',
  fTimeoutSeconds:   'timeout (秒)',

  drawerCancel:    '取消',
  drawerCreate:    '创建',
  drawerSave:      '保存',
  drawerSaving:    '保存中…',
  drawerInvalidJson:'paramSchema 不是合法 JSON',

  /* 从 SQL 生成 paramSchema */
  genFromSql:       '⟲ 从 SQL 生成参数',
  genNoPlaceholders:'SQL 中未发现 :占位符',
  genAdded:         '已合并: 新增 {n} 个 ({names})',
  genAllPresent:    '占位符均已在 paramSchema 中, 无新增',
  genStale:         '⚠ {n} 个参数在 paramSchema 但不在 SQL: {names}',

  /* purge */
  purgeTitle:      '物理删除模板',
  purgeCascadeMsg: '此操作不可逆, 引用此模板的租户授权将失效',

  /* toast */
  toastCreated:    '模板已创建',
  toastUpdated:    '已更新',
  toastSoftDeleted:'已软删',
  toastRestored:   '已恢复',
  toastPurged:     '已物理删除',
};

const ja: typeof zh = {
  title:           'テンプレート',
  subtitle:        '7 endpoints · action 別グループ · 方言整合性',

  search:          'action / 説明 検索',
  filterDialect:   '全方言',
  filterEnabled:   '全状態',
  filterEnabledY:  '有効',
  filterEnabledN:  '無効',
  filterDeleted:   '論理削除',
  addNew:          '+ 新規テンプレート',
  reload:          '再読み込み',
  retry:           '再試行',

  loading:         '読み込み中…',
  loadFailed:      '読み込み失敗',
  empty:           'テンプレートなし',

  groupCount:      '行',
  groupAsync:      '非同期',
  groupInconsistent: '族不整合',

  rowCustomDsLabel:'ds=',
  rowMaxRows:      'max_rows=',
  rowTimeout:      'timeout=',

  sectionSql:      'SQL / API テンプレート',
  sectionParams:   'paramSchema',
  sectionMeta:     'メタデータ',
  noSql:           '(空 — API 系は apiPath を使用)',
  noParams:        'パラメータなし',

  psCol:           'フィールド',
  psType:          '型',
  psRequired:      '必須',
  psMaxLen:        '最大長',
  psPattern:       '正規表現',
  psDesc:          '説明',

  metaName:        '名称',
  metaDescription: '説明',
  metaDatasource:  'データソース',
  metaMaxRows:     '最大行数',
  metaTimeout:     'タイムアウト(秒)',
  metaLongRunning: '非同期',
  metaTemplateId:  'テンプレート ID',
  metaCreated:     '作成日時',
  metaUpdated:     '最終更新',

  btnEdit:         '編集',
  btnDisable:      '無効化',
  btnEnable:       '有効化',
  btnSoftDel:      '論理削除',
  btnRestore:      '復元',
  btnPurge:        '物理削除',

  drawerCreateTitle: '新規テンプレート',
  drawerEditTitle:   'テンプレート編集',

  fAction:           'action 名',
  fActionHint:       '例 order.query, 多方言行は description/paramSchema 一致必要',
  fAccessType:       '接続種別',
  fName:             'テンプレート名',
  fDescription:      '説明(AI tool description)',
  fDatasource:       'データソース名',
  fSqlTemplate:      'sqlTemplate (DB)',
  fApiPath:          'apiPath (API)',
  fApiMethod:        'apiMethod',
  fApiBodyTemplate:  'apiBodyTemplate (API)',
  fParamSchema:      'paramSchema (JSON)',
  fParamSchemaHint:  'JSON, key はパラメータ名, value に type / required / maxLength / pattern / description',
  fMaxRows:          'max_rows 行数上限 (1–10000, 既定 500)',
  fIsLongRunning:    '非同期タスク',
  fTimeoutSeconds:   'timeout (秒)',

  drawerCancel:    'キャンセル',
  drawerCreate:    '作成',
  drawerSave:      '保存',
  drawerSaving:    '保存中…',
  drawerInvalidJson:'paramSchema が不正な JSON',

  genFromSql:       '⟲ SQL から生成',
  genNoPlaceholders:'SQL に :プレースホルダがありません',
  genAdded:         'マージ: {n} 件追加 ({names})',
  genAllPresent:    '全プレースホルダは paramSchema に既存, 追加なし',
  genStale:         '⚠ {n} 件は paramSchema にあるが SQL に未使用: {names}',

  purgeTitle:      'テンプレート物理削除',
  purgeCascadeMsg: 'この操作は元に戻せません, 参照中のテナント権限が失効',

  toastCreated:    'テンプレート作成済',
  toastUpdated:    '更新済',
  toastSoftDeleted:'論理削除済',
  toastRestored:   '復元済',
  toastPurged:     '物理削除済',
};

const en: typeof zh = {
  title:           'TEMPLATES',
  subtitle:        '7 endpoints · grouped by action · dialect consistency',

  search:          'search action / description',
  filterDialect:   'all dialects',
  filterEnabled:   'all states',
  filterEnabledY:  'enabled',
  filterEnabledN:  'disabled',
  filterDeleted:   'soft-deleted',
  addNew:          '+ ADD TEMPLATE',
  reload:          'reload',
  retry:           'retry',

  loading:         'loading…',
  loadFailed:      'load failed',
  empty:           'no templates',

  groupCount:      'rows',
  groupAsync:      'ASYNC',
  groupInconsistent: 'INCONSISTENT',

  rowCustomDsLabel:'ds=',
  rowMaxRows:      'max_rows=',
  rowTimeout:      'timeout=',

  sectionSql:      'SQL / API TEMPLATE',
  sectionParams:   'PARAM SCHEMA',
  sectionMeta:     'META',
  noSql:           '(empty — API templates use apiPath)',
  noParams:        'no parameters',

  psCol:           'FIELD',
  psType:          'TYPE',
  psRequired:      'REQ',
  psMaxLen:        'MAX LEN',
  psPattern:       'PATTERN',
  psDesc:          'DESCRIPTION',

  metaName:        'name',
  metaDescription: 'description',
  metaDatasource:  'datasource',
  metaMaxRows:     'max rows',
  metaTimeout:     'timeout (s)',
  metaLongRunning: 'long running',
  metaTemplateId:  'template id',
  metaCreated:     'created',
  metaUpdated:     'updated',

  btnEdit:         'edit',
  btnDisable:      'disable',
  btnEnable:       'enable',
  btnSoftDel:      'soft del',
  btnRestore:      'restore',
  btnPurge:        'PURGE',

  drawerCreateTitle: 'NEW TEMPLATE',
  drawerEditTitle:   'EDIT TEMPLATE',

  fAction:           'action name',
  fActionHint:       'e.g. order.query · multi-dialect rows must share description/paramSchema',
  fAccessType:       'access type',
  fName:             'template name (shown to ops)',
  fDescription:      'description (used as AI tool description)',
  fDatasource:       'datasource name (blank = default)',
  fSqlTemplate:      'sqlTemplate (DB)',
  fApiPath:          'apiPath (API)',
  fApiMethod:        'apiMethod',
  fApiBodyTemplate:  'apiBodyTemplate (API)',
  fParamSchema:      'paramSchema (JSON)',
  fParamSchemaHint:  'JSON, key is param name, value has type / required / maxLength / pattern / description',
  fMaxRows:          'max_rows row cap (1–10000, default 500)',
  fIsLongRunning:    'long running',
  fTimeoutSeconds:   'timeout (s)',

  drawerCancel:    'cancel',
  drawerCreate:    'CREATE',
  drawerSave:      'SAVE',
  drawerSaving:    'saving…',
  drawerInvalidJson:'paramSchema is not valid JSON',

  genFromSql:       '⟲ from SQL',
  genNoPlaceholders:'no :placeholders found in SQL',
  genAdded:         'merged: +{n} ({names})',
  genAllPresent:    'all placeholders already in paramSchema',
  genStale:         '⚠ {n} param(s) in paramSchema but not in SQL: {names}',

  purgeTitle:      'PURGE TEMPLATE',
  purgeCascadeMsg: 'irreversible · tenant grants referencing this template will fail',

  toastCreated:    'template created',
  toastUpdated:    'updated',
  toastSoftDeleted:'soft deleted',
  toastRestored:   'restored',
  toastPurged:     'purged',
};

let registered = false;
export function registerTemplatesLocale(): void {
  if (registered) return;
  registerLocale('templates', { zh, ja, en });
  registered = true;
}
