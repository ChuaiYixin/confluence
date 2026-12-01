// Static build only (aliased over "@/db/client"): the same Drizzle schema on SQLite compiled to WebAssembly.
// The database starts from public/demo/seed.db and is saved to IndexedDB after every change, so a visitor's
// orders survive reloads and full-page navigations.
import initSqlJs, { type Database } from "sql.js";
import { drizzle } from "drizzle-orm/sql-js";
import type { LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "@/db/schema";

type Db = LibSQLDatabase<typeof schema>;

const IDB_NAME = "confluence";
const IDB_STORE = "db";
const IDB_KEY = "app.db";
/** Bump when seed.db changes shape so visitors don't keep an incompatible copy. */
export const SEED_VERSION = "2026-12-01.3";

let raw: Database | undefined;
let orm: Db | undefined;
let opening: Promise<void> | undefined;
let lastSavedChanges = -1;

function idb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(key: string): Promise<unknown> {
  const d = await idb();
  return new Promise((resolve, reject) => {
    const req = d.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(key: string, value: unknown): Promise<void> {
  const d = await idb();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function idbDelete(): Promise<void> {
  const d = await idb();
  return new Promise((resolve) => {
    const tx = d.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).delete(IDB_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

/**
 * Two differences from the libsql client the app is written against, smoothed over here:
 *  - a query with no row must give `undefined` (Drizzle's sql.js driver otherwise maps an empty row into an
 *    object of undefined fields, so `findFirst` would never be falsy);
 *  - `undefined` parameters bind as NULL instead of throwing.
 */
function libsqlCompatible(d: Database): Database {
  const fix = (params: unknown) => (Array.isArray(params) ? params.map((v) => (v === undefined ? null : v)) : params);
  const prepare = d.prepare.bind(d);
  d.prepare = ((sql: string, params?: unknown) => {
    const stmt = prepare(sql, fix(params) as never);
    const get = stmt.get.bind(stmt);
    const bind = stmt.bind.bind(stmt);
    stmt.bind = ((p?: unknown) => bind(fix(p) as never)) as typeof stmt.bind;
    // sql.js's own getAsObject calls this.get(), so build the object from the original get() here.
    stmt.getAsObject = ((p?: unknown) => {
      const row = get(fix(p) as never);
      if (!row || row.length === 0) return undefined;
      const cols = stmt.getColumnNames();
      return Object.fromEntries(cols.map((c, i) => [c, row[i]]));
    }) as unknown as typeof stmt.getAsObject;
    stmt.get = ((p?: unknown) => {
      const row = get(fix(p) as never);
      return row && row.length === 0 ? undefined : row;
    }) as typeof stmt.get;
    return stmt;
  }) as typeof d.prepare;
  return d;
}

/**
 * Drizzle 0.45's sql.js session drops the result mapper that relational queries (db.query.*) pass in, so
 * `findFirst` would return raw snake_case rows. Forward it, as the libsql session does.
 */
function keepRelationalMapping(o: Db) {
  type Session = { client: unknown; logger: unknown; prepareQuery: (...a: unknown[]) => object };
  const session = (o as unknown as { session: Session }).session;
  const original = session.prepareQuery.bind(session);
  const PreparedQuery = original({ sql: "SELECT 1", params: [] }, undefined, "all", false).constructor as new (...a: unknown[]) => object;
  session.prepareQuery = (query, fields, executeMethod, isResponseInArrayMode, customResultMapper) =>
    new PreparedQuery(session.client, query, session.logger, fields, executeMethod, isResponseInArrayMode, customResultMapper);
}

/** Opens the database once. Returns true when it was freshly created from the seed. */
export async function openStaticDb(): Promise<boolean> {
  let fresh = false;
  opening ??= (async () => {
    // Tests run this module in Node and hand in the wasm folder and seed bytes directly.
    const node = globalThis as unknown as { __confluenceWasmDir?: string; __confluenceSeed?: Uint8Array };
    const SQL = await initSqlJs({ locateFile: (f: string) => `${node.__confluenceWasmDir ?? "/sqljs"}/${f}` });
    let bytes: Uint8Array | undefined = node.__confluenceSeed;
    if (bytes) fresh = true;
    else try {
      const saved = (await idbGet(IDB_KEY)) as { version: string; bytes: Uint8Array } | undefined;
      if (saved?.version === SEED_VERSION) bytes = saved.bytes;
    } catch {
      // Private windows can refuse IndexedDB; the visitor simply starts fresh each load.
    }
    if (!bytes) {
      const res = await fetch("/demo/seed.db");
      bytes = new Uint8Array(await res.arrayBuffer());
      fresh = true;
    }
    raw = new SQL.Database(bytes);
    orm = drizzle(libsqlCompatible(raw), { schema }) as unknown as Db;
    keepRelationalMapping(orm);
  })();
  await opening;
  return fresh;
}

function totalChanges(): number {
  const r = raw!.exec("SELECT total_changes()");
  return Number(r[0]?.values[0]?.[0] ?? 0);
}

/** Saves to IndexedDB if anything changed since the last save. Returns whether it saved. */
export async function persist(force = false): Promise<boolean> {
  if (!raw) return false;
  const n = totalChanges();
  if (!force && n === lastSavedChanges) return false;
  const bytes = raw.export(); // export() reopens the connection, which resets total_changes()
  lastSavedChanges = totalChanges();
  try {
    await idbSet(IDB_KEY, { version: SEED_VERSION, bytes });
  } catch {
    // Storage blocked: keep running in memory.
  }
  return true;
}

export function rawDb(): Database {
  if (!raw) throw new Error("Database not open yet");
  return raw;
}

export function getDb(): Db {
  if (!orm) throw new Error("Database not open yet");
  return orm;
}

export async function dbReady() {
  await openStaticDb();
}

export const db = new Proxy({} as Db, {
  get(_t, prop) {
    return (getDb() as unknown as Record<string | symbol, unknown>)[prop];
  },
});

export { schema };
