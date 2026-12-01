// The hosted site is a static export: the whole app (engine, database, API routes) runs in the visitor's
// browser against a local chain model. `npm run build:static` sets this; the local app leaves it unset.
export const IS_STATIC = process.env.NEXT_PUBLIC_STATIC === "1";

/** Fired after anything changes the in-browser database; browser-rendered pages re-run their loaders. */
export const CHANGE_EVENT = "static:change";
/** Fired when the visitor switches language. */
export const LOCALE_EVENT = "static:locale";

export function emitChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CHANGE_EVENT));
}
