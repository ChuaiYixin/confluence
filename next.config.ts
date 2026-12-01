import type { NextConfig } from "next";

// Two builds from one codebase:
//  - the local app (default): Next.js server + chain worker against Base Sepolia;
//  - the static site (NEXT_PUBLIC_STATIC=1, `npm run build:static`): plain files in ./out. Pages, API routes and
//    the worker run in the visitor's browser on SQLite/WebAssembly and a local chain model (see src/static/).
const STATIC = process.env.NEXT_PUBLIC_STATIC === "1";
const empty = { browser: "./src/static/empty.ts" };

const nextConfig: NextConfig = STATIC
  ? {
      output: "export",
      trailingSlash: true,
      images: { unoptimized: true },
      devIndicators: false,
      // Only the *.static.tsx entries are routes; they hand each page to the browser renderer.
      pageExtensions: ["static.tsx"],
      turbopack: {
        resolveAlias: {
          "@/db/client": "./src/static/db.ts",
          "@/i18n/server": "./src/static/i18n-server.ts",
          "next/server": "./src/static/next-server.ts",
          "node:crypto": { browser: "./src/static/node-crypto.ts" },
          fs: empty,
          path: empty,
          crypto: empty,
        },
      },
    }
  : {
      // libsql ships a native binary; keep it out of the server bundle.
      serverExternalPackages: ["@libsql/client", "libsql"],
      devIndicators: false,
    };

export default nextConfig;
