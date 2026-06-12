/**
 * usePurge · 物理删除 (purge) 仪式入口
 *
 * 业务层用法:
 *   const purge = usePurge();
 *   await purge({
 *     title: '物理删除租户',
 *     subject: 'T-7F2A · 上海蓝鲸贸易',
 *     expectedId: 'T-7F2A',
 *     cascade: [
 *       { count: 3,  label: 'datasources (tenant_datasource)' },
 *       { count: 8,  label: 'action grants (tenant_action_config)' },
 *       { count: 24, label: 'async tasks RETAINED (audit evidence)' },
 *     ],
 *     execute: (purgeKey) => tenantsApi.purge('T-7F2A', { purgeKey }),
 *   });
 *
 * 这个 composable 由 <EcPurgeModal /> 配合实现。modal 强制:
 *   1. 手输 expectedId 完全匹配
 *   2. 输入 X-Purge-Api-Key (>= 8 字符)
 *   3. 2 秒倒计时才能点确认
 * 关闭 modal 时立即清零两个输入框, 不进 store/localStorage。
 *
 * NOTE: 这里只暴露 hook 签名, modal 渲染逻辑在 EcPurgeModal.vue;
 *       两者通过模块内一个 EventTarget 通信 — 见 usePurgeBus.ts (下一步实现)。
 */

export interface PurgeCascadeItem {
  count: number | string;
  label: string;
}

export interface PurgeRequest {
  /** modal 标题, 已 i18n */
  title: string;
  /** 操作对象描述 (mono 字体显示), 如 'T-7F2A · 上海蓝鲸贸易' */
  subject: string;
  /** 需手输匹配的字符串 */
  expectedId: string;
  /** 级联清理清单 */
  cascade: PurgeCascadeItem[];
  /**
   * 实际执行函数, 接收用户填写的 X-Purge-Api-Key, 返回 promise
   * 业务方应在此调 api.xxx.purge(id, { purgeKey })
   */
  execute: (purgeKey: string) => Promise<void>;
}

/**
 * 触发 purge 流程。
 * 返回 Promise<boolean>: true = 已执行成功, false = 用户取消或失败
 */
export function usePurge(): (req: PurgeRequest) => Promise<boolean> {
  return (req: PurgeRequest) => {
    return new Promise(resolve => {
      // 通过全局事件触发 modal (modal 注册在 App.vue 顶层一次)
      window.dispatchEvent(
        new CustomEvent('ec:purge:open', {
          detail: { req, resolve },
        }),
      );
    });
  };
}
