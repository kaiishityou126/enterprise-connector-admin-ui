/// <reference types="vitest" />
import { defineConfig, loadEnv } from 'vite';
import vue from '@vitejs/plugin-vue';
import path from 'node:path';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const backend = env.VITE_BACKEND_URL || 'http://localhost:8080';

  return {
    plugins: [vue()],
    resolve: {
      alias: {
        '@':       path.resolve(__dirname, 'src'),
        '@shared': path.resolve(__dirname, 'src/shared'),
        '@views':  path.resolve(__dirname, 'src/views'),
      },
    },
    server: {
      host: '127.0.0.1',
      port: 5173,
      proxy: {
        '/admin':    { target: backend, changeOrigin: true },
        '/health':   { target: backend, changeOrigin: true },
        '/actuator': { target: backend, changeOrigin: true },
        '/mcp':      { target: backend, changeOrigin: true },
        '/internal': { target: backend, changeOrigin: true },
      },
    },
    build: {
      target: 'es2022',
      sourcemap: true,
      rollupOptions: {
        output: {
          manualChunks: {
            'vendor-vue':      ['vue', 'vue-router', 'pinia'],
            'vendor-element':  ['element-plus', '@element-plus/icons-vue'],
            'vendor-monaco':   ['monaco-editor', '@guolao/vue-monaco-editor'],
            'vendor-charts':   ['@unovis/vue', '@unovis/ts'],
            'vendor-i18n':     ['vue-i18n'],
            'vendor-query':    ['@tanstack/vue-query', 'axios'],
          },
        },
      },
    },
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/__test-setup__.ts'],
    },
  };
});
