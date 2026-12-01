"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Languages } from "lucide-react";
import { LOCALE_COOKIE, parseLocale, tFor, type Locale, type TFn } from "./core";
import { IS_STATIC, LOCALE_EVENT, emitChange } from "@/static/flag";

const Ctx = createContext<Locale>("en");

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

function cookieLocale(): Locale {
  const m = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  return parseLocale(m?.[1]);
}

/** Static site: the page is built once in English, so the visitor's language is applied in the browser. */
export function BrowserLocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocale] = useState<Locale>("en");
  useEffect(() => {
    const sync = () => {
      const l = cookieLocale();
      setLocale(l);
      document.documentElement.lang = l === "zh" ? "zh-CN" : "en";
    };
    sync();
    window.addEventListener(LOCALE_EVENT, sync);
    return () => window.removeEventListener(LOCALE_EVENT, sync);
  }, []);
  return <Ctx.Provider value={locale}>{children}</Ctx.Provider>;
}

export const useLocale = () => useContext(Ctx);

export function useT(): TFn {
  const locale = useLocale();
  return useMemo(() => tFor(locale), [locale]);
}

/** For server-rendered shared components that can't await getT(): <T>Some text</T> */
export function T({ children }: { children: string }) {
  return <>{useT()(children)}</>;
}

/** Language switch, placed at the right end of each page header. The choice lives in a cookie so server-rendered pages follow it. */
export function LanguageSwitch({ className = "" }: { className?: string }) {
  const locale = useLocale();
  const router = useRouter();
  const set = (next: Locale) => {
    document.cookie = `${LOCALE_COOKIE}=${next}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = next === "zh" ? "zh-CN" : "en";
    if (IS_STATIC) {
      window.dispatchEvent(new Event(LOCALE_EVENT));
      emitChange();
    } else router.refresh();
  };
  const cls = (active: boolean) => `rounded-full px-2.5 py-1 text-xs font-semibold transition ${active ? "bg-ink text-canvas" : "text-slate-500 hover:text-ink"}`;
  return (
    <div role="group" aria-label="Language / 语言" className={`flex shrink-0 items-center gap-0.5 rounded-full border border-slate-300 bg-surface p-0.5 ${className}`}>
      <Languages className="mx-1 hidden h-3.5 w-3.5 text-slate-400 sm:block" aria-hidden />
      <button type="button" className={cls(locale === "en")} aria-pressed={locale === "en"} onClick={() => set("en")}>
        EN
      </button>
      <button type="button" className={cls(locale === "zh")} aria-pressed={locale === "zh"} onClick={() => set("zh")}>
        中文
      </button>
    </div>
  );
}
