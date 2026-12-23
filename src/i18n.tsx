import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'vi' | 'en';
interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** tr(vietnamese, english) – inline bilingual strings, matching the bilingual lab README. */
  tr: (vi: string, en: string) => string;
}
const Ctx = createContext<I18n>(null as never);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'vi');
  const value = useMemo<I18n>(
    () => ({
      lang,
      setLang: (l) => {
        localStorage.setItem('lang', l);
        setLang(l);
      },
      tr: (vi, en) => (lang === 'vi' ? vi : en),
    }),
    [lang],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
export const useI18n = () => useContext(Ctx);
