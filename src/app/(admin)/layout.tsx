import { getSetting } from "@/lib/settings";
import { getT } from "@/i18n/server";
import { AdminShell, type Heartbeat } from "./AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const t = await getT();
  const hb = await getSetting("worker:heartbeat");
  const beat = hb ? (JSON.parse(hb) as Heartbeat) : null;
  return (
    <AdminShell t={t} beat={beat}>
      {children}
    </AdminShell>
  );
}
