<script setup lang="ts">
/**
 * EcEmpty · 空态占位
 *
 * 虚框 + mono 提示文字, 用于列表/表格无数据时。
 * size:
 *   - sm  小尺寸 (内联用)
 *   - md  默认
 *   - lg  整页空态
 *
 * 用法:
 *   <EcEmpty />                                              (默认 "暂无数据")
 *   <EcEmpty :text="t('common.empty')" />
 *   <EcEmpty size="lg">
 *     <template #action>
 *       <button @click="newTenant">+ 新建租户</button>
 *     </template>
 *   </EcEmpty>
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

const props = withDefaults(defineProps<{
  text?: string;
  size?: 'sm' | 'md' | 'lg';
}>(), {
  size: 'md',
});

const { t } = useI18n();

const displayText = computed(() => props.text ?? t('common.empty'));
</script>

<template>
  <div class="ec-empty" :class="`ec-empty--${size}`">
    <div class="ec-empty__inner">
      <p class="ec-empty__text mono">{{ displayText }}</p>
      <slot name="action" />
    </div>
  </div>
</template>

<style scoped>
.ec-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
}
.ec-empty--sm { padding: var(--s-4); }
.ec-empty--md { padding: var(--s-5) var(--s-6); }
.ec-empty--lg { padding: var(--s-7) var(--s-6); min-height: 320px; }

.ec-empty__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: var(--s-3);
  padding: var(--s-5);
  border: 1px dashed var(--line-strong);
  border-radius: var(--r-sm);
  min-width: 200px;
}
.ec-empty--sm .ec-empty__inner { padding: var(--s-3); min-width: 140px; }

.ec-empty__text {
  color: var(--fg-muted);
  font-size: var(--fs-small);
  margin: 0;
  letter-spacing: 0.04em;
}
</style>
