<script setup lang="ts">
/**
 * Breadcrumb · 跟随路由变化的面包屑
 *
 * 默认行为: EC ▸ <route.meta.titleKey 翻译后>
 * 视图想加更细的层级 (比如 TENANTS ▸ T-7F2A ▸ ACTIONS ▸ order.query · PG),
 * 直接在自己的 view 里 provide('breadcrumb-extra', ...) 给一段, 由 Breadcrumb 拼到末尾。
 * 这一层先做 minimal 版, 等 Tenants view 真要面包屑时再扩展。
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute } from 'vue-router';

const route = useRoute();
const { t } = useI18n();

const segments = computed(() => {
  const key = (route.meta.titleKey as string) || 'nav.overview';
  return [
    { text: 'EC', muted: true },
    { text: t(key), muted: false },
  ];
});
</script>

<template>
  <nav class="breadcrumb">
    <template v-for="(seg, i) in segments" :key="i">
      <span class="crumb" :class="{ 'crumb--muted': seg.muted }">{{ seg.text }}</span>
      <span v-if="i < segments.length - 1" class="crumb__sep">▸</span>
    </template>
  </nav>
</template>

<style scoped>
.breadcrumb {
  display: flex; align-items: center; gap: var(--s-2);
  font-family: var(--font-mono);
  font-size: var(--fs-small);
  letter-spacing: 0.04em;
}
.crumb { color: var(--fg-primary); }
.crumb--muted { color: var(--fg-muted); }
.crumb__sep { color: var(--fg-disabled); }
</style>
