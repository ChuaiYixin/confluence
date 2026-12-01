// Static site root layout: built once, so the language is applied in the browser (BrowserLocaleProvider).
import type { Metadata } from "next";
import { Funnel_Display, Funnel_Sans, Red_Hat_Mono } from "next/font/google";
import localFont from "next/font/local";
import { BrowserLocaleProvider } from "@/i18n/client";
import { GuideLauncher } from "@/guide/GuideLauncher";
import { GuideOverlay } from "@/guide/GuideOverlay";
import { GuideProvider } from "@/guide/GuideProvider";
import { BRAND } from "@/config/brand";
import { LOCALE_HEAD_SCRIPT } from "@/static/locale";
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

export const metadata: Metadata = {
  metadataBase: new URL(BRAND.url),
  title: BRAND.name,
  description: BRAND.description,
  // Link previews (LinkedIn, X, WeChat, Slack): public/og.png, made by `npm run og:image`.
  openGraph: {
    type: "website",
    siteName: BRAND.name,
    title: `${BRAND.name}: get paid in USDC, bank it in SGD`,
    description: BRAND.description,
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: `${BRAND.name}: USDC checkout with a guided first payment` }],
  },
  twitter: { card: "summary_large_image", title: `${BRAND.name}: get paid in USDC, bank it in SGD`, description: BRAND.description, images: ["/og.png"] },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable} ${zhDisplay.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: LOCALE_HEAD_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased">
        <BrowserLocaleProvider>
          <GuideProvider>
            {children}
            <GuideLauncher />
            <GuideOverlay />
          </GuideProvider>
        </BrowserLocaleProvider>
      </body>
    </html>
  );
}
