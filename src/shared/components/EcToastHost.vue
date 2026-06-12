<script setup lang="ts">
/**
 * EcToastHost · 右下角 toast 队列渲染
 *
 * 订阅 toastStore.items, 每个 toast 自动按 ttlMs 过期 (由 store 处理)。
 * 这里只负责渲染 + 进入动画 + 关闭按钮。
 */
import { useToastStore, type ToastKind } from '@shared/stores/toast';

const store = useToastStore();

function barClass(kind: ToastKind): string {
  return 'bar--' + kind;
}
</script>

<template>
  <Teleport to="body">
    <TransitionGroup tag="div" name="toast" class="toast-host" aria-live="polite" aria-atomic="true">
      <div
        v-for="item in store.items"
        :key="item.id"
        class="toast"
        :class="barClass(item.kind)"
        @click="store.dismiss(item.id)"
      >
        <span class="toast__bar" />
        <span class="toast__text mono">{{ item.text }}</span>
      </div>
    </TransitionGroup>
  </Teleport>
</template>

<style scoped>
.toast-host {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 1500;
  display: flex;
  flex-direction: column;
  gap: var(--s-2);
  pointer-events: none;
  max-width: 420px;
}
.toast {
  position: relative;
  pointer-events: auto;
  padding: 8px 12px 8px 16px;
  background: var(--bg-elev-2);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  color: var(--fg-primary);
  font-size: var(--fs-xsmall);
  box-shadow: 0 4px 24px rgba(0, 0, 0, 0.4);
  cursor: pointer;
  overflow: hidden;
}
.toast__bar {
  position: absolute;
  left: 0; top: 0; bottom: 0;
  width: 3px;
}
.toast__text {
  display: block;
  word-break: break-word;
  line-height: 1.5;
}
.bar--ok    .toast__bar { background: var(--status-up); }
.bar--warn  .toast__bar { background: var(--status-degraded); }
.bar--error .toast__bar { background: var(--status-down); }
.bar--info  .toast__bar { background: var(--accent); }

/* 动画 */
.toast-enter-active { transition: all 200ms ease-out; }
.toast-leave-active { transition: all 200ms ease-in; }
.toast-enter-from   { transform: translateX(12px); opacity: 0; }
.toast-leave-to     { transform: translateX(12px); opacity: 0; }
.toast-move         { transition: transform 200ms; }
</style>
