// The link-preview image (1200×630), drawn with the site's own components and captured by
// scripts/og-image.mjs into public/og.png. Not linked from anywhere; removed from the export after the build.
import type { Metadata } from "next";
import { Check } from "lucide-react";
import { LogoMark } from "@/components/ui";
import { FlowProgress } from "@/guide/FlowProgress";
import { PARTS } from "@/guide/parts";
import { BRAND } from "@/config/brand";

export const metadata: Metadata = { robots: { index: false, follow: false } };

const PAY = PARTS[0];
const PAY_STEP = PAY.steps.findIndex((s) => s.target === "pay-gasless");

export default function OgImage() {
  return (
    <div id="og" className="relative overflow-hidden bg-canvas text-ink" style={{ width: 1200, height: 630 }}>
      {/* Same backdrop as the landing page: faint grid and a warm glow behind the product. */}
      <div className="grid-bg absolute inset-0 opacity-60" />
      <div className="absolute -right-40 -top-40 h-[640px] w-[640px] rounded-full bg-brand/15 blur-[120px]" />

      {/* Left: who we are */}
      <div className="absolute left-[72px] top-[64px] w-[540px]">
        <span className="inline-flex items-center gap-3 font-heading text-[42px] font-bold leading-none tracking-[-0.035em]">
          <LogoMark className="h-11 w-11 text-brand" />
          {BRAND.name}
        </span>
        <h1 className="mt-[72px] font-heading text-[64px] font-semibold leading-[1.02] tracking-tight">
          Get paid in USDC.
          <br />
          <span className="text-brand">Bank it in SGD.</span>
        </h1>
        <p className="mt-7 text-[22px] leading-snug text-slate-600">Stablecoin checkout for Singapore merchants. One signature from the buyer, matched to the order, settled to your bank daily.</p>
      </div>

      {/* Right: the product under the guided tour, pointing at the one thing to click */}
      <div className="absolute right-[64px] top-[64px] h-[502px] w-[470px] overflow-hidden rounded-[28px] border border-slate-300 bg-surface">
        <div className="p-7">
          <p className="text-sm text-slate-500">Amount due</p>
          <p className="mt-1 font-heading text-[44px] font-semibold leading-none">
            120.00 <span className="text-xl text-slate-500">USDC</span>
          </p>
          <div className="mt-5 flex items-center justify-between rounded-xl border border-slate-300 px-4 py-3 text-sm">
            <span className="font-semibold">Base</span>
            <span className="text-slate-500">&lt; $0.01 fee · ~5 s</span>
          </div>
          <div className="relative mt-5">
            <div className="btn-primary w-full py-3.5 text-base">Pay 120.00 USDC — no gas needed</div>
            {/* The spotlight: everything else dims, the button gets the glowing frame. */}
            <div className="spotlight-hole" style={{ position: "absolute", inset: -6, boxShadow: "0 0 0 2000px rgba(3,4,6,0.74)" }} />
          </div>
          <div className="relative z-[1001] mt-5 rounded-2xl border border-brand/50 bg-[#14171e] p-4 shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_40px_color-mix(in_srgb,var(--color-brand)_12%,transparent)]">
            <span className="absolute -top-1.5 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-brand/50 bg-[#14171e]" />
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand">
              Step {PAY_STEP + 1} of {PAY.steps.length}
            </p>
            <p className="mt-1 text-base font-semibold">{PAY.steps[PAY_STEP].title.en}</p>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
              <Check className="h-3.5 w-3.5 text-brand" strokeWidth={3} /> We pay the network fee
            </p>
          </div>
        </div>
        <div className="absolute inset-x-5 bottom-5 z-[1001] rounded-2xl border border-slate-300 bg-surface px-4 pb-2.5 pt-3 shadow-[0_18px_50px_rgba(0,0,0,0.6)]">
          <div className="mb-2 flex items-center justify-between text-xs">
            <span className="font-semibold">{PAY.title.en}</span>
            <span className="text-slate-500">
              Flow 1 of {PARTS.length}
            </span>
          </div>
          <FlowProgress part={PAY} reached={PAY_STEP} />
        </div>
      </div>
    </div>
  );
}
