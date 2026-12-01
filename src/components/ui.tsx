import { useId } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { IS_STATIC } from "@/static/flag";
import { BRAND } from "@/config/brand";
import { isPublicTx } from "@/static/real-tx";

const TONES: Record<string, string> = {
  gray: "bg-slate-100 text-slate-700 ring-slate-300",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  red: "bg-rose-50 text-rose-700 ring-rose-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  brand: "bg-brand/10 text-brand ring-brand/30",
};

export function Badge({ tone = "gray", children }: { tone?: keyof typeof TONES | string; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone] ?? TONES.gray}`}>
      {children}
    </span>
  );
}

export function ExplorerLink({ href, children }: { href?: string; children: React.ReactNode }) {
  if (!href || (IS_STATIC && !isPublicTx(href))) return <span className="mono text-slate-600">{children}</span>;
  return (
    <Link href={href} target="_blank" rel="noreferrer" className="mono inline-flex items-center gap-1 text-brand hover:underline">
      {children}
      <ExternalLink className="h-3 w-3" />
    </Link>
  );
}

/** A solid coin cut by a Y-shaped channel: two streams (the buyer's stablecoin, the merchant's bank account)
 *  meeting and running on as one. The channel is a mask, so it shows whatever sits behind the mark. */
export function LogoMark({ className = "" }: { className?: string }) {
  const mask = `logo-${useId().replace(/:/g, "")}`;
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden>
      <mask id={mask}>
        <rect width="48" height="48" fill="#fff" />
        <g fill="none" stroke="#000" strokeWidth="5" strokeLinejoin="round">
          <path d="M-1 14C13.5 14 17 24 27 24H49" />
          <path d="M-1 34C13.5 34 17 24 27 24" />
        </g>
      </mask>
      <circle cx="24" cy="24" r="23" fill="currentColor" mask={`url(#${mask})`} />
    </svg>
  );
}

/** The product's mark and name. The wordmark is Funnel Display, bold and tightly set, about as tall as the mark. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[7px] font-heading text-[24px] font-bold leading-none tracking-[-0.035em] ${className}`}>
      <LogoMark className="h-[25px] w-[25px] text-brand" />
      {BRAND.name}
    </span>
  );
}
