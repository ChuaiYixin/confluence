// Static build only: starts the in-browser backend once per page load.
//  1. Opens the database (saved copy, or the seed on a first visit, moved forward in time to today).
//  2. Answers /api/* requests in the browser.
//  3. Runs the worker loop the local app runs as a separate process: scan the chain, advance payments,
//     execute refunds, deliver webhooks.
import { idbDelete, openStaticDb, persist, rawDb } from "./db";
import { apiUrl, handleApi } from "./api";
import { emitChange } from "./flag";

const TICK_MS = 2000;
let booting: Promise<void> | undefined;

export function boot(): Promise<void> {
  booting ??= start();
  return booting;
}

/** Throws away this browser's copy and starts again from the seed. */
export async function resetDemo() {
  await idbDelete();
  location.reload();
}

const DAY = 86_400_000;

/** Seed data was recorded on fixed dates; shift every timestamp by whole days so the latest lands today. */
function shiftToToday() {
  const raw = rawDb();
  const latest = Number(raw.exec("SELECT max(created_at) FROM orders")[0]?.values[0]?.[0] ?? Date.now());
  const days = Math.floor((Date.now() - 60 * 60_000 - latest) / DAY);
  if (days <= 0) return;
  const delta = days * DAY;
  const tables = raw.exec("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '__drizzle%'")[0].values.map((r) => String(r[0]));
  for (const t of tables) {
    const cols = raw.exec(`PRAGMA table_info("${t}")`)[0].values.map((r) => String(r[1]));
    const timeCols = cols.filter((c) => c.endsWith("_at") || c === "block_timestamp");
    for (const c of timeCols) raw.run(`UPDATE "${t}" SET "${c}" = "${c}" + ${delta} WHERE "${c}" IS NOT NULL AND "${c}" > 1000000000000`);
    if (cols.includes("date") && t === "settlements") raw.run(`UPDATE settlements SET date = date(date, '+${days} days')`);
  }
}

async function start() {
  const fresh = await openStaticDb();
  const { setStaticAddresses } = await import("@/lib/hd");
  const { getSetting, setSetting } = await import("@/lib/settings");
  const { resetChain, latestBlock, fakeRpc } = await import("./fake-chain");
  const { registerRpc } = await import("./rpc-bridge");
  registerRpc(fakeRpc);

  if (fresh) {
    shiftToToday();
    const cursor = BigInt((await getSetting("cursor:base-sepolia")) ?? "0");
    await resetChain(cursor);
    await setSetting("scan_gap:base-sepolia", "");
    await persist(true);
  }

  const addr = JSON.parse((await getSetting("static:addresses")) ?? "{}") as { start: number; list: `0x${string}`[]; sponsor: `0x${string}` };
  setStaticAddresses(addr.start, addr.list, addr.sponsor);
  const { setKnownTx } = await import("./real-tx");
  setKnownTx(JSON.parse((await getSetting("static:public-tx")) ?? "[]"));

  const realFetch = window.fetch.bind(window);
  const ready = () => Promise.resolve();
  const after = async () => {
    await persist();
  };
  window.fetch = (input: RequestInfo | URL, init?: RequestInit) => {
    const url = apiUrl(input);
    return url ? handleApi(url, init, input, ready, after) : realFetch(input, init);
  };
  // Plain links to /api (the reconciliation CSV export) become downloads answered in the page.
  document.addEventListener("click", async (e) => {
    const a = (e.target as Element | null)?.closest?.("a[href^='/api/']") as HTMLAnchorElement | null;
    if (!a) return;
    e.preventDefault();
    const res = await window.fetch(a.getAttribute("href")!);
    const name = /filename="?([^";]+)"?/.exec(res.headers.get("content-disposition") ?? "")?.[1] ?? "export.csv";
    const href = URL.createObjectURL(await res.blob());
    const dl = Object.assign(document.createElement("a"), { href, download: name });
    dl.click();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
  });

  const { scan, evaluate, expire } = await import("@/lib/engine");
  const { processRefunds } = await import("@/lib/refunds");
  const { dispatchDueWebhooks } = await import("@/lib/webhooks");

  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      // After a long absence, don't replay hours of empty blocks: nothing was sent while the tab was closed.
      const latest = await latestBlock();
      const cursor = BigInt((await getSetting("cursor:base-sepolia")) ?? "0");
      if (latest - cursor > 20_000n) await setSetting("cursor:base-sepolia", (latest - 20n).toString());
      const r = await scan();
      await evaluate(r.latest, r.safe);
      await expire(r.latestTs);
      await processRefunds();
      await dispatchDueWebhooks();
    } catch (e) {
      console.error("[worker]", e);
    } finally {
      running = false;
    }
    // Same cadence as the local app's dashboard auto-refresh: pages re-read the database after each tick.
    if (await persist()) emitChange();
  };
  await tick();
  setInterval(tick, TICK_MS);
  window.addEventListener("pagehide", () => void persist());
}
