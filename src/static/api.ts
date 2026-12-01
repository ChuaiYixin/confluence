// Static build only: requests to /api/* are answered in the browser by the app's own route handlers.
// Installed once by boot(); everything else goes to the network as usual.
import { emitChange } from "./flag";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Handler = (req: Request, ctx: { params: Promise<any> }) => Promise<Response> | Response;
type RouteModule = Partial<Record<"GET" | "POST", Handler>>;

const ROUTES: [RegExp, string[], () => Promise<RouteModule>][] = [
  [/^\/api\/checkout\/?$/, [], () => import("@/app/api/checkout/route")],
  [/^\/api\/payments\/([^/]+)\/verify-wallet\/?$/, ["id"], () => import("@/app/api/payments/[id]/verify-wallet/route")],
  [/^\/api\/payments\/([^/]+)\/gasless\/?$/, ["id"], () => import("@/app/api/payments/[id]/gasless/route")],
  [/^\/api\/payments\/([^/]+)\/?$/, ["id"], () => import("@/app/api/payments/[id]/route")],
  [/^\/api\/merchant\/webhooks\/([^/]+)\/resend\/?$/, ["id"], () => import("@/app/api/merchant/webhooks/[id]/resend/route")],
  [/^\/api\/merchant\/settings\/?$/, [], () => import("@/app/api/merchant/settings/route")],
  [/^\/api\/merchant\/settlement\/?$/, [], () => import("@/app/api/merchant/settlement/route")],
  [/^\/api\/merchant\/reconciliation\/csv\/?$/, [], () => import("@/app/api/merchant/reconciliation/csv/route")],
  [/^\/api\/merchant\/refunds\/([^/]+)\/retry\/?$/, ["id"], () => import("@/app/api/merchant/refunds/[id]/retry/route")],
  [/^\/api\/merchant\/refunds\/?$/, [], () => import("@/app/api/merchant/refunds/route")],
  [/^\/api\/webhook-receiver\/webhook\/?$/, [], () => import("@/app/api/webhook-receiver/webhook/route")],
  [/^\/api\/ops\/exceptions\/([^/]+)\/?$/, ["id"], () => import("@/app/api/ops/exceptions/[id]/route")],
  [/^\/api\/ops\/simulate\/?$/, [], () => import("@/app/api/ops/simulate/route")],
  [/^\/api\/ops\/compliance\/?$/, [], () => import("@/app/api/ops/compliance/route")],
  [/^\/api\/funnel\/?$/, [], () => import("@/app/api/funnel/route")],
  [/^\/api\/guide\/check\/?$/, [], () => import("@/app/api/guide/check/route")],
  [/^\/api\/dev\/test-wallet\/?$/, [], () => import("@/app/api/dev/test-wallet/route")],
];

function isLocal(url: URL) {
  return url.origin === location.origin || url.hostname === "localhost" || url.hostname === "127.0.0.1";
}

export function apiUrl(input: RequestInfo | URL): URL | null {
  const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const url = new URL(href, location.href);
  return isLocal(url) && url.pathname.startsWith("/api/") ? url : null;
}

export async function handleApi(url: URL, init: RequestInit | undefined, input: RequestInfo | URL, ready: () => Promise<void>, after: () => Promise<void>) {
  await ready();
  const req = input instanceof Request ? new Request(input, init) : new Request(url, init);
  const method = req.method.toUpperCase() as "GET" | "POST";
  for (const [re, names, load] of ROUTES) {
    const m = url.pathname.match(re);
    if (!m) continue;
    const mod = await load();
    const handler = mod[method];
    if (!handler) return new Response("Method not allowed", { status: 405 });
    const params = Object.fromEntries(names.map((n, i) => [n, decodeURIComponent(m[i + 1])]));
    try {
      const res = await handler(req, { params: Promise.resolve(params) });
      if (method !== "GET") {
        await after();
        emitChange();
      }
      return res;
    } catch (e) {
      console.error(e);
      return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 500 });
    }
  }
  return new Response("Not found", { status: 404 });
}
