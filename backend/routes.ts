import { Hono } from "hono";
import { cors } from "hono/cors";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { SqlDb } from "./db-adapter.js";
// @ts-ignore - shared pure JS modules
import { isAnswerMatch } from "../src/core/matcher.js";
// @ts-ignore
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
} from "../src/core/game-engine.js";

const FORMATS = ["buzz_grid", "pounce_bounce", "progressive_connect", "rapid_buzzer"] as const;

const CreatePackSchema = z.object({
  id: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
  title: z.string().min(3).max(120),
  format: z.enum(FORMATS),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  thumbnail: z.string().max(8).default("🎙️"),
  description: z.string().min(5).max(500),
  source_tag: z.string().max(60).default("Community QM"),
  question_count: z.number().int().min(1).max(100),
  payload: z.record(z.any()),
});

const CreateRoomSchema = z.object({
  packId: z.string().min(1),
  hostId: z.string().min(2).max(64),
  hostName: z.string().min(1).max(28),
  isPublic: z.boolean().default(true),
});

const ActionSchema = z.object({
  playerId: z.string().min(2).max(64),
  type: z.string().min(2).max(40),
}).passthrough();

const SyncPlayerSchema = z.object({
  playerId: z.string().min(2).max(64),
  displayName: z.string().min(1).max(32),
  avatar: z.string().max(8).default("🎤"),
  careerXp: z.number().int().min(0),
  matchesPlayed: z.number().int().min(0),
  matchesWon: z.number().int().min(0),
  pounceHits: z.number().int().min(0),
  badges: z.array(z.string()).max(20),
});

const CreatePostSchema = z.object({
  kind: z.enum(["funda_clue", "discussion"]),
  authorId: z.string().min(2).max(64),
  authorName: z.string().min(1).max(32),
  authorRank: z.string().max(48).default("🎟️ Open-Mic"),
  topicTag: z.string().min(2).max(32).default("#WorkableHai"),
  title: z.string().min(3).max(120),
  body: z.string().min(8).max(1200),
  fundaHint: z.string().max(200).optional(),
  canonicalAnswer: z.string().max(80).optional(),
});

const SolvePostSchema = z.object({
  guess: z.string().min(1).max(80),
});

const ReactPostSchema = z.object({
  reaction: z.enum(["fire", "laugh", "brain"]),
});

const ReplyPostSchema = z.object({
  authorName: z.string().min(1).max(32),
  body: z.string().min(1).max(400),
});

function randomRoomCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

async function rebuildCommunityAddaPack(db: SqlDb) {
  const clues = await db.queryAll<any>(
    "SELECT author_name, title, body, funda_hint, canonical_answer FROM community_posts WHERE kind = 'funda_clue' AND canonical_answer IS NOT NULL AND canonical_answer != '' ORDER BY id DESC LIMIT 12"
  );
  if (clues.length < 2) return;

  const payload = {
    pouncePoints: 10,
    pouncePenalty: -5,
    directPoints: 10,
    infibounce: true,
    questions: clues.map((c) => ({
      clue: c.body,
      fundaHint: c.funda_hint || `Submitted by QM ${c.author_name}`,
      answer: c.canonical_answer,
      aliases: [],
    })),
  };

  await db.execute(
    `INSERT OR REPLACE INTO packs
     (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at)
     VALUES (?, ?, 'pounce_bounce', 'medium', '🌟', ?, 'Community Adda QMs', ?, ?, ?)`,
    [
      "community-adda-live-pack",
      `KVizzers Community Adda · Fan-Submitted Pack (${clues.length} Qs)`,
      "Live auto-compiled pack built from workable Funda clues submitted by fans in the KVizzers Adda!",
      clues.length,
      JSON.stringify(payload),
      new Date().toISOString(),
    ]
  );
}

export function createApiRoutes(getDb: (c: any) => SqlDb) {
  const api = new Hono();
  api.use("*", cors());

  api.get("/health", async (c) => {
    const db = getDb(c);
    const packRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM packs");
    const roomRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM rooms");
    const postRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM community_posts");
    const archRow = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM episodes_archive");
    return c.json({
      ok: true,
      engine: "Hono + SQLite / Cloudflare D1",
      packsInDb: packRow?.cnt ?? 0,
      activeRoomsInDb: roomRow?.cnt ?? 0,
      communityPostsInDb: postRow?.cnt ?? 0,
      archivedEpisodesInDb: archRow?.cnt ?? 0,
    });
  });

  // Portable D1 / SQLite Episode Search across @KumarVarunOfficial archive!
  api.get("/corpus", async (c) => {
    const db = getDb(c);
    const q = (c.req.query("q") || "").trim();
    if (!q) {
      const top = await db.queryAll(
        "SELECT video_id, title, playlist_title, duration_sec, view_count FROM episodes_archive ORDER BY view_count DESC LIMIT 18"
      );
      return c.json({ available: true, episodes: top });
    }
    const like = `%${q}%`;
    const hits = await db.queryAll(
      "SELECT video_id, title, playlist_title, duration_sec, view_count FROM episodes_archive WHERE title LIKE ? OR playlist_title LIKE ? OR search_Snippet LIKE ? ORDER BY view_count DESC LIMIT 24",
      [like, like, like]
    );
    return c.json({ available: true, episodes: hits });
  });

  api.get("/packs", async (c) => {
    const db = getDb(c);
    const fmt = c.req.query("format");
    const rows = fmt
      ? await db.queryAll(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, created_at FROM packs WHERE format = ? ORDER BY created_at DESC, id ASC",
          [fmt]
        )
      : await db.queryAll(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, created_at FROM packs ORDER BY CASE WHEN id = 'community-adda-live-pack' THEN 0 ELSE 1 END, id ASC"
        );
    return c.json({ packs: rows });
  });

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

  // ==========================================================================
  // COMMUNITY ADDA FEED, PLAYABLE FAN CLUES, REACTIONS & OPEN LOBBIES
  // ==========================================================================
  api.get("/community", async (c) => {
    const db = getDb(c);
    const posts = await db.queryAll<any>(
      `SELECT id, kind, author_name, author_rank, topic_tag, title, body, funda_hint,
              solve_count, fire_count, laugh_count, brain_count, created_at
       FROM community_posts
       ORDER BY id DESC LIMIT 30`
    );
    const replies = await db.queryAll<any>(
      "SELECT id, post_id, author_name, body, created_at FROM community_replies ORDER BY id ASC"
    );
    const byPost = new Map<number, any[]>();
    for (const r of replies) {
      const arr = byPost.get(r.post_id) || [];
      arr.push(r);
      byPost.set(r.post_id, arr);
    }

    // Active open rooms updated in the last 45 minutes waiting in lobby!
    const cutoff = Date.now() - 45 * 60_000;
    const openRoomRows = await db.queryAll<any>(
      "SELECT code, format, state_json, updated_at FROM rooms WHERE status = 'lobby' AND is_public = 1 AND updated_at > ? ORDER BY updated_at DESC LIMIT 8",
      [cutoff]
    );
    const openLobbies = openRoomRows.map((r) => {
      const st = JSON.parse(r.state_json);
      return {
        code: r.code,
        packTitle: st.packTitle,
        format: r.format,
        hostName: st.players?.[0]?.name || "Host",
        playerCount: st.players?.length || 1,
      };
    });

    return c.json({
      openLobbies,
      posts: posts.map((p) => ({ ...p, replies: byPost.get(p.id) || [] })),
    });
  });

  api.post("/community/posts", zValidator("json", CreatePostSchema), async (c) => {
    const db = getDb(c);
    const b = c.req.valid("json");
    if (b.kind === "funda_clue" && (!b.canonicalAnswer || !b.canonicalAnswer.trim())) {
      return c.json({ error: "Funda clues must include the canonical answer!" }, 400);
    }

    await db.execute(
      `INSERT INTO community_posts
       (kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint, canonical_answer, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.kind,
        b.authorId,
        b.authorName,
        b.authorRank,
        b.topicTag,
        b.title,
        b.body,
        b.fundaHint || null,
        b.kind === "funda_clue" ? b.canonicalAnswer!.trim() : null,
        new Date().toISOString(),
      ]
    );

    if (b.kind === "funda_clue") {
      await db.execute(
        "UPDATE players SET qm_karma = qm_karma + 10 WHERE player_id = ?",
        [b.authorId]
      );
      await rebuildCommunityAddaPack(db);
    }

    return c.json({ ok: true }, 201);
  });

  api.post("/community/posts/:id/solve", zValidator("json", SolvePostSchema), async (c) => {
    const db = getDb(c);
    const postId = Number(c.req.param("id"));
    const { guess } = c.req.valid("json");

    const row = await db.queryOne<any>(
      "SELECT canonical_answer FROM community_posts WHERE id = ? AND kind = 'funda_clue'",
      [postId]
    );
    if (!row || !row.canonical_answer) return c.json({ error: "Clue not found" }, 404);

    const correct = isAnswerMatch(guess, row.canonical_answer, []);
    if (correct) {
      await db.execute("UPDATE community_posts SET solve_count = solve_count + 1 WHERE id = ?", [postId]);
      return c.json({ correct: true, answer: row.canonical_answer });
    }
    return c.json({ correct: false });
  });

  api.post("/community/posts/:id/react", zValidator("json", ReactPostSchema), async (c) => {
    const db = getDb(c);
    const postId = Number(c.req.param("id"));
    const { reaction } = c.req.valid("json");
    const col = reaction === "fire" ? "fire_count" : reaction === "laugh" ? "laugh_count" : "brain_count";
    await db.execute(`UPDATE community_posts SET ${col} = ${col} + 1 WHERE id = ?`, [postId]);
    return c.json({ ok: true });
  });

  api.post("/community/posts/:id/reply", zValidator("json", ReplyPostSchema), async (c) => {
    const db = getDb(c);
    const postId = Number(c.req.param("id"));
    const { authorName, body } = c.req.valid("json");
    await db.execute(
      "INSERT INTO community_replies (post_id, author_name, body, created_at) VALUES (?, ?, ?, ?)",
      [postId, authorName, body, new Date().toISOString()]
    );
    return c.json({ ok: true }, 201);
  });

  // ==========================================================================
  // LEADERBOARD & ROOMS
  // ==========================================================================
  api.get("/leaderboard", async (c) => {
    const db = getDb(c);
    const topPlayers = await db.queryAll(
      "SELECT player_id, display_name, avatar, career_xp, qm_karma, matches_played, matches_won, pounce_hits, badges_json FROM players ORDER BY career_xp DESC LIMIT 20"
    );
    const recentMatches = await db.queryAll(
      "SELECT room_code, pack_title, format, winner_name, winner_score, player_count, finished_at FROM match_history ORDER BY id DESC LIMIT 10"
    );
    return c.json({ topPlayers, recentMatches });
  });

  api.post("/players/sync", zValidator("json", SyncPlayerSchema), async (c) => {
    const db = getDb(c);
    const p = c.req.valid("json");
    await db.execute(
      `INSERT INTO players (player_id, display_name, avatar, career_xp, matches_played, matches_won, pounce_hits, badges_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(player_id) DO UPDATE SET
         display_name = excluded.display_name,
         avatar = excluded.avatar,
         career_xp = MAX(players.career_xp, excluded.career_xp),
         matches_played = MAX(players.matches_played, excluded.matches_played),
         matches_won = MAX(players.matches_won, excluded.matches_won),
         pounce_hits = MAX(players.pounce_hits, excluded.pounce_hits),
         badges_json = excluded.badges_json,
         updated_at = excluded.updated_at`,
      [
        p.playerId,
        p.displayName,
        p.avatar,
        p.careerXp,
        p.matchesPlayed,
        p.matchesWon,
        p.pounceHits,
        JSON.stringify(p.badges),
        Date.now(),
      ]
    );
    return c.json({ ok: true });
  });

  api.post("/rooms", zValidator("json", CreateRoomSchema), async (c) => {
    const db = getDb(c);
    const now = Date.now();
    await db.execute("DELETE FROM rooms WHERE updated_at < ?", [now - 86_400_000]);

    const { packId, hostId, hostName, isPublic } = c.req.valid("json");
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

    await db.execute(
      `INSERT INTO rooms (code, pack_id, format, host_token, is_public, status, state_json, version, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [code, packRow.id, packRow.format, hostId, isPublic ? 1 : 0, state.status, JSON.stringify(state), now]
    );

    return c.json({
      code,
      version: 1,
      room: sanitizeRoomForClient(state, hostId),
    });
  });

  api.get("/rooms/:code", async (c) => {
    const db = getDb(c);
    const code = c.req.param("code").toUpperCase();
    const since = Number(c.req.query("sinceVersion") || "0");
    const viewerId = c.req.query("playerId") || undefined;

    const row = await db.queryOne<any>(
      "SELECT state_json, version FROM rooms WHERE code = ?",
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

  api.post("/rooms/:code/action", zValidator("json", ActionSchema), async (c) => {
    const db = getDb(c);
    const code = c.req.param("code").toUpperCase();
    const action = c.req.valid("json");

    const row = await db.queryOne<any>(
      "SELECT status, state_json, version FROM rooms WHERE code = ?",
      [code]
    );
    if (!row) return c.json({ error: "Room not found" }, 404);

    const prevStatus = row.status;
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

    if (prevStatus !== "finished" && state.status === "finished" && state.players.length > 0) {
      const sorted = [...state.players].sort((a: any, b: any) => b.score - a.score);
      await db.execute(
        `INSERT INTO match_history (room_code, pack_id, pack_title, format, winner_name, winner_score, player_count, finished_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          code,
          state.packId,
          state.packTitle,
          state.format,
          sorted[0].name,
          sorted[0].score,
          state.players.length,
          new Date().toISOString(),
        ]
      );
    }

    return c.json({
      version: nextVersion,
      room: sanitizeRoomForClient(state, action.playerId),
    });
  });

  return api;
}
