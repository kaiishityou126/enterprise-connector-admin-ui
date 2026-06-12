/**
 * Datasources · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:           '数据源',
  subtitle:        '7 endpoints · 按租户管理 · 密码字段加密入库',

  /* 左栏 */
  leftTitle:       '租户',
  leftSearch:      '搜索 T-... 或名称',
  leftEmpty:       '暂无租户',
  leftLoading:     '加载中…',
  leftLoadFailed:  '加载失败',
  leftRetry:       '重试',

  /* 右栏 ds 表格 */
  rightTitle:      '数据源',
  rightCountUnit:  '项',
  rightSelectHint: '从左侧选择一个租户',
  rightLoading:    '加载中…',
  rightEmpty:      '该租户暂未配数据源',
  rightAddNew:     '+ 新建数据源',

  colDsName:       '名称',
  colAccessType:   '类型',
  colTarget:       '地址',
  colUsername:     '用户名 / Auth',
  colState:        '状态',
  colUpdated:      '上次更新',
  colActions:      '操作',

  /* 行内按钮 */
  btnEdit:         '编辑',
  btnDisable:      '禁用',
  btnEnable:       '启用',
  btnSoftDel:      '软删',
  btnRestore:      '恢复',
  btnPurge:        '物理删除',

  /* 抽屉 */
  drawerCreateTitle: '新建数据源',
  drawerEditTitle:   '编辑数据源',
  drawerSubject:     '租户',

  /* 表单字段 */
  fDsName:           '数据源名称',
  fDsNameHint:       '同一租户内唯一,小写字母/数字/下划线',
  fAccessType:       '接入类型',

  /* DB 字段块 */
  fDbUrl:            '连接 URL',
  fDbUrlHint:        'JDBC URL, 例 jdbc:postgresql://host:5432/dbname',
  fDbUsername:       '用户名',
  fDbPassword:       '密码',
  fDbPasswordHintNew:'必填, 服务端加密入库',
  fDbPasswordHintEdit:'留空保持当前, 填了才替换',
  fDbDriver:         'JDBC Driver',
  fDbDriverHint:     '必填, 已按方言预填标准驱动类名, 可改',

  /* API 字段块 */
  fApiBaseUrl:       'API Base URL',
  fApiBaseUrlHint:   '不含尾部 /, 例 https://api.example.com',
  fApiAuthType:      '认证类型',
  fApiToken:         'Token',
  fApiTokenHintNew:  '必填(NONE 除外), 服务端加密入库',
  fApiTokenHintEdit: '留空保持当前, 填了才替换',
  fApiHeaders:       '自定义 Headers',
  fApiHeadersHint:   '一行一对, 形如 X-Tenant: abc',

  /* 抽屉按钮 */
  drawerCancel:    '取消',
  drawerCreate:    '创建',
  drawerSave:      '保存',
  drawerSaving:    '保存中…',

  /* purge cascade */
  purgeTitle:      '物理删除数据源',
  purgeCascadeMsg: '此操作不可逆, 数据源完全删除',

  /* toast */
  toastCreated:    '数据源已创建',
  toastUpdated:    '已更新',
  toastSoftDeleted:'已软删',
  toastRestored:   '已恢复',
  toastPurged:     '已物理删除',
};

const ja: typeof zh = {
  title:           'データソース',
  subtitle:        '7 endpoints · テナント別 · パスワード暗号化',

  leftTitle:       'テナント',
  leftSearch:      'T-... または名称検索',
  leftEmpty:       'テナントなし',
  leftLoading:     '読み込み中…',
  leftLoadFailed:  '読み込み失敗',
  leftRetry:       '再試行',

  rightTitle:      'データソース',
  rightCountUnit:  '件',
  rightSelectHint: '左から1件選択',
  rightLoading:    '読み込み中…',
  rightEmpty:      'データソース未設定',
  rightAddNew:     '+ 新規データソース',

  colDsName:       '名称',
  colAccessType:   '種別',
  colTarget:       '接続先',
  colUsername:     'ユーザー / Auth',
  colState:        '状態',
  colUpdated:      '最終更新',
  colActions:      '操作',

  btnEdit:         '編集',
  btnDisable:      '無効化',
  btnEnable:       '有効化',
  btnSoftDel:      '論理削除',
  btnRestore:      '復元',
  btnPurge:        '物理削除',

  drawerCreateTitle: '新規データソース',
  drawerEditTitle:   'データソース編集',
  drawerSubject:     'テナント',

  fDsName:           'データソース名',
  fDsNameHint:       'テナント内一意, 小文字英数アンダースコア',
  fAccessType:       '接続種別',

  fDbUrl:            '接続 URL',
  fDbUrlHint:        'JDBC URL 例 jdbc:postgresql://host:5432/dbname',
  fDbUsername:       'ユーザー名',
  fDbPassword:       'パスワード',
  fDbPasswordHintNew:'必須, サーバー側暗号化',
  fDbPasswordHintEdit:'空欄維持, 入力で置換',
  fDbDriver:         'JDBC Driver',
  fDbDriverHint:     '必須, 方言別の標準ドライバを自動入力済, 変更可',

  fApiBaseUrl:       'API Base URL',
  fApiBaseUrlHint:   '末尾スラ無し',
  fApiAuthType:      '認証方式',
  fApiToken:         'Token',
  fApiTokenHintNew:  '必須(NONE 除く), 暗号化',
  fApiTokenHintEdit: '空欄維持, 入力で置換',
  fApiHeaders:       'カスタム Headers',
  fApiHeadersHint:   '1 行 1 ペア, X-Tenant: abc',

  drawerCancel:    'キャンセル',
  drawerCreate:    '作成',
  drawerSave:      '保存',
  drawerSaving:    '保存中…',

  purgeTitle:      'データソース物理削除',
  purgeCascadeMsg: 'この操作は元に戻せません',

  toastCreated:    'データソース作成済',
  toastUpdated:    '更新済',
  toastSoftDeleted:'論理削除済',
  toastRestored:   '復元済',
  toastPurged:     '物理削除済',
};

const en: typeof zh = {
  title:           'DATASOURCES',
  subtitle:        '7 endpoints · per tenant · passwords encrypted at rest',

  leftTitle:       'TENANTS',
  leftSearch:      'search T-... or name',
  leftEmpty:       'no tenants',
  leftLoading:     'loading…',
  leftLoadFailed:  'load failed',
  leftRetry:       'retry',

  rightTitle:      'DATASOURCES',
  rightCountUnit:  'items',
  rightSelectHint: 'select a tenant from the left',
  rightLoading:    'loading…',
  rightEmpty:      'no datasources for this tenant',
  rightAddNew:     '+ ADD DATASOURCE',

  colDsName:       'NAME',
  colAccessType:   'TYPE',
  colTarget:       'TARGET',
  colUsername:     'USER / AUTH',
  colState:        'STATE',
  colUpdated:      'UPDATED',
  colActions:      'ACTIONS',

  btnEdit:         'edit',
  btnDisable:      'disable',
  btnEnable:       'enable',
  btnSoftDel:      'soft del',
  btnRestore:      'restore',
  btnPurge:        'PURGE',

  drawerCreateTitle: 'NEW DATASOURCE',
  drawerEditTitle:   'EDIT DATASOURCE',
  drawerSubject:     'tenant',

  fDsName:           'ds name',
  fDsNameHint:       'unique within tenant, lowercase alnum + underscore',
  fAccessType:       'access type',

  fDbUrl:            'jdbc url',
  fDbUrlHint:        'e.g. jdbc:postgresql://host:5432/dbname',
  fDbUsername:       'username',
  fDbPassword:       'password',
  fDbPasswordHintNew:'required, encrypted at rest',
  fDbPasswordHintEdit:'leave blank to keep current, fill to replace',
  fDbDriver:         'jdbc driver',
  fDbDriverHint:     'required, prefilled per dialect, editable',

  fApiBaseUrl:       'api base url',
  fApiBaseUrlHint:   'no trailing /, e.g. https://api.example.com',
  fApiAuthType:      'auth type',
  fApiToken:         'token',
  fApiTokenHintNew:  'required (except NONE), encrypted at rest',
  fApiTokenHintEdit: 'leave blank to keep current, fill to replace',
  fApiHeaders:       'custom headers',
  fApiHeadersHint:   'one per line, like X-Tenant: abc',

  drawerCancel:    'cancel',
  drawerCreate:    'CREATE',
  drawerSave:      'SAVE',
  drawerSaving:    'saving…',

  purgeTitle:      'PURGE DATASOURCE',
  purgeCascadeMsg: 'irreversible · datasource fully removed',

  toastCreated:    'datasource created',
  toastUpdated:    'updated',
  toastSoftDeleted:'soft deleted',
  toastRestored:   'restored',
  toastPurged:     'purged',
};

let registered = false;
export function registerDatasourcesLocale(): void {
  if (registered) return;
  registerLocale('datasources', { zh, ja, en });
  registered = true;
}
