import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { directionOf, translate, type Language, type TranslationKey } from '@ashossend/shared';
import { useApp } from './store';

interface I18nValue {
  lang: Language;
  dir: 'rtl' | 'ltr';
  t: (key: TranslationKey) => string;
  setLang: (lang: Language) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const lang = useApp((s) => s.lang);
  const setLang = useApp((s) => s.setLang);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = directionOf(lang);
  }, [lang]);

  const value = useMemo<I18nValue>(
    () => ({ lang, dir: directionOf(lang), t: (key) => translate(lang, key), setLang }),
    [lang, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside I18nProvider');
  return value;
}
