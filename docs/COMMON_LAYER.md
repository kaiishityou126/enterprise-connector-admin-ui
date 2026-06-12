# 共通层使用指南

> 所有跨页面共用的能力(API 调用 / 路由 / 状态 / i18n / 组件 / composable / 设计 token)
> 都在 `src/shared/`。**views 层只组合 shared, 不实现共通逻辑**。

## 目录结构

```
src/shared/
├── http/           # axios 单例 + 拦截器 + 错误规范化 + per-call header 工具
├── api/            # 8 个 controller 对应的 8 个文件, barrel 在 index.ts
├── router/         # 路由表 + 守卫 + 实例
├── stores/         # auth / ui (theme/density/lang) / toast / trace
├── i18n/           # vue-i18n 实例 + 共通字典 zh/ja/en
├── components/     # Ec* 前缀的原子组件 (待补)
├── composables/    # use* 行为 hook
├── styles/         # tokens.css + reset/grid 等
└── utils/          # format / tenantId 等无状态工具函数
```

## 使用示例

### 1. 调用后端 API

```ts
import { tenantsApi } from '@shared/api';
import { useToast } from '@shared/composables/useToast';

const toast = useToast();

try {
  const page = await tenantsApi.list({ page: 1, size: 20 });
  // page.records / page.totalRow / page.pageNumber / page.pageSize / page.totalPage
} catch (err) {
  toast.fromError(err); // err 已被 client.ts 拦截器规范化为 BizError
}
```

### 2. 配合 vue-query (推荐, 自动缓存+乐观更新+重试)

```ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/vue-query';
import { tenantsApi } from '@shared/api';

const { params, page, size } = usePagination();

const { data, isLoading } = useQuery({
  queryKey: ['tenants', params],
  queryFn: () => tenantsApi.list(params.value),
});

const qc = useQueryClient();
const updateMut = useMutation({
  mutationFn: (input: { id: string; body: TenantUpdateRequest }) =>
    tenantsApi.update(input.id, input.body),
  onSuccess: () => qc.invalidateQueries({ queryKey: ['tenants'] }),
});
```

### 3. i18n

```vue
<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { registerLocale } from '@shared/i18n';

// 注册页面专属字典 (命名空间防冲突)
registerLocale('tenants', {
  zh: { listTitle: '租户列表' },
  ja: { listTitle: 'テナント一覧' },
  en: { listTitle: 'Tenants' },
});

const { t } = useI18n();
</script>

<template>
  <h1>{{ t('tenants.listTitle') }}</h1>
  <button>{{ t('common.confirm') }}</button>
</template>
```

### 4. 主题 / 密度 / 语言切换

```ts
import { useUiStore } from '@shared/stores/ui';

const ui = useUiStore();
ui.toggleTheme();       // 暗 ↔ 亮
ui.cycleDensity();      // compact → standard → comfort
ui.setLang('ja');       // 切日文
```

### 5. 非破坏性确认 (disable / revoke / 批量操作)

```ts
import { useConfirm } from '@shared/composables/useConfirm';

const confirm = useConfirm();
if (await confirm({
  title: '禁用租户?',
  message: 'T-7F2A 将被软删, 可在 Danger Zone 恢复',
  danger: true,
})) {
  await tenantsApi.softDelete('T-7F2A');
}
```

### 6. 破坏性操作 (PURGE 类) — 必须走 usePurge

```ts
import { usePurge } from '@shared/composables/usePurge';
import { tenantsApi } from '@shared/api';

const purge = usePurge();

await purge({
  title: t('purge.title.tenant'),
  subject: `T-7F2A · ${tenantName}`,
  expectedId: 'T-7F2A',
  cascade: [
    { count: 3,  label: 'datasources' },
    { count: 8,  label: 'action grants' },
    { count: 24, label: 'async tasks RETAINED' },
  ],
  execute: (purgeKey) => tenantsApi.purge('T-7F2A', { purgeKey }),
});
```

**为什么不用 useConfirm 也加输入框?**
useConfirm 是"我确定要这样"的非破坏性确认; usePurge 强制 *手输 ID + 独立 X-Purge-Api-Key + 2 秒倒计时*, 是不可逆操作的仪式。
**两者不可替代**。

### 7. 轮询 (Overview / Tasks 这种需要刷新的页面)

```ts
import { usePolling } from '@shared/composables/usePolling';

const { data, start, stop } = usePolling(
  () => healthApi.readiness(),
  5_000,
);
onMounted(start);
// onBeforeUnmount 自动 stop, 不必手动调
```

### 8. Toast

```ts
import { useToast } from '@shared/composables/useToast';

const toast = useToast();
toast.ok('保存成功');
toast.warn('字典已广播, 部分实例可能延迟 30s');
toast.error('禁用失败');
toast.info('已切换密度');

// 兜底用法 (catch 错误)
try { ... } catch (err) { toast.fromError(err); }
```

## 设计 token 用法

**禁止在 views 里硬编码**颜色 / 字体 / 间距, 必须用 CSS 变量:

```css
/* ✅ 对 */
color: var(--fg-primary);
background: var(--bg-elev-1);
padding: var(--s-3) var(--s-4);
border: 1px solid var(--line-soft);
font-family: var(--font-mono);

/* ❌ 错 */
color: #D4D0C7;
padding: 12px 16px;
font-family: 'JetBrains Mono', monospace;
```

完整 token 见 `src/shared/styles/tokens.css` 顶部注释。

## 命名约定

| 前缀 | 含义 |
|---|---|
| `Ec*` | 项目自家组件 (`EcStatusDot`, `EcPurgeModal`, `EcSqlEditor`) |
| `use*` | composable hook (`useToast`, `usePurge`) |
| `xxxApi` | API 模块 export (`tenantsApi`, `templatesApi`) |
| `useXxxStore` | pinia store (`useAuthStore`, `useUiStore`) |
| `--xxx` | CSS 变量 (`--accent`, `--fg-primary`) |
| `ec.xxx` | localStorage key (`ec.lang`, `ec.apiKey`) |
| `ec:xxx:yyy` | 自定义 DOM event (`ec:purge:open`) |
