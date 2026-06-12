/**
 * 路由集中表
 *
 * 新增页面 = 改这个文件 + 在 views/ 下加 .vue, 不要在别处定义路由。
 * meta.titleKey 是 i18n key, 在 router/guards.ts 的 afterEach 里同步到 document.title。
 * meta.requireAuth 表示需要 X-API-Key, 走 router/guards.ts 守卫。
 */
import type { RouteRecordRaw } from 'vue-router';

export const routes: RouteRecordRaw[] = [
  { path: '/',          redirect: '/overview' },

  {
    path: '/login',
    name: 'login',
    component: () => import('@views/login/Login.vue'),
    meta: { titleKey: 'nav.overview', requireAuth: false },
  },

  {
    path: '/overview',
    name: 'overview',
    component: () => import('@views/overview/Overview.vue'),
    meta: { titleKey: 'nav.overview', requireAuth: true },
  },

  {
    path: '/tenants',
    name: 'tenants',
    component: () => import('@views/tenants/TenantsIndex.vue'),
    meta: { titleKey: 'nav.tenants', requireAuth: true },
  },

  {
    path: '/datasources',
    name: 'datasources',
    component: () => import('@views/datasources/DatasourcesIndex.vue'),
    meta: { titleKey: 'nav.datasources', requireAuth: true },
  },

  {
    path: '/templates',
    name: 'templates',
    component: () => import('@views/templates/TemplatesIndex.vue'),
    meta: { titleKey: 'nav.templates', requireAuth: true },
  },

  {
    path: '/action-configs',
    name: 'actionConfigs',
    component: () => import('@views/action-configs/ActionConfigsIndex.vue'),
    meta: { titleKey: 'nav.actionConfigs', requireAuth: true },
  },

  {
    path: '/dict',
    name: 'dict',
    component: () => import('@views/dict/DictIndex.vue'),
    meta: { titleKey: 'nav.dict', requireAuth: true },
  },

  {
    path: '/tasks',
    name: 'tasks',
    component: () => import('@views/tasks/TasksIndex.vue'),
    meta: { titleKey: 'nav.tasks', requireAuth: true },
  },

  {
    path: '/danger-zone',
    name: 'danger',
    component: () => import('@views/danger-zone/DangerZoneIndex.vue'),
    meta: { titleKey: 'nav.danger', requireAuth: true },
  },

  {
    path: '/:pathMatch(.*)*',
    name: 'not-found',
    component: () => import('@views/_misc/NotFound.vue'),
    meta: { titleKey: 'nav.overview', requireAuth: false },
  },
];
