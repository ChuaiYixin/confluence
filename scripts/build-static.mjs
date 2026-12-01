// Builds the static site into ./out: copies the SQLite WebAssembly files, then runs `next build` in static mode.
// The demo database (public/demo/seed.db) comes from `npm run demo:db`.
import { spawnSync } from "node:child_process";
import fs from "node:fs";

if (!fs.existsSync("public/demo/seed.db")) {
  console.error("public/demo/seed.db is missing — run `npm run demo:db` first.");
  process.exit(1);
}
fs.mkdirSync("public/sqljs", { recursive: true });
for (const f of ["sql-wasm.wasm", "sql-wasm-browser.wasm"]) fs.copyFileSync(`node_modules/sql.js/dist/${f}`, `public/sqljs/${f}`);

// Amounts move 1:1 on the in-browser chain (the local app scales them down to fit the testnet faucet).
const r = spawnSync("npx", ["next", "build"], { stdio: "inherit", shell: true, env: { ...process.env, NEXT_PUBLIC_STATIC: "1", NEXT_PUBLIC_TESTNET_AMOUNT_DIVISOR: "1" } });
if (r.status !== 0) process.exit(r.status ?? 1);
fs.copyFileSync("vercel.json", "out/vercel.json");
// Keep the Vercel project link (saved at .vercel/ in the repo root, git-ignored) so `vercel deploy out --prod` works.
if (fs.existsSync(".vercel/project.json")) {
  fs.mkdirSync("out/.vercel", { recursive: true });
  fs.copyFileSync(".vercel/project.json", "out/.vercel/project.json");
}
// /og only exists to draw public/og.png (npm run og:image); don't publish it.
if (process.env.KEEP_OG !== "1") fs.rmSync("out/og", { recursive: true, force: true });

// The router asks for segment data as flat names (__next.a.b.__PAGE__.txt); the export writes them nested
// (__next.a/b/__PAGE__.txt). Add the flat copies so any static host serves them without rewrite rules.
function flatten(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (!e.isDirectory()) continue;
    if (e.name.startsWith("__next.")) {
      const walk = (d, prefix) => {
        for (const f of fs.readdirSync(d, { withFileTypes: true })) {
          if (f.isDirectory()) walk(`${d}/${f.name}`, `${prefix}.${f.name}`);
          else fs.copyFileSync(`${d}/${f.name}`, `${dir}/${prefix}.${f.name}`);
        }
      };
      walk(p, e.name);
    } else flatten(p);
  }
}
flatten("out");
console.log("Static site written to ./out");
