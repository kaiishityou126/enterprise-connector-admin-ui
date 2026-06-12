import { createRouter, createWebHashHistory } from 'vue-router';
import { routes } from './routes';
import { installGuards } from './guards';

export const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior: () => ({ top: 0 }),
});

installGuards(router);
