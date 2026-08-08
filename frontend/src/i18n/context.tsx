'use client';
import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';

type Locale = 'en' | 'es' | 'fr';

interface LocaleContextType {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
  locales: { value: Locale; label: string; flag: string }[];
}

const STORAGE_KEY = 'nextroof_locale';

const LOCALES: { value: Locale; label: string; flag: string }[] = [
  { value: 'en', label: 'English', flag: '\uD83C\uDDEC\uD83C\uDDE7' },
  { value: 'es', label: 'Espa\u00f1ol', flag: '\uD83C\uDDEA\uD83C\uDDF8' },
  { value: 'fr', label: 'Fran\u00e7ais', flag: '\uD83C\uDDEB\uD83C\uDDF7' },
];

const messages = {
  en: () => import('./en.json').then(m => m.default),
  es: () => import('./es.json').then(m => m.default),
  fr: () => import('./fr.json').then(m => m.default),
} as const;

async function loadMessages(locale: Locale) {
  try { return await messages[locale](); }
  catch { return (await messages.en()) as Record<string, any>; }
}

const LocaleContext = createContext<LocaleContextType | null>(null);

export function LocaleProvider({ children, locale: initial }: { children: ReactNode; locale?: Locale }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    if (initial) return initial;
    if (typeof window !== 'undefined') return (localStorage.getItem(STORAGE_KEY) as Locale) || 'en';
    return 'en';
  });
  const [dict, setDict] = useState<Record<string, any>>({});

  useEffect(() => {
    loadMessages(locale).then(setDict);
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    if (typeof window !== 'undefined') localStorage.setItem(STORAGE_KEY, l);
  }, []);

  const t = useCallback((key: string, vars?: Record<string, string | number>): string => {
    const keys = key.split('.');
    let val: any = dict;
    for (const k of keys) {
      if (val && typeof val === 'object' && k in val) val = val[k];
      else return key;
    }
    if (typeof val !== 'string') return key;
    if (vars) {
      return val.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? `{${k}}`));
    }
    return val;
  }, [dict]);

  return (
    <LocaleContext.Provider value={{ locale, setLocale, t, locales: LOCALES }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be used within LocaleProvider');
  return ctx;
}
