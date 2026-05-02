/**
 * useFinanceLang hook
 * Reads/writes the finance language preference from/to localStorage.
 * Returns [t, lang, toggleLang] — use t for translations, lang for current lang,
 * toggleLang to switch between 'ar' and 'en'.
 */

import { useState, useCallback } from 'react';
import { financeT, FINANCE_STORAGE_KEY, type FinanceLang } from './financeTranslations';

export function useFinanceLang(): [typeof financeT.en, FinanceLang, () => void] {
  const [lang, setLang] = useState<FinanceLang>(() => {
    try {
      const stored = localStorage.getItem(FINANCE_STORAGE_KEY);
      return (stored === 'ar' || stored === 'en') ? stored : 'ar';
    } catch {
      return 'ar';
    }
  });

  const toggleLang = useCallback(() => {
    setLang(prev => {
      const next: FinanceLang = prev === 'ar' ? 'en' : 'ar';
      try { localStorage.setItem(FINANCE_STORAGE_KEY, next); } catch {}
      return next;
    });
  }, []);

  const t = financeT[lang] as typeof financeT.en;
  return [t, lang, toggleLang];
}
