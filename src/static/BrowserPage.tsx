"use client";

// Static build only. Renders one of the app's server pages in the browser: the page module is the same async
// component the local app renders on the server; here it runs against the in-browser database once boot()
// is done, and runs again whenever the data or the language changes.
import { isValidElement, useEffect, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { CHANGE_EVENT, LOCALE_EVENT } from "./flag";
import { PAGES, type PageKey } from "./pages";
import { detectLocale } from "./locale";

type AsyncComponent = (props: Record<string, unknown>) => Promise<ReactNode>;

const isAsyncFn = (f: unknown): f is AsyncComponent => typeof f === "function" && f.constructor?.name === "AsyncFunction";

/** Server pages may nest async components (OrdersTable). React can't render those on the client, so call them here. */
async function resolveTree(node: ReactNode): Promise<ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolveTree));
  if (!isValidElement(node)) return node;
  const el = node as React.ReactElement<Record<string, unknown>>;
  if (isAsyncFn(el.type)) return resolveTree(await el.type(el.props));
  const props = el.props;
  if (props && "children" in props && props.children !== undefined) {
    const children = await resolveTree(props.children as ReactNode);
    return { ...el, props: { ...props, children } } as ReactNode;
  }
  return el;
}

function NotFound() {
  return (
    <div className="mx-auto max-w-md py-24 text-center">
      <p className="text-5xl font-bold text-slate-300">404</p>
      <p className="mt-3 text-slate-500">This page doesn&apos;t exist.</p>
    </div>
  );
}

function Loading() {
  return (
    <div className="space-y-4 py-2" aria-busy="true">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
      <div className="h-4 w-80 max-w-full animate-pulse rounded bg-slate-200" />
      <div className="h-56 animate-pulse rounded-2xl bg-slate-100" />
    </div>
  );
}

/** Runs `load` after boot and on every data / language change; shows its result. */
export function BrowserRender({ load, fallback, needsDb = true, deps = [], keepEnglishFallback = false }: { load: () => Promise<ReactNode>; fallback?: ReactNode; needsDb?: boolean; deps?: unknown[]; keepEnglishFallback?: boolean }) {
  const [node, setNode] = useState<ReactNode>(undefined);
  const seq = useRef(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    let alive = true;
    let first = true;
    const run = async () => {
      const my = ++seq.current;
      // The built HTML is already the English page; re-rendering it would only replay its entrance animation.
      if (first && keepEnglishFallback && detectLocale() === "en") {
        first = false;
        return;
      }
      first = false;
      try {
        if (needsDb) await (await import("./boot")).boot();
        const out = await resolveTree(await loadRef.current());
        if (alive && my === seq.current) setNode(out);
      } catch (e) {
        const digest = (e as { digest?: string })?.digest ?? "";
        if (digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404") || digest === "NEXT_NOT_FOUND") {
          if (alive) setNode(<NotFound />);
        } else console.error(e);
      }
    };
    run();
    window.addEventListener(CHANGE_EVENT, run);
    window.addEventListener(LOCALE_EVENT, run);
    return () => {
      alive = false;
      window.removeEventListener(CHANGE_EVENT, run);
      window.removeEventListener(LOCALE_EVENT, run);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => {
    // The page is now in the visitor's language: show it (see LOCALE_HEAD_SCRIPT).
    if (node !== undefined) document.documentElement.classList.remove("locale-pending");
  }, [node]);
  return <>{node === undefined ? (fallback ?? <Loading />) : node}</>;
}

/** Dynamic segments come from the real URL: the host serves one prebuilt "_" page for every id. */
function paramsFor(key: PageKey, pathname: string): Record<string, string> {
  const m = pathname.match(/\/(?:pay|merchant\/orders)\/([^/]+)\/?$/);
  return (key === "pay" || key === "order") && m ? { id: decodeURIComponent(m[1]) } : {};
}

export function BrowserPage({ k, children }: { k: PageKey; children?: ReactNode }) {
  const pathname = usePathname();
  return (
    <BrowserRender
      deps={[k, pathname]}
      needsDb={k !== "home"}
      fallback={children}
      keepEnglishFallback={k === "home" && children !== undefined}
      load={async () => {
        const mod = await PAGES[k]();
        const Page = mod.default as unknown as AsyncComponent;
        const searchParams = Object.fromEntries(new URLSearchParams(location.search));
        return Page({ params: Promise.resolve(paramsFor(k, location.pathname)), searchParams: Promise.resolve(searchParams) });
      }}
    />
  );
}
