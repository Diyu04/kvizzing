/**
 * Local Full-Stack Dev Server (`npm run dev` -> http://127.0.0.1:8777)
 * Uses the exact same Hono `/api` routes & SQLite schema as Cloudflare Workers + D1!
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
const PORT = Number(process.env.PORT || 8777);

const sqlite = new DatabaseSync(DB_PATH);
sqlite.exec(readFileSync(join(__dirname, "schema.sql"), "utf8"));

const existingPacks = sqlite.prepare("SELECT COUNT(*) AS cnt FROM packs").get() as { cnt: number };
if ((existingPacks?.cnt ?? 0) === 0) {
  sqlite.exec(readFileSync(join(__dirname, "seed.sql"), "utf8"));
  console.log("Seeded SQLite database with curated KVizzing packs, Adda posts & episode archive.");
}

const adapter = new NodeSqliteAdapter(sqlite);
const app = new Hono();

app.route(
  "/api",
  createApiRoutes(
    () => adapter,
    () => ({
      googleClientId: process.env.GOOGLE_CLIENT_ID || "",
      sessionSecret: process.env.SESSION_SECRET || "local-dev-kvizzing-secret",
      allowDevLogin: true,
    })
  )
);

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
  if (!safePath.startsWith(ROOT) || safePath.startsWith(join(ROOT, "backend"))) {
    return c.text("Not Found", 404);
  }
  if (existsSync(safePath) && !statSync(safePath).isDirectory()) {
    const ext = extname(safePath);
    return new Response(readFileSync(safePath), {
      headers: { "content-type": MIME[ext] || "application/octet-stream" },
    });
  }
  // SPA fallback for clean client-side routes (/adda, /hall-of-fame, /u/:handle, /room/:code, etc.)
  if (!extname(reqPath)) {
    return new Response(readFileSync(join(ROOT, "index.html")), {
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
  return c.text("Not Found", 404);
});

serve({ fetch: app.fetch, port: PORT, hostname: "127.0.0.1" }, () => {
  console.log(`KVizzing Arena running locally (Hono + SQLite DB) -> http://127.0.0.1:${PORT}`);
});
