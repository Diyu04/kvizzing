/**
 * Cloudflare Pages Functions catch-all (`functions/api/[[route]].ts`).
 * Deploying this repo to Cloudflare Pages (`kvizzing-arena.pages.dev`) serves
 * BOTH the static frontend AND all `/api/*` Hono + D1 SQLite routes on one free domain!
 */
import { handle } from "hono/cloudflare-pages";
import app from "../../backend/worker.js";

export const onRequest = handle(app);
