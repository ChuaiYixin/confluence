// Builds public/demo/seed.db, the starting data of the static site, from a local database of real Base Sepolia
// runs (orders, payments, refunds, settlements with their real transaction hashes).
//   npm run demo:db [-- path/to/source.db]
// Deposit addresses for new orders are derived here from PLATFORM_MNEMONIC; only the addresses ship.
import fs from "node:fs";
import path from "node:path";
import { createClient } from "@libsql/client";
import { getAddress } from "viem";
import { mnemonicToAccount } from "viem/accounts";
import { loadEnv } from "../src/lib/env";

loadEnv();

const SOURCE = process.argv[2] ?? "data/backups/app-before-product-ui-2026-11-06.db";
const OUT = "public/demo/seed.db";
/** Start well past every index the local app has used, so the site never shows a reused deposit address. */
const FIRST_INDEX = 200;
const ADDRESS_COUNT = 400;

async function main() {
  const m = process.env.PLATFORM_MNEMONIC?.trim();
  if (!m) throw new Error("PLATFORM_MNEMONIC missing from .env");
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.rmSync(OUT, { force: true });
  const src = createClient({ url: `file:${SOURCE}` });
  await src.execute({ sql: "VACUUM INTO ?", args: [path.resolve(OUT)] });
  src.close();

  process.env.DATABASE_URL = `file:${OUT}`;
  const { runMigrations } = await import("../src/db/migrate");
  await runMigrations();
  const { getClient } = await import("../src/db/client");
  const c = getClient();

  // Settings: drop per-run state, point webhooks at the receiver the site answers in the browser.
  await c.execute("DELETE FROM settings WHERE key LIKE 'gasless:%' OR key = 'worker:heartbeat'");
  await c.execute("UPDATE settings SET value = '' WHERE key = 'scan_gap:base-sepolia'");
  const merchant = JSON.parse(((await c.execute("SELECT value FROM settings WHERE key = 'merchant'")).rows[0]?.value as string) ?? "{}");
  merchant.webhookUrl = "/api/webhook-receiver/webhook";
  merchant.mockEndpointFailing = false;
  await c.execute({ sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('merchant', ?)", args: [JSON.stringify(merchant)] });
  await c.execute("UPDATE webhook_deliveries SET url = '/api/webhook-receiver/webhook'");

  const list = Array.from({ length: ADDRESS_COUNT }, (_, i) => mnemonicToAccount(m, { addressIndex: FIRST_INDEX + i }).address);
  const sponsor = mnemonicToAccount(m, { addressIndex: 0 }).address;
  await c.execute({ sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('next_derivation_index', ?)", args: [String(FIRST_INDEX)] });
  await c.execute({ sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('static:addresses', ?)", args: [JSON.stringify({ start: FIRST_INDEX, list, sponsor })] });

  // Transactions that exist on the public explorer; everything later happens on the visitor's in-browser chain.
  const pub = (await c.execute("SELECT tx_hash FROM transfers WHERE simulated = 0 UNION SELECT tx_hash FROM refunds WHERE tx_hash LIKE '0x%' AND method != 'simulated'")).rows.map((r) => r.tx_hash as string);
  await c.execute({ sql: "INSERT OR REPLACE INTO settings (key, value) VALUES ('static:public-tx', ?)", args: [JSON.stringify(pub)] });

  // Older rows carry wording from earlier builds of the app; bring them in line with what the app writes today.
  const rewrites: [string, string, string, string][] = [
    // [table, column, find (LIKE-free literal), replace]
    ["activity", "message", " (Local demo list (simulated))", " (Internal screening list)"],
    ["refunds", "screening_result", " (Local demo list (simulated))", " (Internal screening list)"],
    ["activity", "message", " [simulated]", ""],
    ["activity", "message", "Buyer notified by email (simulated).", "Buyer notified by email."],
    ["activity", "message", " (simulated)", ""],
    ["exceptions", "resolution", " (simulated)", ""],
    ["exceptions", "note", "Demo: sanctioned entity (simulated)", "Sanctioned entity"],
    ["transfers", "screening_label", "Demo: sanctioned entity (simulated)", "Sanctioned entity"],
    ["activity", "message", "Demo: sanctioned entity", "Sanctioned entity"],
    ["activity", "message", "Demo Exchange hot wallet, simulated label", "exchange hot wallet"],
    ["activity", "message", "Demo Exchange hot wallet", "exchange hot wallet"],
    ["risk_addresses", "label", "Demo: sanctioned entity (simulated)", "Sanctioned entity"],
    ["risk_addresses", "label", "Demo: mixer-linked address (simulated)", "Mixer-linked address"],
    ["risk_addresses", "label", "Demo: stolen-funds cluster (simulated)", "Stolen-funds cluster"],
    ["webhook_deliveries", "response_body", "service unavailable (simulated outage)", "service unavailable"],
    ["mock_merchant_inbox", "body", "mock-merchant", "webhook-receiver"],
    // The site names networks without the test suffix (src/config/chains.ts).
    ["activity", "message", "on Base Sepolia", "on Base"],
  ];
  for (const [t, col, find, rep] of rewrites) await c.execute({ sql: `UPDATE "${t}" SET "${col}" = replace("${col}", ?, ?)`, args: [find, rep] });
  // Older scenario runs used sentinel addresses (0x51a1…0b0b, 0x5170…0057); match today's simulator.
  const swaps: [string, string][] = [
    ["0x51a1000000000000000000000000000000000b0b", "0xD58253898C540e9b02fEfa029CB7fA7F65e70615"],
    ["0x5170000000000000000000000000000000000057", "0x97eD6824134E151627D319e28dEA0c2d3C4483aF"],
    ["0x51a1000000000000000000000000000000000c0c", "0x59846156faBD61676e44679bC8Bc8068F59AD7c3"],
  ].flatMap(([a, b]) => [[a, b], [getAddress(a), b]] as [string, string][]);
  const tables = (await c.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'")).rows.map((r) => r.name as string);
  for (const t of tables) {
    const cols = (await c.execute(`PRAGMA table_info("${t}")`)).rows.filter((r) => String(r.type).toUpperCase() === "TEXT").map((r) => r.name as string);
    for (const col of cols) for (const [a, b] of swaps) await c.execute({ sql: `UPDATE "${t}" SET "${col}" = replace("${col}", ?, ?) WHERE "${col}" LIKE '%' || ? || '%'`, args: [a, b, a] });
  }

  // Placeholder buyer details from earlier runs.
  const people: [string, string, string][] = [
    ["Morgan Hale", "morgan.hale@example.com", "88 Grove St, Brooklyn, NY 11201, US"],
    ["Riley Chen", "riley.chen@example.com", "410 Mission St, San Francisco, CA 94105, US"],
    ["Sam Ortiz", "sam.ortiz@example.com", "23 Beacon St, Boston, MA 02108, US"],
    ["Avery Patel", "avery.patel@example.com", "1200 Pine St, Seattle, WA 98101, US"],
    ["Jordan Reyes", "jordan.reyes@example.com", "77 Lake Shore Dr, Chicago, IL 60611, US"],
    ["Hannah Brooks", "hannah.brooks@example.com", "15 Elm St, Austin, TX 78701, US"],
    ["Daniel Wu", "daniel.wu@example.com", "300 Park Ave, New York, NY 10022, US"],
    ["Grace Liu", "grace.liu@example.com", "2100 Broadway, Oakland, CA 94612, US"],
    ["Owen Clarke", "owen.clarke@example.com", "45 Peachtree St, Atlanta, GA 30303, US"],
    ["Chloe Martin", "chloe.martin@example.com", "910 Pearl St, Boulder, CO 80302, US"],
    ["Ben Foster", "ben.foster@example.com", "62 Ocean Ave, Santa Monica, CA 90402, US"],
    ["Isla Romero", "isla.romero@example.com", "18 Royal St, New Orleans, LA 70130, US"],
    ["Leo Nakamura", "leo.nakamura@example.com", "500 Pike St, Seattle, WA 98101, US"],
    ["Maya Singh", "maya.singh@example.com", "1 Market St, Philadelphia, PA 19106, US"],
    ["Nate Alvarez", "nate.alvarez@example.com", "220 Main St, Portland, OR 97204, US"],
    ["Zoe Bennett", "zoe.bennett@example.com", "77 Summer St, Boston, MA 02110, US"],
  ];
  const odd = (await c.execute("SELECT id, customer_name, customer_email FROM orders WHERE customer_name LIKE '%Test%' OR customer_name IN ('Lab User', 'Sim Buyer', 'Zero ETH Buyer', 'Casey') OR customer_email LIKE 'demo@%' OR shipping_address IN ('Simulated address', 'Test address', 'Test') ORDER BY created_at")).rows;
  for (const [i, o] of odd.entries()) {
    const keepName = !/test|lab user|sim buyer|zero eth|^casey$/i.test(o.customer_name as string);
    const [name, email, addr] = people[i % people.length];
    const n = keepName ? (o.customer_name as string) : name;
    const e = keepName ? `${(o.customer_name as string).toLowerCase().replace(/[^a-z]+/g, ".")}@example.com` : email;
    await c.execute({ sql: "UPDATE orders SET customer_name = ?, customer_email = ?, shipping_address = ?, travel_rule_json = replace(replace(travel_rule_json, ?, ?), 'demo@example.com', ?) WHERE id = ?", args: [n, e, addr, o.customer_name as string, n, e, o.id as string] });
    await c.execute({ sql: "UPDATE activity SET message = replace(message, ?, ?) WHERE order_id = ?", args: [o.customer_name as string, n, o.id as string] });
  }

  // Buyer-location gating was removed from the app (2026-12-01).
  await c.execute("DELETE FROM restricted_regions");

  await c.execute("PRAGMA journal_mode = DELETE");
  await c.execute("VACUUM");
  c.close();
  console.log(`✓ ${OUT} (${Math.round(fs.statSync(OUT).size / 1024)} KB) from ${SOURCE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
