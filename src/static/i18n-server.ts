// Static build only (aliased over "@/i18n/server"): pages render in the browser, so the locale comes from the
// language switch's cookie, or the browser's language. During the build there is no document: English.
import { tFor } from "@/i18n/core";
import { detectLocale } from "./locale";

export async function getLocale() {
  return detectLocale();
}

export function getLocaleSync() {
  return detectLocale();
}

export async function getT() {
  return tFor(await getLocale());
}
