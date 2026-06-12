<script setup lang="ts">
/**
 * SideNav · 左侧导航
 */
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();

interface NavItem {
  key: string;           // i18n key
  routeName: string;     // 对应 routes.ts 里的 name
  hint: string;          // 左侧编号 (01-07 / !!)
  danger?: boolean;
}

const items: NavItem[] = [
  { key: 'nav.overview',      routeName: 'overview',      hint: '01' },
  { key: 'nav.tenants',       routeName: 'tenants',       hint: '02' },
  { key: 'nav.datasources',   routeName: 'datasources',   hint: '03' },
  { key: 'nav.templates',     routeName: 'templates',     hint: '04' },
  { key: 'nav.actionConfigs', routeName: 'actionConfigs', hint: '05' },
  { key: 'nav.dict',          routeName: 'dict',          hint: '06' },
  { key: 'nav.tasks',         routeName: 'tasks',         hint: '07' },
];

const dangerItem: NavItem = { key: 'nav.danger', routeName: 'danger', hint: '!!', danger: true };

function go(item: NavItem): void {
  if (route.name !== item.routeName) {
    router.push({ name: item.routeName });
  }
}
</script>

<template>
  <aside class="sidenav">
    <ul class="nav">
      <li
        v-for="item in items"
        :key="item.routeName"
        class="nav__item"
        :class="{ 'is-active': route.name === item.routeName }"
        @click="go(item)"
      >
        <span class="nav__hint mono">{{ item.hint }}</span>
        <span class="nav__label">{{ t(item.key) }}</span>
      </li>

      <li class="nav__divider" aria-hidden="true" />

      <li
        class="nav__item nav__item--danger"
        :class="{ 'is-active': route.name === dangerItem.routeName }"
        @click="go(dangerItem)"
      >
        <span class="nav__hint mono">{{ dangerItem.hint }}</span>
        <span class="nav__label">{{ t(dangerItem.key) }}</span>
      </li>
    </ul>

    <div class="sidenav__foot mono">
      <div class="sidenav__line">api  /admin</div>
      <div class="sidenav__line">mcp  /mcp</div>
      <div class="sidenav__line sidenav__line--up">● {{ t('topbar.connected') }}</div>
    </div>
  </aside>
</template>

<style scoped>
.sidenav {
  border-right: 1px solid var(--line-strong);
  background: linear-gradient(180deg, var(--bg-base), transparent 80%);
  padding: var(--s-5) 0 var(--s-4);
  display: flex; flex-direction: column; justify-content: space-between;
  position: sticky; top: var(--top-h); align-self: start;
  height: calc(100vh - var(--top-h));
  width: var(--side-w);
}

.nav { display: flex; flex-direction: column; gap: 2px; padding: 0 var(--s-3); }

.nav__item {
  display: grid;
  grid-template-columns: 28px 1fr;
  align-items: center; gap: var(--s-2);
  padding: 8px var(--s-3);
  color: var(--fg-secondary);
  font-size: var(--fs-small);
  letter-spacing: 0.08em;
  border-left: 2px solid transparent;
  cursor: pointer;
  transition: all 120ms;
  user-select: none;
}
.nav__item:hover { background: var(--bg-elev-1); color: var(--fg-primary); }
.nav__item.is-active {
  background: var(--bg-elev-1);
  color: var(--fg-primary);
  border-left-color: var(--accent);
}
.nav__hint { color: var(--fg-disabled); font-size: var(--fs-tiny); }
.nav__label { font-weight: 500; text-transform: uppercase; }
.nav__divider { height: 1px; background: var(--line-strong); margin: var(--s-3) var(--s-3); list-style: none; }
.nav__item--danger { color: var(--fg-muted); }
.nav__item--danger .nav__hint { color: var(--status-purge); }
.nav__item--danger:hover { color: var(--status-purge); border-left-color: var(--status-purge); }
.nav__item--danger.is-active {
  color: var(--status-purge);
  border-left-color: var(--status-purge);
}

.sidenav__foot {
  padding: 0 var(--s-5);
  color: var(--fg-muted);
  font-size: var(--fs-xsmall);
  line-height: 1.7;
}
.sidenav__line--up { color: var(--status-up); }
</style>
