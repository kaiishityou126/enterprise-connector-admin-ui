/**
 * Trace store · 最近一次响应的 traceId
 *
 * 由 http client 响应拦截器写入 (见 shared/http/client.ts bindHttpInterceptors)
 * 顶栏 TraceBadge 组件订阅显示, 点击可复制
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useTraceStore = defineStore('trace', () => {
  const current = ref<string | null>(null);

  function set(tid: string): void {
    current.value = tid;
  }

  return { current, set };
});
