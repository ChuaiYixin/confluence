// Static build only: the server pages the browser renders, by key.
export const PAGES = {
  home: () => import("@/app/page"),
  store: () => import("@/app/store/page"),
  pay: () => import("@/app/pay/[id]/page"),
  overview: () => import("@/app/(admin)/merchant/page"),
  orders: () => import("@/app/(admin)/merchant/orders/page"),
  order: () => import("@/app/(admin)/merchant/orders/[id]/page"),
  reconciliation: () => import("@/app/(admin)/merchant/reconciliation/page"),
  settlement: () => import("@/app/(admin)/merchant/settlement/page"),
  webhooks: () => import("@/app/(admin)/merchant/webhooks/page"),
  compliance: () => import("@/app/(admin)/ops/compliance/page"),
  exceptions: () => import("@/app/(admin)/ops/exceptions/page"),
  metrics: () => import("@/app/(admin)/ops/metrics/page"),
  scenarios: () => import("@/app/(admin)/ops/scenarios/page"),
};

export type PageKey = keyof typeof PAGES;
