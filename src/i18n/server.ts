import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE, parseLocale, tFor } from "./core";

/** The language switch's choice; otherwise the browser's preferred language (zh-* → Chinese, else English). */
export async function getLocale() {
  const chosen = (await cookies()).get(LOCALE_COOKIE)?.value;
  if (chosen) return parseLocale(chosen);
  const first = (await headers()).get("accept-language")?.split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("zh") ? "zh" : "en";
}

export async function getT() {
  return tFor(await getLocale());
}
