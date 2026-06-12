# CLAUDE.md

本文件为 Claude Code 在本前端工程协作时提供指引。**这是独立前端仓库**, 后端为同级独立仓库
`sea_star_enterprise_connector`(参考用, 不要直接修改)。

## 项目定位

Enterprise Connector 的 **Admin UI** — 运维/租户/可观测一体的内部控制台。
对接后端 36 个 REST 端点(详见 [docs/API_COVERAGE.md](docs/API_COVERAGE.md))。

设计哲学 / 美学方向: **工程蓝图 × 终端仪表 × 高密度 × 仪式感破坏动作**。
完整规范见 [docs/DESIGN_TOKENS.md](docs/DESIGN_TOKENS.md)。

## 构建 & 运行

```bash
pnpm install
pnpm dev                  # http://127.0.0.1:5173 (Vite 反代 /admin /health /mcp /internal 到后端 8080, 可用 VITE_BACKEND_URL 覆盖)
pnpm build
pnpm test:unit
pnpm test:e2e
pnpm typecheck
pnpm lint
```

需要后端先起在 8080(或自定义端口, 同步 `VITE_BACKEND_URL`): `cd ..\sea_star_enterprise_connector_public && .\mvnw.cmd spring-boot:run`(CMD / PowerShell 通用; Git Bash 用 `./mvnw.cmd`)

## 强制约束(违反会触发 lint / review 失败)

### 共通层规则

1. **严禁在 `src/views/**` 下直接 `import axios`** — 必须走 `@shared/api/*` 函数封装
2. **严禁在 views 下定义路由** — 所有路由在 [src/shared/router/routes.ts](src/shared/router/routes.ts) 集中注册
3. **严禁硬编码 `X-API-Key` / `X-Purge-Api-Key` / `X-Callback-Secret`**:
   - `X-API-Key` 由 `shared/stores/auth.ts` + http 拦截器自动注入
   - `X-Purge-Api-Key` 必须走 `usePurge()` composable, 它会强制 modal 仪式
   - `X-Callback-Secret` 是后端→后端 header, 前端永远不发
4. **严禁在 views 里 hard-code 颜色 / 字体 / 间距** — 必须用 `tokens.css` 的 CSS 变量
5. **新增 API 端点必须先在 `src/shared/api/<controller>.ts` 加函数**, 再在 view 调用; 同时改 [docs/API_COVERAGE.md](docs/API_COVERAGE.md) 把对应 checkbox 打勾
6. **所有 purge / 物理删 / 不可逆操作必须走 `usePurge()`**;
   非破坏操作(disable / revoke / 批量授权)用 `useConfirm()`
7. **新增 i18n key** 先在 `shared/i18n` 或 `views/xxx/locales` 注册, 不要在模板里写死中文 (mono 字体里的技术字面量例外, 详见 i18n 章节)

### 技术栈与版本

| 模块 | 选型 | 不允许替换的理由 |
|---|---|---|
| Vue 3.5 + TS 5.6 | composition API + strict 模式 | 全工程一致 |
| Element Plus 2.8 | 已用 CSS Variables 覆盖主题 | 替换成本高 |
| Pinia 2 | composition style stores | 与 Vue 3 生态对齐 |
| vue-router 4 + hash mode | 简化部署(无需 Nginx fallback) | 部署兼容 |
| axios 1.7 + @tanstack/vue-query 5 | axios 做底层 / vue-query 做缓存 | 不要混用 fetch / mixin 数据层 |
| vue-i18n 10 (legacy: false) | composition API | 与 Vue 3 生态对齐 |
| Monaco editor | SQL 多方言高亮 + 占位符 lint | 不要换 CodeMirror, 配合 Spring AI dynamic schema 重 |
| Lucide icons | line stroke 1.5px 硬朗感 | 不要混用其他图标库 |
| pnpm 9 | 比 npm 快 + 磁盘省 | 同 workspace 内一致性 |

### i18n 翻译原则

- **等宽字体里的内容不翻译**: ID(`T-7F2A`)、SQL 关键字、占位符(`:tid`)、metric key(`limit.qps`)、API path、时间戳、错误码(`INCONSISTENT_TEMPLATE_FAMILY`)
- 业务名(中文公司名)按数据语言保留, 不翻译; 演示数据可在三语字典分别给版本
- 字体栈中日同源用 Noto Sans/Serif SC + JP

### 安全约定

- **本期 MVP X-API-Key 存 localStorage** — 仅适合内部网管理后台, 不要在公网部署
- 公网部署需改成 httpOnly cookie + 真实账号体系, 见 README "部署建议"
- **X-Purge-Api-Key 永远不进 store/localStorage** — 仅活在 EcPurgeModal 组件的 ref 里, 关闭即清零
- 密码/token 字段(`dbPassword`, `apiToken`)创建时传明文给后端, 读取响应已被服务端剥离敏感字段
- 任何敏感字段(API key / token / 密码)不允许出现在 console.log / toast 文案 / URL query 参数

## 与后端契约的同步规则

后端新增 / 修改端点 → 同步本仓库:

1. 在 `src/shared/api/<controller>.ts` 加 / 改函数 + 类型
2. 在 `docs/API_COVERAGE.md` 加 / 改一行
3. 在对应 view 加 UI 入口(列表 / 表单 / 按钮)
4. 后端如果在 `application.yaml` 改 `connector.datasource-pool.max-pools` 等 dict-driven 参数, 前端 Overview 的 SYSTEM 卡片会自动通过 `/health/readiness` 反映, 无需改前端代码
5. 后端引入新 dict key 时, 字典页会自动列出(不需要前端预定义 key); 但**视觉强调**的关键 dict (如 `limit.qps`) 可以加视觉细节, 在 dict 字典 UI 里加 hint

后端契约变更 PR 标题前缀建议: `feat(api):` / `chore(api):` / `breaking(api):`,
前端跟进 PR: `chore(sync): align with backend feat(api) xxx`

## 文件命名

| 类型 | 约定 | 例 |
|---|---|---|
| 视图组件 | PascalCase + `Index` 后缀(单页面入口) | `TenantsIndex.vue` |
| 共通组件 | `Ec` 前缀 | `EcStatusDot.vue` |
| Composable | `use` 前缀 + camelCase | `usePurge.ts` |
| Store | `useXxxStore` | `useAuthStore` |
| API 模块 | `xxxApi` | `tenantsApi` |
| 工具函数 | camelCase | `formatNumber` |
| CSS 变量 | `--xxx-yyy` kebab-case | `--fg-primary` |
| i18n 命名空间 | `<view-name>.<feature>.<key>` | `tenants.detail.purge.btn` |
| localStorage key | `ec.xxx` | `ec.lang`, `ec.apiKey` |

## 不允许做的事

- 在 views 里直接修改 DOM(用 ref / store / event 表达意图, 交给框架)
- 在 views 里写 setInterval / setTimeout 之外的全局副作用(订阅/全局事件)
- 在 axios 拦截器里写业务逻辑(只做 token 注入 + 错误规范化)
- 在 Pinia store 里调 API(API 调用在 view 里, store 只存状态)
- 提交带 console.log / debugger 的代码
- 全局 CSS `!important`(只允许在 element-overrides.css 里有限使用)
- 删除已经登记到 API_COVERAGE.md 的端点(后端先删后, 前端按 sync PR 才能删)

## 用户偏好

- 中文回复, 代码注释用中文 (与后端项目保持一致)
- 改动前先对齐方向再动手
- 不擅自加 backwards-compatibility shim / feature flag / 错误兜底
- 默认不写代码注释; 只对"为什么"这样写的非显然点加注释
