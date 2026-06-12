<script setup lang="ts">
/**
 * AppLayout · 主骨架 (topbar + sidenav + main)
 * 由 App.vue 在非 login 路由下套上
 */
import TopBar from './TopBar.vue';
import SideNav from './SideNav.vue';
import EcPurgeModal from '@shared/components/EcPurgeModal.vue';
import EcToastHost from '@shared/components/EcToastHost.vue';
</script>

<template>
  <div class="layout">
    <TopBar />
    <div class="layout__body">
      <SideNav />
      <main class="layout__main">
        <slot />
      </main>
    </div>
    <!-- 全局共通: purge modal + toast host -->
    <EcPurgeModal />
    <EcToastHost />
  </div>
</template>

<style scoped>
.layout {
  display: flex;
  flex-direction: column;
  min-height: 100vh;
}
.layout__body {
  display: grid;
  grid-template-columns: var(--side-w) 1fr;
  flex: 1;
  min-height: 0;
}
.layout__main {
  min-width: 0;
  min-height: calc(100vh - var(--top-h));
}
</style>
