import { Hono } from "hono";
import { cors } from "hono/cors";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { SqlDb } from "./db-adapter.js";
// @ts-ignore - shared pure JS game engine (zero duplication between server & fallback)
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "../src/core/game-engine.js";

const CreatePackSchema = z.object({
  id: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().min(3).max(120),
  format: z.enum(["buzz_grid", "pounce_bounce", "progressive_connect"]),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  thumbnail: z.string().max(8).default("🎙️"),
  description: z.string().min(5).max(500),
  source_tag: z.string().max(60).default("Custom Upload"),
  question_count: z.number().int().min(1).max(100),
  payload: z.record(z.any()),
});

const CreateRoomSchema = z.object({
  packId: z.string().min(1),
  hostId: z.string().min(2).max(64),
  hostName: z.string().min(1).max(24),
});

const ActionSchema = z.object({
  playerId: z.string().min(2).max(64),
  type: z.string().min(2).max(40),
}).passthrough();

function randomRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function createApiRoutes(getDb: (c: any) => SqlDb) {
  const api = new Hono();
  api.use("*", cors());

  // 1. Health & SQLite stats
  api.get("/health", async (c) => {
    const db = getDb(c);
    const packRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM packs");
    const roomRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM rooms");
    return c.json({
      ok: true,
      engine: "Hono + SQLite / Cloudflare D1",
      packsInDb: packRow?.cnt ?? 0,
      activeRoomsInDb: roomRow?.cnt ?? 0,
    });
  });

  // 2. List quiz packs stored in SQLite (with optional ?format= filter)
  api.get("/packs", async (c) => {
    const db = getDb(c);
    const fmt = c.req.query("format");
    const rows = fmt
      ? await db.queryAll(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, created_at FROM packs WHERE format = ? ORDER BY created_at DESC, id ASC",
          [fmt]
        )
      : await db.queryAll(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, created_at FROM packs ORDER BY id ASC"
        );
    return c.json({ packs: rows });
  });

  // 3. Upload / save a new quiz pack into SQLite
  api.post("/packs", zValidator("json", CreatePackSchema), async (c) => {
    const db = getDb(c);
    const body = c.req.valid("json");
    await db.execute(
      `INSERT OR REPLACE INTO packs
       (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        body.id,
        body.title,
        body.format,
        body.difficulty,
        body.thumbnail,
        body.description,
        body.source_tag,
        body.question_count,
        JSON.stringify(body.payload),
        new Date().toISOString(),
      ]
    );
    return c.json({ ok: true, id: body.id }, 201);
  });

  // 4. Create a zero-login multiplayer room backed by SQLite
  api.post("/rooms", zValidator("json", CreateRoomSchema), async (c) => {
    const db = getDb(c);
    const { packId, hostId, hostName } = c.req.valid("json");
    const packRow = await db.queryOne<any>("SELECT * FROM packs WHERE id = ?", [packId]);
    if (!packRow) return c.json({ error: "Pack not found in DB" }, 404);

    let code = randomRoomCode();
    for (let i = 0; i < 5; i++) {
      const exists = await db.queryOne("SELECT code FROM rooms WHERE code = ?", [code]);
      if (!exists) break;
      code = randomRoomCode();
    }

    const state = createInitialRoomState(
      code,
      {
        id: packRow.id,
        title: packRow.title,
        format: packRow.format,
        payload: JSON.parse(packRow.payload_json),
      },
      hostId,
      hostName
    );

    const now = Date.now();
    await db.execute(
      `INSERT INTO rooms (code, pack_id, format, host_token, status, state_json, version, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
      [code, packRow.id, packRow.format, hostId, state.status, JSON.stringify(state), now]
    );

    return c.json({
      code,
      version: 1,
      room: sanitizeRoomForClient(state, hostId),
    });
  });

  // 5. Poll / sync room state (supports lightweight ?sinceVersion=N short-circuit!)
  api.get("/rooms/:code", async (c) => {
    const db = getDb(c);
    const code = c.req.param("code").toUpperCase();
    const since = Number(c.req.query("sinceVersion") || "0");
    const viewerId = c.req.query("playerId") || undefined;

    const row = await db.queryOne<any>(
      "SELECT state_json, version, updated_at FROM rooms WHERE code = ?",
      [code]
    );
    if (!row) return c.json({ error: "Room not found" }, 404);

    if (since > 0 && row.version === since) {
      return c.json({ unchanged: true, version: row.version });
    }

    const state = JSON.parse(row.state_json);
    return c.json({
      unchanged: false,
      version: row.version,
      room: sanitizeRoomForClient(state, viewerId),
    });
  });

  // 6. Execute a room/game action (join, buzz, submit_answer, submit_pounce, reveal_clue, etc.)
  api.post("/rooms/:code/action", zValidator("json", ActionSchema), async (c) => {
    const db = getDb(c);
    const code = c.req.param("code").toUpperCase();
    const action = c.req.valid("json");

    const row = await db.queryOne<any>(
      "SELECT state_json, version FROM rooms WHERE code = ?",
      [code]
    );
    if (!row) return c.json({ error: "Room not found" }, 404);

    let state = JSON.parse(row.state_json);
    try {
      state = applyRoomAction(state, action.playerId, action as any);
    } catch (err: any) {
      return c.json({ error: err.message || "Invalid action" }, 400);
    }

    const nextVersion = Number(row.version) + 1;
    await db.execute(
      "UPDATE rooms SET status = ?, state_json = ?, version = ?, updated_at = ? WHERE code = ?",
      [state.status, JSON.stringify(state), nextVersion, Date.now(), code]
    );

    return c.json({
      version: nextVersion,
      room: sanitizeRoomForClient(state, action.playerId),
    });
  });

  return api;
}
