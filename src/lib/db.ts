import "server-only";
import { MIGRATIONS } from "./migrations";

type Row = Record<string, unknown>;
export interface Db {
  query<T = Row>(text: string, params?: unknown[]): Promise<T[]>;
}

const g = globalThis as unknown as { __ttDb?: Promise<Db> };

async function create(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  let db: Db;
  if (url) {
    const postgres = (await import("postgres")).default;
    const sql = postgres(url, { prepare: false, max: 5 });
    db = { query: async (t, p = []) => (await sql.unsafe(t, p as never[])) as never };
  } else {
    const { PGlite } = await import("@electric-sql/pglite");
    const { mkdirSync } = await import("node:fs");
    const dir = process.env.PGLITE_DIR ?? ".data/pglite";
    mkdirSync(dir, { recursive: true });
    const pg = new PGlite(dir);
    await pg.waitReady;
    db = { query: async (t, p = []) => (await pg.query(t, p)).rows as never };
  }
  await migrate(db);
  return db;
}

async function migrate(db: Db) {
  await db.query(`create table if not exists _migrations (id int primary key, applied_at timestamptz not null default now())`);
  const done = new Set((await db.query<{ id: number }>(`select id from _migrations`)).map((r) => Number(r.id)));
  for (const [i, sql] of MIGRATIONS.entries()) {
    if (done.has(i + 1)) continue;
    for (const stmt of sql.split(/;\s*\n/).map((s) => s.trim()).filter(Boolean)) await db.query(stmt);
    await db.query(`insert into _migrations (id) values ($1)`, [i + 1]);
  }
}

export function db(): Promise<Db> {
  if (!g.__ttDb) {
    g.__ttDb = create();
    g.__ttDb.catch(() => { g.__ttDb = undefined; }); // a failed start is retried on the next request
  }
  return g.__ttDb;
}

export async function q<T = Row>(text: string, params: unknown[] = []): Promise<T[]> {
  return (await db()).query<T>(text, params);
}

export async function one<T = Row>(text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(text, params))[0];
}
