/**
 * UI store · 主题 / 密度 / 语言
 *
 * 持久化到 localStorage, 启动时 main.ts 读出来应用到 documentElement 属性
 */
import { defineStore } from 'pinia';
import { ref } from 'vue';
import { setLang as setI18nLang, getLang, type SupportedLang } from '@shared/i18n';

export type Theme = 'dark' | 'light';
export type Density = 'compact' | 'standard' | 'comfort';

const KEY_THEME   = 'ec.theme';
const KEY_DENSITY = 'ec.density';

export const useUiStore = defineStore('ui', () => {
  const theme   = ref<Theme>((localStorage.getItem(KEY_THEME) as Theme) || 'dark');
  const density = ref<Density>((localStorage.getItem(KEY_DENSITY) as Density) || 'standard');
  const lang    = ref<SupportedLang>(getLang());

  function applyToDom(): void {
    document.documentElement.setAttribute('data-theme', theme.value);
    document.documentElement.setAttribute('data-density', density.value);
  }

  function setTheme(v: Theme): void {
    theme.value = v;
    localStorage.setItem(KEY_THEME, v);
    applyToDom();
  }

  function toggleTheme(): void {
    setTheme(theme.value === 'dark' ? 'light' : 'dark');
  }

  function setDensity(v: Density): void {
    density.value = v;
    localStorage.setItem(KEY_DENSITY, v);
    applyToDom();
  }

  function cycleDensity(): void {
    const order: Density[] = ['compact', 'standard', 'comfort'];
    const cur = order.indexOf(density.value);
    const nextIdx = (cur + 1) % order.length;
    setDensity(order[nextIdx] as Density);
  }

  function setLang(v: SupportedLang): void {
    lang.value = v;
    setI18nLang(v);
  }

  return { theme, density, lang, applyToDom, setTheme, toggleTheme, setDensity, cycleDensity, setLang };
});
