'use client';

import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';

export type CookieCategory = 'essential' | 'functional' | 'analytics' | 'marketing';

export interface CookieConsent {
  essential: true;
  functional: boolean;
  analytics: boolean;
  marketing: boolean;
  timestamp: string;
  version: string;
}

interface CookieConsentContextValue {
  consent: CookieConsent | null;
  hasInteracted: boolean;
  setCategory: (cat: CookieCategory, value: boolean) => void;
  acceptAll: () => void;
  rejectAll: () => void;
  savePreferences: () => void;
  resetConsent: () => void;
}

const CONSENT_VERSION = '1.0';
const STORAGE_KEY = 'nr_cookie_consent';

const defaultConsent: CookieConsent = {
  essential: true,
  functional: false,
  analytics: false,
  marketing: false,
  timestamp: '',
  version: CONSENT_VERSION,
};

const CookieConsentContext = createContext<CookieConsentContextValue | null>(null);

export function CookieConsentProvider({ children }: { children: ReactNode }) {
  const [consent, setConsent] = useState<CookieConsent | null>(null);
  const [hasInteracted, setHasInteracted] = useState(false);

  const applyConsentScripts = useCallback((c: CookieConsent) => {
    if (c.analytics) {
      // Enable analytics scripts (e.g., Plausible, Azure App Insights)
      window.dispatchEvent(new CustomEvent('consent:analytics', { detail: true }));
    } else {
      window.dispatchEvent(new CustomEvent('consent:analytics', { detail: false }));
    }
    if (c.marketing) {
      window.dispatchEvent(new CustomEvent('consent:marketing', { detail: true }));
    } else {
      window.dispatchEvent(new CustomEvent('consent:marketing', { detail: false }));
    }
  }, []);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: CookieConsent = JSON.parse(stored);
        if (parsed.version === CONSENT_VERSION) {
          setConsent(parsed);
          setHasInteracted(true);
          applyConsentScripts(parsed);
        }
      }
    } catch {}
  }, [applyConsentScripts]);

  const setCategory = useCallback((cat: CookieCategory, value: boolean) => {
    if (cat === 'essential') return; // essential always true
    setConsent(prev => {
      if (!prev) return { ...defaultConsent, [cat]: value, timestamp: new Date().toISOString() };
      return { ...prev, [cat]: value, timestamp: new Date().toISOString() };
    });
  }, []);

  const persistConsent = useCallback((c: CookieConsent) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(c));
    setConsent(c);
    setHasInteracted(true);
    applyConsentScripts(c);
    // Set a server-readable cookie for SSR/edge middleware
    document.cookie = `nr_consent=${JSON.stringify({ f: c.functional, a: c.analytics, m: c.marketing })}; path=/; max-age=${365 * 24 * 3600}; SameSite=Lax`;
  }, [applyConsentScripts]);

  const acceptAll = useCallback(() => {
    persistConsent({ ...defaultConsent, functional: true, analytics: true, marketing: true, timestamp: new Date().toISOString() });
  }, [persistConsent]);

  const rejectAll = useCallback(() => {
    persistConsent({ ...defaultConsent, timestamp: new Date().toISOString() });
  }, [persistConsent]);

  const savePreferences = useCallback(() => {
    const activeConsent = consent || { ...defaultConsent, timestamp: new Date().toISOString() };
    persistConsent(activeConsent);
  }, [consent, persistConsent]);

  const resetConsent = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    document.cookie = 'nr_consent=; path=/; max-age=0';
    setConsent(null);
    setHasInteracted(false);
  }, []);

  return (
    <CookieConsentContext.Provider value={{ consent, hasInteracted, setCategory, acceptAll, rejectAll, savePreferences, resetConsent }}>
      {children}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) throw new Error('useCookieConsent must be used within CookieConsentProvider');
  return ctx;
}
