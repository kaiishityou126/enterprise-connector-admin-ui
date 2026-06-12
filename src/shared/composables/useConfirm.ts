/**
 * useConfirm · 通用 confirm dialog
 *
 * 用法:
 *   const confirm = useConfirm();
 *   if (await confirm({ title: '禁用租户?', message: 'T-7F2A 将被软删' })) {
 *     await tenantsApi.softDelete(id);
 *   }
 *
 * 这是【非破坏性】操作的兜底确认。
 * 破坏性操作(物理删 / purge)请用 usePurge() — 它强制要求手输 ID + X-Purge-Api-Key + 倒计时。
 */
import { ElMessageBox } from 'element-plus';

export interface ConfirmOpts {
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  /** danger 的视觉(红色按钮) 但不强制输入 ID, 用于 disable/revoke 这种"可恢复"操作 */
  danger?: boolean;
}

export function useConfirm() {
  return async function confirm(opts: ConfirmOpts): Promise<boolean> {
    try {
      await ElMessageBox.confirm(opts.message, opts.title, {
        confirmButtonText: opts.confirmText ?? '确认',
        cancelButtonText: opts.cancelText ?? '取消',
        type: opts.danger ? 'warning' : 'info',
        confirmButtonClass: opts.danger ? 'el-button--danger' : '',
      });
      return true;
    } catch {
      return false;
    }
  };
}
