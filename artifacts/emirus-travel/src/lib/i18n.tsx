import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { en } from "../translations/en";
import { ar } from "../translations/ar";

type Language = "en" | "ar";
type Translations = typeof en;

interface I18nContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  dir: "ltr" | "rtl";
}

const I18nContext = createContext<I18nContextType | undefined>(undefined);

const translations: Record<Language, Translations> = { en, ar };

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem("emirus_lang");
    return (saved === "ar" || saved === "en") ? saved : "en";
  });

  const dir = language === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.dir = dir;
    document.documentElement.lang = language;
    localStorage.setItem("emirus_lang", language);
  }, [language, dir]);

  const t = (key: string, params?: Record<string, string | number>) => {
    const keys = key.split(".");
    let value: any = translations[language];
    
    for (const k of keys) {
      if (value === undefined) break;
      value = value[k];
    }
    
    if (value === undefined || typeof value !== "string") {
      // Fallback to English if missing in Arabic
      let fallback: any = translations["en"];
      for (const k of keys) {
        if (fallback === undefined) break;
        fallback = fallback[k];
      }
      if (typeof fallback === "string") {
        value = fallback;
      } else {
        return key;
      }
    }

    if (params) {
      return Object.entries(params).reduce(
        (str, [k, v]) => str.replace(new RegExp(`{{${k}}}`, "g"), String(v)),
        value
      );
    }
    
    return value;
  };

  return (
    <I18nContext.Provider value={{ language, setLanguage: setLanguageState, t, dir }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error("useI18n must be used within an I18nProvider");
  }
  return context;
}
