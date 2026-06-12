/**
 * Tasks · 页面专属 i18n 字典
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:            '任务',
  subtitle:         '2 endpoints · 只读 · TTL 30 天',

  filterStatus:     '全部状态',
  filterTenant:     'tenantId',
  filterAction:     'action',
  pageSize:         '每页',
  reload:           '刷新',
  loading:          '加载中…',
  loadFailed:       '加载失败',
  retry:            '重试',
  empty:            '暂无任务',
  emptyHint:        '异步任务由 BusinessExecutor 自动写入. 期间为空请在 long-running 模板被调用后查看.',

  /* 列 */
  colTaskId:        'task ID',
  colTenant:        '租户',
  colAction:        'action',
  colStatus:        '状态',
  colDuration:      '耗时',
  colCreated:       '创建',
  colFinished:      '结束',
  colTraceId:       'traceId',
  colActions:       '操作',

  /* 行内按钮 */
  btnDetail:        '详情',

  /* 状态文案 */
  statusPENDING:    'PENDING',
  statusRUNNING:    'RUNNING',
  statusSUCCESS:    'SUCCESS',
  statusFAILED:     'FAILED',
  statusTIMEOUT:    'TIMEOUT',
  statusCANCELLED:  'CANCELLED',

  /* 抽屉 */
  drawerTitle:      '任务详情',
  drawerSubject:    'task',
  sectionMeta:      '元数据',
  sectionParams:    '请求参数 (params)',
  sectionResult:    '结果 (result)',
  sectionError:     '错误 (error)',
  sectionTiming:    '时间线',

  metaTaskId:       'task ID',
  metaTenant:       'tenant',
  metaAction:       'action',
  metaStatus:       'status',
  metaCallback:     'callback URL',
  metaTrace:        'traceId',
  metaErrorCode:    'errorCode',
  metaErrorMsg:     'errorMessage',

  tCreated:         '创建',
  tStarted:         '开始',
  tFinished:        '结束',
  tDuration:        '总耗时',

  noParams:         '(无参数)',
  noResult:         '(无结果)',
  noError:          '(无错误)',
  notStarted:       '(尚未开始)',
  notFinished:      '(尚未结束)',

  drawerClose:      '关闭',
};

const ja: typeof zh = {
  title:            'タスク',
  subtitle:         '2 endpoints · 読み取り専用 · TTL 30 日',

  filterStatus:     '全状態',
  filterTenant:     'tenantId',
  filterAction:     'action',
  pageSize:         '/ ページ',
  reload:           '更新',
  loading:          '読み込み中…',
  loadFailed:       '読み込み失敗',
  retry:            '再試行',
  empty:            'タスクなし',
  emptyHint:        '非同期タスクは BusinessExecutor が自動書き込み. long-running テンプレート呼び出し後にご確認ください.',

  colTaskId:        'task ID',
  colTenant:        'テナント',
  colAction:        'action',
  colStatus:        '状態',
  colDuration:      '所要時間',
  colCreated:       '作成',
  colFinished:      '終了',
  colTraceId:       'traceId',
  colActions:       '操作',

  btnDetail:        '詳細',

  statusPENDING:    'PENDING',
  statusRUNNING:    'RUNNING',
  statusSUCCESS:    'SUCCESS',
  statusFAILED:     'FAILED',
  statusTIMEOUT:    'TIMEOUT',
  statusCANCELLED:  'CANCELLED',

  drawerTitle:      'タスク詳細',
  drawerSubject:    'task',
  sectionMeta:      'メタデータ',
  sectionParams:    'リクエストパラメータ',
  sectionResult:    '結果',
  sectionError:     'エラー',
  sectionTiming:    'タイムライン',

  metaTaskId:       'task ID',
  metaTenant:       'tenant',
  metaAction:       'action',
  metaStatus:       'status',
  metaCallback:     'callback URL',
  metaTrace:        'traceId',
  metaErrorCode:    'errorCode',
  metaErrorMsg:     'errorMessage',

  tCreated:         '作成',
  tStarted:         '開始',
  tFinished:        '終了',
  tDuration:        '総所要時間',

  noParams:         '(パラメータなし)',
  noResult:         '(結果なし)',
  noError:          '(エラーなし)',
  notStarted:       '(未開始)',
  notFinished:      '(未終了)',

  drawerClose:      '閉じる',
};

const en: typeof zh = {
  title:            'ASYNC TASKS',
  subtitle:         '2 endpoints · read-only · 30-day TTL',

  filterStatus:     'all status',
  filterTenant:     'tenantId',
  filterAction:     'action',
  pageSize:         'per page',
  reload:           'reload',
  loading:          'loading…',
  loadFailed:       'load failed',
  retry:            'retry',
  empty:            'no tasks',
  emptyHint:        'async tasks are written by BusinessExecutor when long-running templates run. The table will populate after first invocation.',

  colTaskId:        'TASK ID',
  colTenant:        'TENANT',
  colAction:        'ACTION',
  colStatus:        'STATUS',
  colDuration:      'DURATION',
  colCreated:       'CREATED',
  colFinished:      'FINISHED',
  colTraceId:       'TRACE',
  colActions:       'ACTIONS',

  btnDetail:        'detail',

  statusPENDING:    'PENDING',
  statusRUNNING:    'RUNNING',
  statusSUCCESS:    'SUCCESS',
  statusFAILED:     'FAILED',
  statusTIMEOUT:    'TIMEOUT',
  statusCANCELLED:  'CANCELLED',

  drawerTitle:      'TASK DETAIL',
  drawerSubject:    'task',
  sectionMeta:      'META',
  sectionParams:    'REQUEST PARAMS',
  sectionResult:    'RESULT',
  sectionError:     'ERROR',
  sectionTiming:    'TIMING',

  metaTaskId:       'task ID',
  metaTenant:       'tenant',
  metaAction:       'action',
  metaStatus:       'status',
  metaCallback:     'callback URL',
  metaTrace:        'traceId',
  metaErrorCode:    'errorCode',
  metaErrorMsg:     'errorMessage',

  tCreated:         'created',
  tStarted:         'started',
  tFinished:        'finished',
  tDuration:        'total duration',

  noParams:         '(no params)',
  noResult:         '(no result)',
  noError:          '(no error)',
  notStarted:       '(not started)',
  notFinished:      '(not finished)',

  drawerClose:      'close',
};

let registered = false;
export function registerTasksLocale(): void {
  if (registered) return;
  registerLocale('tasks', { zh, ja, en });
  registered = true;
}
