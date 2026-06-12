import { createApp } from 'vue';
import { createPinia } from 'pinia';
import { VueQueryPlugin } from '@tanstack/vue-query';
import ElementPlus from 'element-plus';

import App from './App.vue';
import { router } from '@shared/router';
import { i18n } from '@shared/i18n';
import { useAuthStore } from '@shared/stores/auth';
import { useUiStore } from '@shared/stores/ui';
import { useTraceStore } from '@shared/stores/trace';
import { bindHttpInterceptors } from '@shared/http/client';

// 样式 (顺序: tokens → element-plus → 覆盖)
import '@shared/styles/tokens.css';
import 'element-plus/dist/index.css';

const app = createApp(App);

app.use(createPinia());
app.use(router);
app.use(i18n);
app.use(VueQueryPlugin);
app.use(ElementPlus);

// 启动时把 UI 设置应用到 DOM
useUiStore().applyToDom();

// 解开 http <-> store 循环依赖 (在 pinia 就绪后绑定)
bindHttpInterceptors({
  getApiKey: () => useAuthStore().apiKey,
  onTraceId: (tid) => useTraceStore().set(tid),
});

app.mount('#app');
