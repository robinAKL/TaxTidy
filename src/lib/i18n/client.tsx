"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { LANG_COOKIE, makeT, type Locale } from "./core";
import { zhClient } from "./zh/client";

const Ctx = createContext<Locale>("en");

export function LocaleProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

export function useT() {
  const locale = useContext(Ctx);
  return useMemo(() => makeT(locale, zhClient), [locale]);
}

/** Switches between English and Chinese. The choice lives in a cookie, so server pages render in it too. */
export function LangToggle({ className = "link-btn" }: { className?: string }) {
  const locale = useContext(Ctx);
  const router = useRouter();
  const next: Locale = locale === "zh" ? "en" : "zh";
  return (
    <button type="button" className={className} lang={next === "zh" ? "zh-CN" : "en"}
      aria-label={locale === "zh" ? "Switch to English" : "切换到中文"}
      onClick={() => {
        document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
        document.documentElement.lang = next === "zh" ? "zh-CN" : "en-NZ";
        router.refresh();
      }}>
      {locale === "zh" ? "English" : "中文"}
    </button>
  );
}
