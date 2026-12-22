"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  getDictionary,
  resolveLocale,
  type SupportedLocale,
  type TranslationDictionary,
} from "@/lib/i18n/dictionaries";

interface LanguageContextValue {
  locale: SupportedLocale;
  t: TranslationDictionary;
  setLocale: (next: SupportedLocale) => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  locale: "en",
  t: getDictionary("en"),
  setLocale: () => {},
});

export function LanguageProvider({
  initialLocale = "en",
  children,
}: {
  initialLocale?: string | null;
  children: React.ReactNode;
}) {
  const [locale, setLocaleState] = useState<SupportedLocale>(
    resolveLocale(initialLocale)
  );

  useEffect(() => {
    setLocaleState(resolveLocale(initialLocale));
  }, [initialLocale]);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const setLocale = (next: SupportedLocale) => {
    setLocaleState(next);
  };

  return (
    <LanguageContext.Provider
      value={{
        locale,
        t: getDictionary(locale),
        setLocale,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}
