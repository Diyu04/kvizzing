/**
 * Thin 1-interface SQLite adapter (~50 lines) so 100% of our Hono API routes
 * and SQL queries run identically on:
 *   1. Local Node.js (`node:sqlite` DatabaseSync -> zero external setup)
 *   2. Production Cloudflare Workers (`env.DB` D1 Serverless SQLite -> $0 free tier)
 */

export interface SqlDb {
  queryAll<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | null>;
  execute(sql: string, params?: unknown[]): Promise<void>;
}

/** Adapter for Cloudflare D1 (`env.DB`) */
export class CloudflareD1Adapter implements SqlDb {
  constructor(private readonly d1: any) {}

  async queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    const res = await this.d1.prepare(sql).bind(...params).all();
    return (res.results ?? []) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const row = await this.d1.prepare(sql).bind(...params).first();
    return (row ?? null) as T | null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    await this.d1.prepare(sql).bind(...params).run();
  }
}

/** Adapter for Node 22+ built-in `node:sqlite` (`DatabaseSync`) */
export class NodeSqliteAdapter implements SqlDb {
  constructor(private readonly db: any) {}

  async queryAll<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
    return this.db.prepare(sql).all(...params) as T[];
  }

  async queryOne<T = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T | null> {
    const row = this.db.prepare(sql).get(...params);
    return (row ?? null) as T | null;
  }

  async execute(sql: string, params: unknown[] = []): Promise<void> {
    this.db.prepare(sql).run(...params);
  }
}
