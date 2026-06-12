<script setup lang="ts">
/**
 * TopBar · 顶部固定栏 (logo + breadcrumb + 右侧工具组)
 */
import { useI18n } from 'vue-i18n';
import { useUiStore } from '@shared/stores/ui';
import { useAuthStore } from '@shared/stores/auth';
import { useRouter } from 'vue-router';
import Breadcrumb from './Breadcrumb.vue';
import LangSwitch from './LangSwitch.vue';
import TraceBadge from './TraceBadge.vue';

const ui = useUiStore();
const auth = useAuthStore();
const router = useRouter();
const { t } = useI18n();

const buildTag = `build-${import.meta.env.VITE_APP_VERSION || 'dev'}`;

function logout(): void {
  auth.clear();
  router.replace('/login');
}
</script>

<template>
  <header class="topbar">
    <div class="topbar__left">
      <a class="logo" href="#/overview">
        <span class="logo__mark">EC</span>
        <span class="logo__bar" />
      </a>
      <Breadcrumb />
    </div>

    <div class="topbar__right">
      <span class="build-tag mono">{{ buildTag }}</span>
      <TraceBadge />
      <LangSwitch />
      <button class="icon-btn" :title="t('topbar.theme')" @click="ui.toggleTheme">◐</button>
      <button class="icon-btn" :title="t('topbar.density')" @click="ui.cycleDensity">≡</button>
      <button class="icon-btn icon-btn--logout" title="logout" @click="logout">⏻</button>
    </div>
  </header>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 50;
  height: var(--top-h);
  display: flex; align-items: center; justify-content: space-between;
  padding: 0 var(--s-5);
  background: var(--bg-base);
  border-bottom: 1px solid var(--line-strong);
}
.topbar__left, .topbar__right { display: flex; align-items: center; gap: var(--s-4); }

.logo {
  text-decoration: none;
  color: var(--fg-primary);
  display: inline-flex; flex-direction: column; gap: 4px;
}
.logo__mark {
  font-family: var(--font-mono);
  font-weight: 600; font-size: 14px;
  letter-spacing: 0.08em;
}
.logo__bar { display: block; width: 22px; height: 2px; background: var(--accent); }

.build-tag {
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  letter-spacing: 0.04em;
}

.icon-btn {
  width: 28px; height: 28px;
  background: transparent;
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  color: var(--fg-secondary);
  cursor: pointer;
  font-size: 14px;
  transition: all 120ms;
}
.icon-btn:hover { border-color: var(--accent); color: var(--accent); }
.icon-btn--logout:hover { border-color: var(--status-down); color: var(--status-down); }
</style>
