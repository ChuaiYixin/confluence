"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { IS_STATIC } from "@/static/flag";

// R6: dashboards re-render from the server every few seconds (well inside the 5 s requirement).
export function AutoRefresh({ ms = 3000 }: { ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    // The static site refreshes from its own worker loop (src/static/boot.ts).
    if (IS_STATIC) return;
    const t = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, ms);
    return () => clearInterval(t);
  }, [router, ms]);
  return null;
}
