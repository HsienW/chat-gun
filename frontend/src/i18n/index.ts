import { createInstance, type Resource, type i18n as I18nInstance } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';
import { DEFAULT_LOCALE, LOCALE_STORAGE_KEY, SUPPORTED_LOCALES, resolveSupportedLocale, type UiLocale } from './locale-config';

export interface LocaleResourceLoader {
  load(): Resource | Promise<Resource>;
}

const bundledLoader: LocaleResourceLoader = {
  load() {
    const bundledResources = import.meta.glob<Record<string, unknown>>('./locales/*/*.json', {
      eager: true, import: 'default',
    });
    const resources: Resource = {};
    for (const [path, catalog] of Object.entries(bundledResources)) {
      const [, , locale, filename] = path.split('/');
      (resources[locale] ??= {})[filename.slice(0, -'.json'.length)] = catalog;
    }
    return resources;
  },
};

export const i18n = createInstance();
export const UNAVAILABLE_TEXT_KEY = 'common:fallback.unavailableText';

type TranslationIssue = 'Missing translation' | 'Formatter threw' | 'Invalid formatter result';

export function reportTranslationIssue(issue: TranslationIssue, key: string, strict = false) {
  const message = `${issue}: ${key}`;
  if (strict) throw new Error(message);
  console.warn(message);
}

function createLanguageDetector() {
  const detector = new LanguageDetector();
  detector.addDetector({
    name: 'savedLocale',
    lookup() {
      try {
        return resolveSupportedLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY) ?? '');
      } catch {
        return undefined;
      }
    },
  });
  detector.addDetector({
    name: 'supportedNavigator',
    lookup() {
      if (typeof navigator === 'undefined') return undefined;
      return (navigator.languages.length ? navigator.languages : [navigator.language])
        .map(resolveSupportedLocale).find(locale => locale !== undefined);
    },
  });
  return detector;
}

export async function initializeI18n({
  instance = i18n, loader = bundledLoader, locale, strict = import.meta.env.DEV,
}: {
  instance?: I18nInstance;
  loader?: LocaleResourceLoader;
  locale?: UiLocale;
  strict?: boolean;
} = {}) {
  const resources = await loader.load();
  await instance.use(createLanguageDetector()).use(initReactI18next).init({
    lng: locale,
    resources,
    defaultNS: 'common',
    ns: Object.keys(resources[DEFAULT_LOCALE]),
    supportedLngs: SUPPORTED_LOCALES.map(({ code }) => code),
    load: 'currentOnly',
    fallbackLng: { 'zh-CN': ['zh-TW', DEFAULT_LOCALE], default: [DEFAULT_LOCALE] },
    detection: { order: ['savedLocale', 'supportedNavigator'], caches: [] },
    interpolation: { escapeValue: false },
    saveMissing: true,
    missingKeyHandler(_languages, namespace, key) {
      reportTranslationIssue('Missing translation', `${namespace}:${key}`, strict);
    },
    parseMissingKeyHandler() {
      // A damaged fallback catalog must fail initialization instead of recursing here.
      return instance.t(UNAVAILABLE_TEXT_KEY);
    },
  });
  if (!instance.getResource(DEFAULT_LOCALE, 'common', 'fallback.unavailableText')) {
    throw new Error('Missing default unavailable-text translation');
  }
  if (typeof document !== 'undefined') document.documentElement.lang = instance.language;
}

export async function setLocale(locale: UiLocale, instance = i18n) {
  await instance.changeLanguage(locale);
  document.documentElement.lang = locale;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    return { persisted: true };
  } catch {
    return { persisted: false };
  }
}
