# Understanding the Backend (`Hono` + `SQLite` / `Cloudflare D1`)

This guide walks through every piece of **KVizzing Arena**'s backend (`backend/`), designed to be small enough to read end-to-end in **10 minutes** (~290 lines of TypeScript total) while following real production patterns.

---

## 1. The Big Picture (Request Flow)

```text
Friend's Phone Browser               Hono API Router                SQLite / Cloudflare D1
──────────────────────               ───────────────                ──────────────────────
1. Opens Home Page       ──GET───►   GET /api/packs      ──SQL───►  SELECT * FROM packs
                                     (returns metadata,
                                      hides answers!)

2. Host clicks           ──POST──►   POST /api/rooms     ──SQL───►  SELECT payload_json FROM packs
   "Create Room"                     (generates 'KV42')             INSERT INTO rooms (version=1)

3. Friend enters         ──POST──►   POST /api/rooms/    ──SQL───►  SELECT state_json, version
   code 'KV42'                        KV42/action                   applyRoomAction('join')
                                                                    UPDATE rooms SET version=version+1

4. Live Sync Loop        ──GET───►   GET /api/rooms/     ──SQL───►  If row.version == sinceVersion:
   (?sinceVersion=2)                  KV42?sinceVersion=2             return { unchanged: true } (tiny!)
                                                                    Else:
                                                                      return sanitizeRoomForClient(state)
```

---

## 2. Why Two Tables Are Enough (`backend/schema.sql`)

Instead of over-engineering 12 normalized join tables for a quiz game:
1. **`packs` table:** Stores queryable columns (`id`, `title`, `format`, `difficulty`, `question_count`) as normal SQL columns so `SELECT ... WHERE format = 'pounce_bounce'` uses an index (`idx_packs_format`), while keeping the nested round/category structure inside `payload_json`.
2. **`rooms` table:** Stores each active match by its 4-character room code (`PRIMARY KEY`), a monotonically increasing `version` integer, and `state_json`.

---

## 3. Zero Code Duplication Between Local Dev & Free Cloud (`backend/db-adapter.ts`)

Beginners often write one Express + `better-sqlite3` server for local development and then rewrite everything when deploying to Cloudflare Workers.

Look at **`backend/db-adapter.ts`** (~50 lines):
- Defines one tiny 3-method interface (`queryAll`, `queryOne`, `execute`).
- **`NodeSqliteAdapter`** wraps Node 22+'s built-in `node:sqlite` (`DatabaseSync`) — so `npm run dev` works offline on your laptop with zero Docker or cloud login.
- **`CloudflareD1Adapter`** wraps Cloudflare's `env.DB` (`D1Database`) — so **`backend/routes.ts` doesn't change a single line of SQL** when deployed to Cloudflare's free global edge!

---

## 4. Never Trust the Client (`sanitizeRoomForClient`)

If your API sent raw `pack.payload` to the browser, anyone pressing `F12 -> Network` could read every upcoming answer and every friend's secret Pounce!

Inside `src/core/game-engine.js` (`sanitizeRoomForClient`):
- Upcoming answers stay strictly inside `rooms.state_json` in SQLite on the server.
- During the **Pounce** phase, Player B's browser only receives `{ submitted: true }` for Player C — never Player C's typed text — until the question resolves and `revealedAnswer` is published.

---

## 5. Deploying to Cloudflare Workers + D1 for $0/Month

Cloudflare's free tier includes **100,000 API requests/day** and **5 GB of D1 SQLite storage** (no credit card required):

```bash
# 1. Log in to your free Cloudflare account
npx wrangler login

# 2. Create the serverless SQLite database (paste the printed database_id into wrangler.toml)
npx wrangler d1 create kvizzing-db

# 3. Create tables & seed all BuzzGrid + KVizzing packs on Cloudflare's edge
npx wrangler d1 execute kvizzing-db --remote --file=backend/schema.sql
npx wrangler d1 execute kvizzing-db --remote --file=backend/seed.sql

# 4. Deploy the Hono Worker globally
npm run cf:deploy
```
