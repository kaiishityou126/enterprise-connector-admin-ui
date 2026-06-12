<script setup lang="ts">
import { useRouter } from 'vue-router';
const router = useRouter();
</script>

<template>
  <main class="nf">
    <h1>404</h1>
    <p class="mono">route not registered in shared/router/routes.ts</p>
    <button @click="router.replace('/overview')">→ /overview</button>
  </main>
</template>

<style scoped>
.nf {
  min-height: calc(100vh - 56px);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: var(--s-3);
  color: var(--fg-muted);
}
.nf h1 { font-family: var(--font-display); font-size: 64px; color: var(--fg-primary); }
.nf p  { font-family: var(--font-mono); font-size: var(--fs-xsmall); }
.nf button {
  background: transparent; color: var(--accent);
  border: 1px solid var(--accent); padding: 6px 14px;
  border-radius: var(--r-sm); font-family: var(--font-mono); cursor: pointer;
}
</style>
