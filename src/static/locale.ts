// The visitor's language: their own choice (the switch writes a cookie) wins; otherwise the browser's preferred
// language, Chinese for zh-*, English for everything else. Browser only.
import { LOCALE_COOKIE, parseLocale, type Locale } from "@/i18n/core";

export function detectLocale(): Locale {
  if (typeof document === "undefined") return "en";
  const m = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  if (m) return parseLocale(m[1]);
  const langs = typeof navigator !== "undefined" ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
  return langs[0]?.toLowerCase().startsWith("zh") ? "zh" : "en";
}

/** Inline in <head>: hide the prebuilt English landing page for a Chinese browser until it has re-rendered. */
export const LOCALE_HEAD_SCRIPT = `(function(){try{var c=document.cookie.match(/(?:^|; )${LOCALE_COOKIE}=([^;]*)/);var l=c?c[1]:((navigator.languages&&navigator.languages[0])||navigator.language||"");if(/^zh/i.test(l)){document.documentElement.lang="zh-CN";if(location.pathname==="/"){document.documentElement.classList.add("locale-pending");setTimeout(function(){document.documentElement.classList.remove("locale-pending")},1500)}}}catch(e){}})();`;
