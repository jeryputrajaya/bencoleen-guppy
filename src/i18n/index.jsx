import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translations } from './translations.js';

export const SUPPORTED_LANGUAGES = ['id', 'en'];
export const DEFAULT_LANGUAGE = 'id';
const STORAGE_KEY = 'bencoleen-lang';

export function normalizeLanguage(value) {
  if (!value) return DEFAULT_LANGUAGE;
  const code = String(value).trim().toLowerCase().slice(0, 2);
  return SUPPORTED_LANGUAGES.includes(code) ? code : DEFAULT_LANGUAGE;
}

function initialLanguage() {
  if (typeof window === 'undefined') return DEFAULT_LANGUAGE;
  const fromUrl = new URLSearchParams(window.location.search).get('lang');
  if (fromUrl) return normalizeLanguage(fromUrl);
  try {
    return normalizeLanguage(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(initialLanguage);

  const setLanguage = useCallback((value) => {
    setLanguageState(normalizeLanguage(value));
  }, []);

  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'id';
    try {
      window.localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // Storage may be unavailable; the in-memory choice still applies.
    }
  }, [language]);

  const value = useMemo(() => {
    const t = (source) => {
      const entry = translations[source];
      if (!entry) return source;
      return entry[language] || entry.id || source;
    };
    const formatCurrency = (amount) =>
      new Intl.NumberFormat(language === 'en' ? 'en-US' : 'id-ID', {
        style: 'currency',
        currency: 'IDR',
        maximumFractionDigits: 0,
      }).format(amount || 0);
    const formatDate = (date) =>
      new Intl.DateTimeFormat(language === 'en' ? 'en-GB' : 'id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(date));
    return { language, setLanguage, t, formatCurrency, formatDate };
  }, [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}

export function LanguageToggle({ className = '' }) {
  const { language, setLanguage, t } = useLanguage();
  const button = (code, label) => (
    <button
      type="button"
      onClick={() => setLanguage(code)}
      aria-pressed={language === code}
      className={`px-2.5 py-1 rounded-full text-xs font-bold transition ${
        language === code ? 'bg-teal-600 text-white' : 'text-slate-500 hover:text-teal-700'
      }`}
    >
      {label}
    </button>
  );
  return (
    <div
      className={`inline-flex items-center gap-0.5 rounded-full border border-slate-200 bg-white/90 p-0.5 ${className}`}
      role="group"
      aria-label={t('Bahasa')}
    >
      {button('id', 'ID')}
      {button('en', 'EN')}
    </div>
  );
}
