/**
 * Dict · 页面专属 i18n 字典
 *
 * 通过 registerLocale('dict', ...) 合并到全局 i18n.
 * 共通文案 (common.*) 用 shared/i18n 那份, 这里只放 Dict 专属.
 */
import { registerLocale } from '@shared/i18n';

const zh = {
  title:        '字典',
  subtitle:     '3 endpoints · 内联编辑 · Redis Pub/Sub 热更新',

  loading:      '加载字典中…',
  empty:        '暂无字典项',
  reload:       '重新加载',
  retry:        '重试',
  loadFailed:   '加载失败',

  searchPlaceholder: '搜索 key / 描述 / 值',
  filterAll:    '全部分组',

  colKey:       '字典键',
  colValue:     '当前值',
  colType:      '类型',
  colDesc:      '描述',
  colUpdated:   '上次更新',
  colActions:   '操作',

  edit:         '编辑',
  save:         '保存',
  cancel:       '取消',
  saving:       '保存中…',

  toastSaved:   '已更新, 已广播到所有实例',
  toastNoChange:'值未改变, 已跳过',
  toastInvalid: '值格式不合法',

  groupLabel:   '分组',
  itemCount:    '项',
};

const ja: typeof zh = {
  title:        '辞書',
  subtitle:     '3 endpoints · インライン編集 · Redis Pub/Sub ホット更新',

  loading:      '辞書を読み込み中…',
  empty:        '辞書項目がありません',
  reload:       '再読み込み',
  retry:        '再試行',
  loadFailed:   '読み込み失敗',

  searchPlaceholder: 'key / 説明 / 値 を検索',
  filterAll:    'すべてのグループ',

  colKey:       '辞書キー',
  colValue:     '現在値',
  colType:      '型',
  colDesc:      '説明',
  colUpdated:   '最終更新',
  colActions:   '操作',

  edit:         '編集',
  save:         '保存',
  cancel:       'キャンセル',
  saving:       '保存中…',

  toastSaved:   '更新済み, 全インスタンスに配信',
  toastNoChange:'値に変更なし, スキップ',
  toastInvalid: '値の形式が不正',

  groupLabel:   'グループ',
  itemCount:    '件',
};

const en: typeof zh = {
  title:        'DICTIONARY',
  subtitle:     '3 endpoints · inline edit · Redis Pub/Sub hot reload',

  loading:      'loading dict…',
  empty:        'no entries',
  reload:       'reload',
  retry:        'retry',
  loadFailed:   'load failed',

  searchPlaceholder: 'search key / desc / value',
  filterAll:    'all groups',

  colKey:       'KEY',
  colValue:     'VALUE',
  colType:      'TYPE',
  colDesc:      'DESCRIPTION',
  colUpdated:   'UPDATED',
  colActions:   'ACTIONS',

  edit:         'edit',
  save:         'save',
  cancel:       'cancel',
  saving:       'saving…',

  toastSaved:   'updated, broadcast to all instances',
  toastNoChange:'value unchanged, skipped',
  toastInvalid: 'invalid value format',

  groupLabel:   'group',
  itemCount:    'items',
};

let registered = false;

export function registerDictLocale(): void {
  if (registered) return;
  registerLocale('dict', { zh, ja, en });
  registered = true;
}
