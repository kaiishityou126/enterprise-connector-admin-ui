/**
 * usePolling · 周期轮询封装 (用于 health / tasks 等需要刷新的页面)
 *
 * 用法:
 *   const { data, start, stop } = usePolling(() => healthApi.readiness(), 5_000);
 *   onMounted(start);
 *   onBeforeUnmount(stop);
 */
import { shallowRef, ref, onBeforeUnmount } from 'vue';

export function usePolling<T>(fetcher: () => Promise<T>, intervalMs: number) {
  // shallowRef 避免 ref<T> 在 T 含函数/复杂对象时被深 reactive 化
  const data    = shallowRef<T | null>(null);
  const error   = shallowRef<unknown>(null);
  const loading = ref(false);
  let timer: number | null = null;

  async function tick(): Promise<void> {
    loading.value = true;
    try {
      data.value = await fetcher();
      error.value = null;
    } catch (e) {
      error.value = e;
    } finally {
      loading.value = false;
    }
  }

  function start(): void {
    if (timer != null) return;
    void tick();
    timer = window.setInterval(tick, intervalMs);
  }

  function stop(): void {
    if (timer != null) {
      clearInterval(timer);
      timer = null;
    }
  }

  onBeforeUnmount(stop);

  return { data, error, loading, start, stop, refresh: tick };
}
