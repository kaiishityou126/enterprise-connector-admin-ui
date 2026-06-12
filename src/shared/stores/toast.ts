/**
 * Toast store · 全局通知队列
 *
 * 业务层调用方式:
 *   const toast = useToastStore();
 *   toast.push({ kind: 'ok', text: '保存成功' });
 *
 * 渲染由 App.vue 的 <EcToastHost /> 监听这个 store, 不在这里管渲染。
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';

export type ToastKind = 'ok' | 'warn' | 'error' | 'info';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  text: string;
  ttlMs: number;
}

let seq = 0;

export const useToastStore = defineStore('toast', () => {
  const items = ref<ToastItem[]>([]);

  function push(opts: { kind?: ToastKind; text: string; ttlMs?: number }): number {
    const id = ++seq;
    const item: ToastItem = {
      id,
      kind: opts.kind ?? 'info',
      text: opts.text,
      ttlMs: opts.ttlMs ?? 2800,
    };
    items.value.push(item);
    setTimeout(() => dismiss(id), item.ttlMs);
    return id;
  }

  function dismiss(id: number): void {
    const i = items.value.findIndex(x => x.id === id);
    if (i >= 0) items.value.splice(i, 1);
  }

  return { items, push, dismiss };
});
