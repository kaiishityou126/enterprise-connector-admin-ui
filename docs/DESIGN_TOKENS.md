# 设计规范

> 美学方向: **工程蓝图 × 终端仪表 × 高密度 × 仪式感破坏动作**

## 色彩

### 背景层(暗主题, 方案 B)

| Token | 值 | 用法 |
|---|---|---|
| `--bg-base` | `#0E1115` | body 背景, 顶栏 |
| `--bg-elev-1` | `#161A20` | 卡片 / pane 一级抬升 |
| `--bg-elev-2` | `#1D222A` | hover / selected 二级抬升 |
| `--bg-overlay` | `rgba(14,17,21,0.92)` | modal 蒙版 |

### 文字(暗主题)

| Token | 值 | 用法 |
|---|---|---|
| `--fg-primary` | `#D4D0C7` (对比 11.5:1) | 主要文字 |
| `--fg-secondary` | `#8E94A0` | 次要文字 / 副标题 |
| `--fg-muted` | `#5C6470` | 提示文字 / 辅助标签 |
| `--fg-disabled` | `#3A3F47` | 禁用态 |

### 操作色

| Token | 值 | 含义 |
|---|---|---|
| `--accent` | `#C8421A` (氧化铁红) | 主操作按钮 / 高亮线条 / SQL 关键字 |
| `--accent-hover` | `#E04E22` | 主按钮 hover |
| `--accent-soft` | `rgba(200,66,26,0.14)` | 主操作软背景 |
| `--teal` | `#3A6E68` | 辅助操作 |

### 状态灯

| Token | 值 | 语义 |
|---|---|---|
| `--status-up` | `#4ADE80` | UP / 正常 |
| `--status-degraded` | `#F5B342` | DEGRADED / 降级(限流中等) |
| `--status-down` | `#E5484D` | DOWN / 异常 |
| `--status-disabled` | `#6B6B6B` | DISABLED / 禁用 |
| `--status-purge` | `#FF3B30` | **仅 purge 全屏模态用**, 真红 |

### 方言色(action_template.accessType)

| accessType | Token | 视觉 |
|---|---|---|
| POSTGRES | `--dialect-pg` `#4ADE80` | 绿 (与 status-up 同色, 表示首选) |
| MYSQL | `--dialect-mysql` `#F5B342` | 橙 |
| ORACLE | `--dialect-oracle` `#C8421A` | 锈红 |
| SQLSERVER | `--dialect-sqlsrv` `#6FA8F5` | 蓝 |
| API | `--dialect-api` `#B888F5` | 紫 |

## 字体

| Token | 字体栈 | 用途 |
|---|---|---|
| `--font-display` | Fraunces / Noto Serif SC / Noto Serif JP | h1 / h2 大标题 |
| `--font-body` | IBM Plex Sans / Noto Sans SC / Noto Sans JP | 默认正文 |
| `--font-mono` | JetBrains Mono / Sarasa Mono SC | 等宽: ID / SQL / 数字 / 时间戳 / metric key |

**字号(方案 B)**:
- `--fs-body 14px / line-height 1.55 / letter-spacing 0.005em` (正文)
- `--fs-small 12px` (table cell, 副标题)
- `--fs-xsmall 11px` (label, hint)
- `--fs-tiny 10px` (pill, dialect-pill)
- `--fs-h1 28px`, `--fs-h2 22px`, `--fs-num-lg 32px` (大数字)

## 间距

8px 基线:
`--s-1 4` / `--s-2 8` / `--s-3 12` / `--s-4 16` / `--s-5 24` / `--s-6 32` / `--s-7 48` / `--s-8 64`

## 圆角

全局 `--r-sm 2px`(机械感), 个别需要 friendlier 的用 `--r-md 4px` `--r-lg 6px`(modal)。

## 阴影

**几乎不用**, 暗主题用 1px border + 内发光替代:
- 一级 border: `1px solid var(--line-strong)`
- 软分隔: `1px solid var(--line-soft)` (透明度 0.045)
- 蓝图栅格: `var(--line-grid)` (透明度 0.025), **仅卡片内 `.card--blueprint` 用**

例外:
- modal 用 `box-shadow: 0 0 60px rgba(255,59,48,0.25)` 营造紧迫感(仅 purge)
- toast 用 `box-shadow: 0 4px 24px rgba(0,0,0,0.4)`

## 圈点(签名细节)

> 全后台统一签名:**每个表格行/卡片左侧有 4px 状态色条 + 一个等宽 ID 列**。
> 这个签名让整套界面像机械工单, 不是 SaaS dashboard。

```css
.row { position: relative; }
.row__bar {
  position: absolute; left: 0; top: 0; bottom: 0;
  width: 3px;
  transition: width 120ms;
}
.row:hover .row__bar { width: 5px; }
.row--up       .row__bar { background: var(--status-up); }
.row--degraded .row__bar { background: var(--status-degraded); }
.row--down     .row__bar { background: var(--status-down); }
.row--disabled .row__bar { background: var(--status-disabled); }
.row--premium  .row__bar { background: var(--accent); }
```

## 动效

极克制:
- 表格行 hover: 色条 3→5px (120ms)
- 状态灯: UP **静止**, DEGRADED 2 秒柔脉冲, DOWN 1.2 秒硬脉冲 + 扩散环
- Purge modal: 600ms cubic-bezier(0.16, 1, 0.3, 1) 下落
- Toast: 200ms ease-out 从右侧滑入

**不要做**:
- 卡片悬浮 lift / 阴影展开
- 渐变背景动画
- 长按钮主色脉冲

## 密度

| 模式 | --row-h | 用户场景 |
|---|---|---|
| `compact` | 30px | 长列表浏览 / 大屏 |
| `standard` (默认) | 36px | 日常运维 |
| `comfort` | 44px | 需要长时间盯着读 / 笔电小屏 |

## 主题切换原则

- 亮主题**不是纯白**: `--bg-base #F5F2EC` 米白, 减少长时间阅读疲劳
- 切换不影响布局, 仅 token 值变化
- 状态灯 / 方言色 / accent 在两个主题下保持一致(色相不变, 必要时仅微调亮度)
