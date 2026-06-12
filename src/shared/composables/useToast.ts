/**
 * useToast · 业务层一行调用 toast
 */
import { useToastStore } from '@shared/stores/toast';

export function useToast() {
  const store = useToastStore();

  return {
    ok:    (text: string, ttlMs?: number) => store.push({ kind: 'ok',    text, ttlMs }),
    warn:  (text: string, ttlMs?: number) => store.push({ kind: 'warn',  text, ttlMs }),
    error: (text: string, ttlMs?: number) => store.push({ kind: 'error', text, ttlMs }),
    info:  (text: string, ttlMs?: number) => store.push({ kind: 'info',  text, ttlMs }),

    /** 业务错误兜底: BizError → toast.error(message + traceId) */
    fromError: (err: unknown) => {
      const e = err as { message?: string; code?: string; traceId?: string };
      const msg = e.message || 'Unknown error';
      const tail = e.traceId ? ` · ${e.traceId}` : '';
      store.push({ kind: 'error', text: `[${e.code ?? 'ERR'}] ${msg}${tail}` });
    },
  };
}
