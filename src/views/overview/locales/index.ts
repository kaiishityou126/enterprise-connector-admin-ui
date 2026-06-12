/**
 * Overview · 页面专属 i18n 字典
 *
 * 通过 registerLocale('overview', ...) 合并到全局 i18n。
 * 共通文案 (common.*) 用 shared/i18n 那份, 这里只放 Overview 专属。
 *
 * 全部数据真实取自后端: /health/readiness + /actuator/metrics + /admin/tasks。
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:        '概览',
  subtitle:     '实时 · 5秒刷新',

  system:       '系统',
  uptime:       '运行时长',
  dictEntries:  '条字典',
  jvm:          'JVM',

  pools:        '连接池 · LRU',
  active:       '活跃',
  poolsHint:    '租户数据源池',
  taskRunning:  '运行中任务',
  taskPending:  '排队任务',

  rate:         '速率',
  reqUnit:      'req/s',
  reqTotal:     '请求累计',
  errRate:      '错误率',
  maxLatency:   '最大延迟',

  events:       '最近任务',
  recentTasks:  '近 N 条',

  qps:          'QPS · 本次会话实时',
  axisStart:    '开始',
  axisNow:      '现在',
  noData:       '暂无数据',

  backendDown:  '后端未就绪',
};

const ja: typeof zh = {
  title:        '概要',
  subtitle:     'ライブ · 5秒更新',

  system:       'システム',
  uptime:       '稼働時間',
  dictEntries:  '件辞書',
  jvm:          'JVM',

  pools:        'プール · LRU',
  active:       'アクティブ',
  poolsHint:    'テナントDSプール',
  taskRunning:  '実行中タスク',
  taskPending:  '待機タスク',

  rate:         'レート',
  reqUnit:      'req/秒',
  reqTotal:     'リクエスト累計',
  errRate:      'エラー率',
  maxLatency:   '最大遅延',

  events:       '最近のタスク',
  recentTasks:  '直近 N 件',

  qps:          'QPS · セッション実時間',
  axisStart:    '開始',
  axisNow:      '現在',
  noData:       'データなし',

  backendDown:  'バックエンド未準備',
};

const en: typeof zh = {
  title:        'OVERVIEW',
  subtitle:     'live · refresh 5s',

  system:       'SYSTEM',
  uptime:       'uptime',
  dictEntries:  'entries',
  jvm:          'JVM',

  pools:        'POOLS · LRU',
  active:       'active',
  poolsHint:    'tenant DS pools',
  taskRunning:  'running',
  taskPending:  'pending',

  rate:         'RATE',
  reqUnit:      'req/s',
  reqTotal:     'req total',
  errRate:      'err rate',
  maxLatency:   'max latency',

  events:       'RECENT TASKS',
  recentTasks:  'last N',

  qps:          'QPS · session live',
  axisStart:    'start',
  axisNow:      'now',
  noData:       'no data',

  backendDown:  'backend offline',
};

let registered = false;

export function registerOverviewLocale(): void {
  if (registered) return;
  registerLocale('overview', { zh, ja, en });
  registered = true;
}
