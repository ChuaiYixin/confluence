import type { Metadata } from "next";
import { Funnel_Display, Funnel_Sans, Red_Hat_Mono } from "next/font/google";
import localFont from "next/font/local";
import { getLocale, getT } from "@/i18n/server";
import { LocaleProvider } from "@/i18n/client";
import { GuideLauncher } from "@/guide/GuideLauncher";
import { GuideOverlay } from "@/guide/GuideOverlay";
import { GuideProvider } from "@/guide/GuideProvider";
import { BRAND } from "@/config/brand";
import "./globals.css";

// Funnel Display for headlines and the wordmark, Funnel Sans for text, Red Hat Mono for amounts, hashes and IDs.
const display = Funnel_Display({ subsets: ["latin"], variable: "--font-funnel-display" });
const sans = Funnel_Sans({ subsets: ["latin"], variable: "--font-funnel-sans" });
const mono = Red_Hat_Mono({ subsets: ["latin"], variable: "--font-red-hat-mono" });
// Chinese headline face (优设标题黑), cut down to the characters the UI uses: see src/fonts/subset_zh_display.py.
// It only covers CJK, so Latin letters and digits in a Chinese headline still come from Funnel Display.
const zhDisplay = localFont({
  src: "../fonts/youshe-biaotihei.woff2",
  variable: "--font-zh-display",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+3000-303F, U+4E00-9FFF, U+FF00-FFEF, U+2014, U+2026, U+00B7, U+2018-2019, U+201C-201D" }],
});

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return {
    title: BRAND.name,
    description: t("Accept USDC from buyers anywhere and settle to your Singapore bank account in SGD."),
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale === "zh" ? "zh-CN" : "en"} className={`${display.variable} ${sans.variable} ${mono.variable} ${zhDisplay.variable}`}>
      <body className="min-h-screen font-sans antialiased">
        <LocaleProvider locale={locale}>
          <GuideProvider>
            {children}
            <GuideLauncher />
            <GuideOverlay />
          </GuideProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}
