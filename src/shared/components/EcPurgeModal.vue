<script setup lang="ts">
/**
 * EcPurgeModal · 物理删除仪式
 *
 * 由 AppLayout 全局挂载一份, 监听 window 上的 'ec:purge:open' 事件。
 * 业务层通过 usePurge() composable 派发事件, 这里 resolve 结果 (true=已执行成功, false=取消/失败)。
 *
 * 仪式约束:
 *   1. 全屏红色蒙版 + 4 个 L 形角标 + 2px 红框
 *   2. 必须手输 expectedId 完全匹配
 *   3. 必须输入 X-Purge-Api-Key (>= 8 字符)
 *   4. 必须等 2 秒倒计时
 *   关闭时立即清零两个输入框, X-Purge-Api-Key 不进任何 store/localStorage
 */
import { ref, computed, onMounted, onBeforeUnmount, watch, nextTick } from 'vue';
import { useI18n } from 'vue-i18n';
import type { PurgeRequest } from '@shared/composables/usePurge';
import { useToast } from '@shared/composables/useToast';
import { firstDiffPos } from '@shared/utils/tenantId';

const { t } = useI18n();
const toast = useToast();

const open = ref(false);
const req = ref<PurgeRequest | null>(null);
const resolver = ref<((v: boolean) => void) | null>(null);

const typedId = ref('');
const purgeKey = ref('');
const secondsLeft = ref(2);
const inFlight = ref(false);

const idInputRef = ref<HTMLInputElement | null>(null);

let timer: number | null = null;

const idOk     = computed(() => req.value !== null && typedId.value.trim() === req.value.expectedId);
const keyOk    = computed(() => purgeKey.value.length >= 8);
const timeOk   = computed(() => secondsLeft.value <= 0);
const canSubmit = computed(() => idOk.value && keyOk.value && timeOk.value && !inFlight.value);

const diffMsg = computed(() => {
  if (!req.value) return '';
  const v = typedId.value;
  if (!v) return `${t('purge.expected')} ${req.value.expectedId}`;
  if (v === req.value.expectedId) return t('purge.match');
  return `${t('purge.expected')} ${req.value.expectedId} · ${t('purge.mismatch', { n: firstDiffPos(v, req.value.expectedId) })}`;
});

const diffClass = computed(() => {
  if (!typedId.value) return 'diff--muted';
  return idOk.value ? 'diff--ok' : 'diff--err';
});

const btnLabel = computed(() => {
  if (inFlight.value) return t('purge.btnInProgress');
  if (!timeOk.value)  return `${t('purge.btnCountdown')} ${secondsLeft.value}s`;
  return t('purge.btnConfirm');
});

function clearTimer(): void {
  if (timer != null) {
    window.clearInterval(timer);
    timer = null;
  }
}

function reset(): void {
  typedId.value = '';
  purgeKey.value = '';
  secondsLeft.value = 2;
  inFlight.value = false;
  clearTimer();
}

function startCountdown(): void {
  clearTimer();
  secondsLeft.value = 2;
  timer = window.setInterval(() => {
    secondsLeft.value -= 1;
    if (secondsLeft.value <= 0) clearTimer();
  }, 1000);
}

function onOpen(e: Event): void {
  const detail = (e as CustomEvent<{ req: PurgeRequest; resolve: (v: boolean) => void }>).detail;
  if (!detail) return;
  req.value = detail.req;
  resolver.value = detail.resolve;
  reset();
  open.value = true;
  startCountdown();
  document.body.style.overflow = 'hidden';
  void nextTick(() => idInputRef.value?.focus());
}

function close(resolved: boolean): void {
  open.value = false;
  document.body.style.overflow = '';
  resolver.value?.(resolved);
  resolver.value = null;
  req.value = null;
  reset();
}

async function onConfirm(): Promise<void> {
  if (!canSubmit.value || !req.value) return;
  inFlight.value = true;
  try {
    await req.value.execute(purgeKey.value);
    toast.ok(t('purge.ok'));
    close(true);
  } catch (err) {
    toast.fromError(err);
    inFlight.value = false; // 失败保留 modal, 让用户重试 (但 key 要重输 -- 这里清空)
    purgeKey.value = '';
  }
}

function onKey(e: KeyboardEvent): void {
  if (!open.value) return;
  if (e.key === 'Escape') close(false);
}

onMounted(() => {
  window.addEventListener('ec:purge:open', onOpen as EventListener);
  window.addEventListener('keydown', onKey);
});

onBeforeUnmount(() => {
  window.removeEventListener('ec:purge:open', onOpen as EventListener);
  window.removeEventListener('keydown', onKey);
  clearTimer();
  document.body.style.overflow = '';
});

// 关闭瞬间清空 (双保险)
watch(open, v => { if (!v) reset(); });
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="purge" role="dialog" aria-modal="true">
      <div class="purge__bg" @click="close(false)" />
      <div class="purge__noise" />

      <div class="purge__dialog" role="document">
        <span class="corner corner--tl" />
        <span class="corner corner--tr" />
        <span class="corner corner--bl" />
        <span class="corner corner--br" />

        <div class="purge__head">
          <span class="purge__warn mono">{{ t('purge.warn') }}</span>
          <h2 class="purge__title">{{ req?.title }}</h2>
          <div class="purge__subject mono">{{ req?.subject }}</div>
        </div>

        <div class="purge__section">
          <div class="purge__label mono">{{ t('purge.cascade') }}</div>
          <ul class="purge__list mono">
            <li v-for="(c, i) in req?.cascade ?? []" :key="i">
              ─ <span>{{ c.count }}</span> {{ c.label }}
            </li>
          </ul>
        </div>

        <div class="purge__section">
          <label class="purge__label mono" for="purgeId">{{ t('purge.typeIdLabel') }}</label>
          <input
            id="purgeId"
            ref="idInputRef"
            v-model="typedId"
            class="input input--purge mono"
            :placeholder="req?.expectedId ?? ''"
            autocomplete="off"
            spellcheck="false"
          />
          <div class="purge__diff mono" :class="diffClass">{{ diffMsg }}</div>
        </div>

        <div class="purge__section">
          <label class="purge__label mono" for="purgeKey">
            {{ t('purge.keyLabel') }}
            <span class="purge__hint">{{ t('purge.keyHint') }}</span>:
          </label>
          <input
            id="purgeKey"
            v-model="purgeKey"
            class="input input--purge mono"
            type="password"
            autocomplete="new-password"
          />
        </div>

        <div class="purge__foot">
          <button class="btn btn--ghost" @click="close(false)">
            {{ t('common.cancel') }}
          </button>
          <button class="btn btn--purge" :disabled="!canSubmit" @click="onConfirm">
            {{ btnLabel }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.purge {
  position: fixed; inset: 0;
  z-index: 1000;
  display: flex; align-items: center; justify-content: center;
}

.purge__bg {
  position: absolute; inset: 0;
  background:
    radial-gradient(circle at 50% 50%, rgba(255, 59, 48, 0.08), transparent 60%),
    var(--bg-overlay);
  backdrop-filter: blur(2px);
}
.purge__noise {
  position: absolute; inset: 0;
  opacity: 0.5;
  pointer-events: none;
  background-image:
    repeating-linear-gradient(0deg, rgba(255, 59, 48, 0.025) 0 2px, transparent 2px 4px),
    repeating-linear-gradient(90deg, rgba(255, 59, 48, 0.020) 0 2px, transparent 2px 4px);
}

.purge__dialog {
  position: relative;
  width: 560px;
  max-width: calc(100vw - 48px);
  background: var(--bg-elev-1);
  border: 2px solid var(--status-purge);
  border-radius: var(--r-lg);
  padding: var(--s-6);
  box-shadow: 0 0 60px rgba(255, 59, 48, 0.25);
  animation: drop 600ms cubic-bezier(0.16, 1, 0.3, 1);
}
@keyframes drop {
  from { transform: translateY(-24px) scale(0.98); opacity: 0; }
  to   { transform: none; opacity: 1; }
}

.corner {
  position: absolute; width: 16px; height: 16px;
  border-color: var(--status-purge);
  border-style: solid;
  border-width: 0;
}
.corner--tl { top: -2px; left: -2px;  border-top-width: 2px; border-left-width: 2px; }
.corner--tr { top: -2px; right: -2px; border-top-width: 2px; border-right-width: 2px; }
.corner--bl { bottom: -2px; left: -2px;  border-bottom-width: 2px; border-left-width: 2px; }
.corner--br { bottom: -2px; right: -2px; border-bottom-width: 2px; border-right-width: 2px; }

.purge__head { text-align: left; margin-bottom: var(--s-5); }
.purge__warn {
  display: inline-block;
  font-size: var(--fs-tiny);
  color: var(--status-purge);
  letter-spacing: 0.3em;
  margin-bottom: var(--s-3);
  padding: 2px 8px;
  border: 1px solid var(--status-purge);
  border-radius: var(--r-sm);
}
.purge__title {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  font-weight: 500;
  letter-spacing: 0.04em;
  color: var(--fg-primary);
  text-transform: uppercase;
}
.purge__subject {
  margin-top: var(--s-2);
  color: var(--fg-secondary);
  font-size: var(--fs-small);
}

.purge__section { margin-bottom: var(--s-4); }
.purge__label {
  display: block;
  font-size: var(--fs-tiny);
  color: var(--fg-muted);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  margin-bottom: var(--s-2);
}
.purge__list {
  font-size: var(--fs-small);
  line-height: 1.9;
  color: var(--fg-secondary);
}
.purge__list span {
  color: var(--status-purge); font-weight: 600; padding-right: 6px;
}
.purge__hint { color: var(--fg-muted); font-size: var(--fs-xsmall); }

.purge__diff {
  margin-top: 6px;
  font-size: var(--fs-xsmall);
}
.diff--muted { color: var(--fg-muted); }
.diff--ok    { color: var(--status-up); }
.diff--err   { color: var(--status-purge); }

.input {
  height: 30px;
  padding: 0 var(--s-3);
  background: var(--bg-base);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  width: 100%;
  outline: none;
  transition: border-color 120ms;
}
.input:focus { border-color: var(--accent); }
.input--purge {
  border-color: var(--status-purge);
  background: rgba(255, 59, 48, 0.04);
  letter-spacing: 0.04em;
}

.purge__foot {
  display: flex; justify-content: space-between; align-items: center;
  gap: var(--s-3);
  margin-top: var(--s-5);
  padding-top: var(--s-4);
  border-top: 1px solid var(--line-soft);
}

.btn {
  display: inline-flex; align-items: center; justify-content: center;
  gap: 6px;
  height: 32px;
  padding: 0 var(--s-3);
  font-family: var(--font-body);
  font-size: var(--fs-small);
  font-weight: 500;
  letter-spacing: 0.02em;
  border-radius: var(--r-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--fg-primary);
  cursor: pointer;
  transition: all 120ms;
  white-space: nowrap;
}
.btn--ghost {
  border-color: var(--line-strong);
  color: var(--fg-secondary);
}
.btn--ghost:hover { border-color: var(--accent); color: var(--fg-primary); }
.btn--purge {
  background: var(--status-purge);
  color: #fff;
  border-color: var(--status-purge);
  font-family: var(--font-mono);
  letter-spacing: 0.1em;
  text-transform: uppercase;
}
.btn--purge:hover:not(:disabled) {
  box-shadow: 0 0 16px rgba(255, 59, 48, 0.45);
}
.btn--purge:disabled {
  background: transparent;
  color: var(--status-purge);
  cursor: not-allowed;
  opacity: 0.6;
}
</style>
