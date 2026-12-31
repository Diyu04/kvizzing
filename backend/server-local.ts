/**
 * Local Full-Stack Dev Server (`npm run dev` -> http://127.0.0.1:8777)
 * Boots Node's built-in `node:sqlite` on `backend/kvizzing.db`, applies `schema.sql` + `seed.sql`,
 * mounts the exact same Hono `/api` routes used on Cloudflare Workers, and serves the web frontend!
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
// @ts-ignore - built into Node 22.5+ / Node 26
import { DatabaseSync } from "node:sqlite";
import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { NodeSqliteAdapter } from "./db-adapter.js";
import { createApiRoutes } from "./routes.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, "..");
const DB_PATH = process.env.KVIZZING_DB_PATH || join(__dirname, "kvizzing.db");
const CORPUS_DB_PATH = join(__dirname, "channel_corpus.db");
const PORT = Number(process.env.PORT || 8777);

const sqlite = new DatabaseSync(DB_PATH);
const corpusSqlite = existsSync(CORPUS_DB_PATH) ? new DatabaseSync(CORPUS_DB_PATH) : null;
sqlite.exec(readFileSync(join(__dirname, "schema.sql"), "utf8"));

const existingPacks = sqlite.prepare("SELECT COUNT(*) AS cnt FROM packs").get() as { cnt: number };
if ((existingPacks?.cnt ?? 0) === 0) {
  sqlite.exec(readFileSync(join(__dirname, "seed.sql"), "utf8"));
  console.log("Seeded SQLite database with initial BuzzGrid + KVizzing packs.");
}

const adapter = new NodeSqliteAdapter(sqlite);
const app = new Hono();

// Search across all 759 harvested @KumarVarunOfficial episode transcripts!
app.get("/api/corpus", (c) => {
  if (!corpusSqlite) return c.json({ available: false, episodes: [] });
  const q = (c.req.query("q") || "").trim();
  const series = (c.req.query("series") || "").trim();

  let sql =
    "SELECT video_id, title, playlist_title, duration_sec, view_count, publish_date, status, substr(transcript_text, 1, 240) AS preview FROM videos WHERE status = 'ok' AND duration_sec >= 300";
  const params: string[] = [];
  if (series) {
    sql += " AND playlist_title = ?";
    params.push(series);
  }
  if (q) {
    sql += " AND (title LIKE ? OR transcript_text LIKE ?)";
    params.push(`%${q}%`, `%${q}%`);
  }
  sql += " ORDER BY view_count DESC LIMIT 24";
  const rows = corpusSqlite.prepare(sql).all(...params);
  return c.json({ available: true, episodes: rows });
});

app.route("/api", createApiRoutes(() => adapter));

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
};

app.get("*", (c) => {
  const reqPath = c.req.path === "/" ? "/index.html" : c.req.path;
  const safePath = join(ROOT, normalize(reqPath));
  if (
    !safePath.startsWith(ROOT) ||
    safePath.startsWith(join(ROOT, "backend")) ||
    !existsSync(safePath) ||
    statSync(safePath).isDirectory()
  ) {
    return c.text("Not Found", 404);
  }
  const ext = extname(safePath);
  return new Response(readFileSync(safePath), {
    headers: { "content-type": MIME[ext] || "application/octet-stream" },
  });
});

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, () => {
  console.log(`KVizzing Arena running locally (Hono + SQLite DB) -> http://127.0.0.1:${PORT}`);
});
