"use client";

// Static site: the console frame, with the chain heartbeat read from the in-browser database.
import { useEffect, useState } from "react";
import { useT } from "@/i18n/client";
import { CHANGE_EVENT } from "@/static/flag";
import { AdminShell, type Heartbeat } from "./AdminShell";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [beat, setBeat] = useState<Heartbeat | null>(null);
  useEffect(() => {
    let alive = true;
    const read = async () => {
      await (await import("@/static/boot")).boot();
      const { getSetting } = await import("@/lib/settings");
      const hb = await getSetting("worker:heartbeat");
      if (alive) setBeat(hb ? (JSON.parse(hb) as Heartbeat) : null);
    };
    read();
    window.addEventListener(CHANGE_EVENT, read);
    return () => {
      alive = false;
      window.removeEventListener(CHANGE_EVENT, read);
    };
  }, []);
  return (
    <AdminShell t={t} beat={beat ?? { at: Date.now(), block: "0", watching: 0 }}>
      {children}
    </AdminShell>
  );
}
