/**
 * 中文 (zh-CN) 共通字典
 *
 * 仅放跨页面共用的文案: 通用按钮 / 错误码 / 状态 / purge 流程 / 导航。
 * 页面专属文案放各 views/xxx/locales/zh.ts, 由 i18n 实例懒加载合并。
 */
export default {
  common: {
    confirm: '确认',
    cancel:  '取消',
    save:    '保存',
    revert:  '撤销',
    edit:    '编辑',
    delete:  '删除',
    enable:  '启用',
    disable: '禁用',
    refresh: '刷新',
    search:  '搜索',
    add:     '新增',
    yes:     '是',
    no:      '否',
    loading: '加载中...',
    empty:   '暂无数据',
    copy:    '复制',
    copied:  '已复制',
  },

  status: {
    up:       '正常',
    degraded: '降级',
    down:     '异常',
    disabled: '已禁用',
    deleted:  '已软删',
  },

  nav: {
    overview:   '概览',
    tenants:    '租户',
    datasources:'数据源',
    templates:  '模板',
    actionConfigs: '操作授权',
    dict:       '字典',
    tasks:      '任务',
    danger:     '危险区',
  },

  topbar: {
    theme:   '切换主题',
    density: '切换密度',
    lang:    '切换语言',
    trace:   '点击复制 traceId',
    connected: '已连接',
  },

  errors: {
    network:           '网络错误',
    unauthorized:      '未授权 (401), 请检查 X-API-Key',
    forbidden:         '禁止访问 (403)',
    notFound:          '资源不存在 (404)',
    conflict:          '冲突 (409)',
    rateLimited:       '请求过频 (429)',
    serverError:       '服务端错误 (500)',
    timeout:           '请求超时',
    purgeKeyMissing:   '需要 X-Purge-Api-Key 才能执行物理删除',
    inconsistentTemplate: '模板族一致性校验失败',
    customSqlUnknownParam:'custom_sql 引用了模板未声明的占位符',
    actionNotAuthorized: '租户未被授予该 action',
    tenantNotFound:    '租户不存在',
    datasourceNotFound:'数据源不存在',
  },

  purge: {
    warn:           '! ! !   不可逆   ! ! !',
    cascade:        '级联删除',
    typeIdLabel:    '请输入完整 ID 以确认:',
    expected:       '应输入:',
    mismatch:       '不匹配 · 第 {n} 个字符开始有误',
    match:          '✓ 匹配',
    keyLabel:       'X-Purge-Api-Key',
    keyHint:        '(与会话独立)',
    btnCountdown:   '确认删除 ·',
    btnConfirm:     '确认删除',
    btnInProgress:  '· 删除中 ·',
    ok:             '物理删除完成 · 审计日志已保留',
  },

  pagination: {
    page:   '页',
    of:     '/',
    rows:   '行',
    perPage:'每页',
  },
} as const;

export type SharedDict = typeof import('./zh').default;
