import { desc } from "drizzle-orm";
import { db, schema } from "@/db/client";
import { ActionButton } from "@/components/ActionButton";
import { PostForm } from "@/components/PostForm";
import { getT } from "@/i18n/server";

export default async function CompliancePage() {
  const t = await getT();
  const risk = await db.select().from(schema.riskAddresses).orderBy(desc(schema.riskAddresses.addedAt));
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t("Compliance")}</h1>
        <p className="text-sm text-slate-500">{t("Rules the compliance team can change without an engineer.")}</p>
      </div>

      <section className="card p-6">
        <h2 className="flex items-center gap-2 font-semibold">
          {t("Address screening list")} 
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          {t("Payer addresses are screened before funds reach the merchant balance; refund destinations are screened again before sending. A hit freezes the payment for review and the buyer only sees \"processing\".")}
        </p>
        <div className="mt-4">
          <PostForm
            url="/api/ops/compliance"
            extra={{ action: "add_risk" }}
            submitLabel={t("Add to list")}
            fields={[
              { name: "address", placeholder: t("0x… address"), mono: true },
              { name: "label", placeholder: t("Reason / label"), width: "w-64" },
            ]}
          />
        </div>
        <table className="mt-4 w-full">
          <tbody className="divide-y divide-line">
            {risk.map((r) => (
              <tr key={r.address}>
                <td className="td mono break-all">{r.address}</td>
                <td className="td text-slate-600">{t(r.label)}</td>
                <td className="td text-right">
                  <ActionButton url="/api/ops/compliance" body={{ action: "remove_risk", address: r.address }}>
                    {t("Remove")}
                  </ActionButton>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-6 rounded-xl bg-slate-50 p-4">
          <p className="mb-2 text-xs font-semibold text-slate-500">{t("Screen an address")}</p>
          <PostForm url="/api/ops/compliance" extra={{ action: "screen" }} submitLabel={t("Screen")} fields={[{ name: "address", placeholder: t("0x… address"), mono: true }]} />
        </div>
      </section>

    </div>
  );
}
