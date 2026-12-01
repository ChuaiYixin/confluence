"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { IS_STATIC, emitChange } from "@/static/flag";

/** Re-read the page's data: a server refresh locally, a re-run of the browser-side loaders on the static site. */
export function useRefresh() {
  const router = useRouter();
  return useCallback(() => {
    if (IS_STATIC) emitChange();
    else router.refresh();
  }, [router]);
}
