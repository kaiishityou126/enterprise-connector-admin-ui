/**
 * 路由守卫
 *
 * 1. requireAuth → 检查 X-API-Key 存在, 否则跳 /login
 * 2. afterEach → 同步 document.title (i18n)
 */
import type { Router } from 'vue-router';
import { useAuthStore } from '@shared/stores/auth';
import { i18n } from '@shared/i18n';

export function installGuards(router: Router): void {
  router.beforeEach(to => {
    const auth = useAuthStore();
    if (to.meta.requireAuth && !auth.isAuthed) {
      return { name: 'login', query: { redirect: to.fullPath } };
    }
    return true;
  });

  router.afterEach(to => {
    const key = (to.meta.titleKey as string) || 'nav.overview';
    const localized = i18n.global.t(key);
    document.title = `EC · ${localized}`;
  });
}
