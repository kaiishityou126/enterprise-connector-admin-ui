/**
 * Auth store · X-API-Key 持久化在 localStorage
 *
 * 注意: X-Purge-Api-Key 【不】进 store, 仅在 modal 组件局部 ref 里 per-call 使用。
 *       见 shared/components/EcPurgeModal.vue + shared/composables/usePurge.ts
 */
import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

const STORAGE_KEY = 'ec.apiKey';

export const useAuthStore = defineStore('auth', () => {
  const apiKey = ref<string | null>(localStorage.getItem(STORAGE_KEY));

  const isAuthed = computed(() => !!apiKey.value);

  function setApiKey(key: string): void {
    apiKey.value = key;
    localStorage.setItem(STORAGE_KEY, key);
  }

  function clear(): void {
    apiKey.value = null;
    localStorage.removeItem(STORAGE_KEY);
  }

  return { apiKey, isAuthed, setApiKey, clear };
});
