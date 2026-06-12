<script setup lang="ts">
/**
 * App 根 · 按路由 meta.requireAuth 决定是否套 AppLayout
 *
 * - requireAuth: true  → 套 layout (顶栏 / 侧栏 / RouterView)
 * - requireAuth: false → 裸 RouterView (login / 404 等)
 */
import { computed } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import AppLayout from '@shared/components/layout/AppLayout.vue';

const route = useRoute();
const withLayout = computed(() => route.meta.requireAuth !== false && route.name !== 'login');
</script>

<template>
  <div id="ec-app">
    <AppLayout v-if="withLayout">
      <RouterView />
    </AppLayout>
    <RouterView v-else />
  </div>
</template>

<style>
#ec-app { min-height: 100vh; }
</style>
