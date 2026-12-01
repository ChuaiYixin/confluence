// Static build only (aliased over "@/i18n/server"): pages render in the browser, so the locale comes from the
// same cookie the language switch writes. During the build there is no document and pages render in English.
import { LOCALE_COOKIE, parseLocale, tFor } from "@/i18n/core";

function cookieLocale() {
  if (typeof document === "undefined") return undefined;
  const m = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([^;]*)`));
  return m?.[1];
}

export async function getLocale() {
  return parseLocale(cookieLocale());
}

export function getLocaleSync() {
  return parseLocale(cookieLocale());
}

export async function getT() {
  return tFor(await getLocale());
}
