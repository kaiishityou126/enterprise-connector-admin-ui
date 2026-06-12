<script setup lang="ts">
/**
 * Login · 仅 X-API-Key 输入
 *
 * 本期 MVP 用 Admin Key 直登 (没有真实账号体系)。
 * 提交后存 auth store (持久化 localStorage), 跳转 redirect 或 /overview。
 *
 * 安全注意: X-API-Key 存在 localStorage 仅适合内部网管理后台, 不要在公网部署。
 *           公网部署需改成 httpOnly cookie + 真实账号体系。
 */
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@shared/stores/auth';

const route  = useRoute();
const router = useRouter();
const auth   = useAuthStore();

const key = ref('');

function submit(): void {
  if (!key.value) return;
  auth.setApiKey(key.value);
  const redirect = (route.query.redirect as string) || '/overview';
  router.replace(redirect);
}
</script>

<template>
  <main class="login">
    <div class="card">
      <h1>EC · Admin Login</h1>
      <p class="mono hint">paste X-API-Key to continue</p>
      <input
        v-model="key"
        type="password"
        class="input mono"
        autocomplete="off"
        spellcheck="false"
        @keydown.enter="submit"
      />
      <button class="btn-primary" @click="submit">authenticate</button>
    </div>
  </main>
</template>

<style scoped>
.login {
  min-height: 100vh;
  display: flex; align-items: center; justify-content: center;
  background: var(--bg-base);
}
.card {
  width: 360px;
  padding: var(--s-6);
  background: var(--bg-elev-1);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
}
h1 {
  font-family: var(--font-display);
  font-size: var(--fs-h2);
  margin-bottom: var(--s-4);
}
.hint { color: var(--fg-muted); font-size: var(--fs-xsmall); margin-bottom: var(--s-3); }
.input {
  width: 100%; height: 32px;
  padding: 0 var(--s-3);
  background: var(--bg-base);
  border: 1px solid var(--line-strong);
  border-radius: var(--r-sm);
  color: var(--fg-primary);
  font-size: var(--fs-small);
  margin-bottom: var(--s-3);
}
.input:focus { outline: none; border-color: var(--accent); }
.btn-primary {
  width: 100%; height: 32px;
  background: var(--accent); color: #fff;
  border: 0; border-radius: var(--r-sm);
  font-family: var(--font-mono); font-size: var(--fs-xsmall);
  letter-spacing: 0.1em; text-transform: uppercase;
  cursor: pointer;
}
.btn-primary:hover { background: var(--accent-hover); }
</style>
