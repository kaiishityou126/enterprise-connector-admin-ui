/**
 * i18n 共通入口
 *
 * 使用方式 (views 层):
 *   import { useI18n } from 'vue-i18n';
 *   const { t } = useI18n();
 *   t('common.confirm'); // "确认" / "確認" / "Confirm"
 *
 * 新增页面专属字典 (views/xxx/locales/zh.ts):
 *   import { registerLocale } from '@shared/i18n';
 *   registerLocale('tenants', { zh: {...}, ja: {...}, en: {...} });
 *   // 之后 t('tenants.list.title') 即可用
 */
import { createI18n } from 'vue-i18n';
import zh from './zh';
import ja from './ja';
import en from './en';

export type SupportedLang = 'zh' | 'ja' | 'en';

const STORAGE_KEY = 'ec.lang';

function detectLang(): SupportedLang {
  const stored = localStorage.getItem(STORAGE_KEY) as SupportedLang | null;
  if (stored && ['zh', 'ja', 'en'].includes(stored)) return stored;
  const l = (navigator.language || 'en').toLowerCase();
  if (l.startsWith('zh')) return 'zh';
  if (l.startsWith('ja')) return 'ja';
  return 'en';
}

export const i18n = createI18n({
  legacy: false,
  globalInjection: true,
  locale: detectLang(),
  fallbackLocale: 'en',
  messages: { zh, ja, en },
  missingWarn: false,
  fallbackWarn: false,
});

export function setLang(lang: SupportedLang): void {
  i18n.global.locale.value = lang;
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.setAttribute(
    'lang',
    lang === 'zh' ? 'zh-CN' : lang === 'ja' ? 'ja-JP' : 'en',
  );
}

export function getLang(): SupportedLang {
  return i18n.global.locale.value as SupportedLang;
}

/**
 * 注册页面专属字典 (在 view 的 setup 顶层调一次即可)
 *
 * @param namespace - 命名空间, 如 'tenants' / 'templates', 防止 key 冲突
 * @param messages - 三语字典 { zh, ja, en }, 每个值是嵌套对象
 */
export function registerLocale(
  namespace: string,
  messages: Record<SupportedLang, Record<string, unknown>>,
): void {
  (['zh', 'ja', 'en'] as const).forEach(lang => {
    i18n.global.mergeLocaleMessage(lang, { [namespace]: messages[lang] });
  });
}
