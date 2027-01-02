import { Hono } from "hono";
import { cors } from "hono/cors";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import type { SqlDb } from "./db-adapter.js";
import {
  sanitizeHandleBase,
  signSessionToken,
  verifyGoogleIdToken,
  verifySessionToken,
} from "./auth.js";
// @ts-ignore - shared pure JS modules
import { isAnswerMatch } from "../src/core/matcher.js";
// @ts-ignore
import {
  applyRoomAction,
  createInitialRoomState,
  sanitizeRoomForClient,
  switchRoomPack,
} from "../src/core/game-engine.js";
// @ts-ignore
import { buildMixAndMatchPack } from "../src/core/mix-builder.js";
// @ts-ignore
import { EXACT_EPISODES } from "../src/data/exact-episodes.js";

export interface AuthRuntimeConfig {
  googleClientId: string;
  sessionSecret: string;
  allowDevLogin?: boolean;
}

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
  hostName: z.string().min(1).max(32),
  isPublic: z.boolean().default(true),
  isSolo: z.boolean().default(false),
});

const MixRoomSchema = z.object({
  format: z.enum(FORMATS),
  difficulty: z.enum(["mixed", "easy", "medium", "hard"]).default("mixed"),
  categoryIds: z.array(z.string()).max(5).optional(),
  topics: z.array(z.string()).max(8).optional(),
  count: z.number().int().min(3).max(25).optional(),
  hostId: z.string().min(2).max(64),
  hostName: z.string().min(1).max(32),
  isPublic: z.boolean().default(true),
  isSolo: z.boolean().default(false),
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
  completedPacks: z
    .record(
      z.object({
        bestScore: z.number().int(),
        stars: z.number().int().min(1).max(3),
      })
    )
    .optional(),
});

const GoogleAuthSchema = z.object({
  credential: z.string().min(20),
  guestPlayerId: z.string().max(64).optional(),
  guestXp: z.number().int().min(0).optional(),
  guestMatches: z.number().int().min(0).optional(),
  guestWins: z.number().int().min(0).optional(),
  guestPounces: z.number().int().min(0).optional(),
  guestBadges: z.array(z.string()).max(20).optional(),
});

const DevLoginSchema = z.object({
  name: z.string().min(2).max(32),
  email: z.string().email(),
  guestPlayerId: z.string().max(64).optional(),
  guestXp: z.number().int().min(0).optional(),
});

const UpdateProfileSchema = z.object({
  handle: z.string().min(3).max(20).regex(/^[a-z0-9_]+$/),
  displayName: z.string().min(1).max(28),
  avatar: z.string().min(1).max(8),
  bio: z.string().max(140),
});

const CreatePostSchema = z.object({
  kind: z.enum(["funda_clue", "discussion"]),
  authorId: z.string().min(2).max(64),
  authorName: z.string().min(1).max(36),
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
  voterId: z.string().max(64).optional(),
});

const SwitchPackSchema = z.object({
  playerId: z.string().min(2).max(64),
  packId: z.string().min(2).max(80),
});

const ReplyPostSchema = z.object({
  authorName: z.string().min(1).max(36),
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

async function getBearerSession(c: any, secret: string) {
  const authHeader = c.req.header("authorization") || "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  return verifySessionToken(token, secret);
}

async function allocateUniqueHandle(db: SqlDb, seedName: string): Promise<string> {
  const base = sanitizeHandleBase(seedName);
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = attempt === 0 ? base : `${base}_${Math.floor(10 + Math.random() * 899)}`;
    const existing = await db.queryOne("SELECT player_id FROM auth_users WHERE handle = ?", [candidate]);
    if (!existing) return candidate;
  }
  return `${base}_${Date.now().toString(36).slice(-4)}`;
}

async function upsertGoogleAccount(
  db: SqlDb,
  params: {
    sub: string;
    email: string;
    name: string;
    picture?: string;
    guestPlayerId?: string;
    guestXp?: number;
    guestMatches?: number;
    guestWins?: number;
    guestPounces?: number;
    guestBadges?: string[];
  }
) {
  const playerId = `g-${params.sub.slice(0, 28)}`;
  let existingAuth = await db.queryOne<any>(
    "SELECT * FROM auth_users WHERE google_sub = ?",
    [params.sub]
  );

  let handle = existingAuth?.handle;
  if (!existingAuth) {
    handle = await allocateUniqueHandle(db, params.name || params.email.split("@")[0]);
    await db.execute(
      `INSERT INTO auth_users (player_id, google_sub, handle, email, picture_url, bio, created_at)
       VALUES (?, ?, ?, ?, ?, 'Workable Funda Enthusiast', ?)`,
      [playerId, params.sub, handle, params.email, params.picture || null, new Date().toISOString()]
    );
  } else if (params.picture && params.picture !== existingAuth.picture_url) {
    await db.execute("UPDATE auth_users SET picture_url = ? WHERE player_id = ?", [
      params.picture,
      playerId,
    ]);
  }

  const cleanDisplay = (params.name || handle).slice(0, 26);
  const gXp = params.guestXp ?? 0;
  const gMatches = params.guestMatches ?? 0;
  const gWins = params.guestWins ?? 0;
  const gPounces = params.guestPounces ?? 0;
  const gBadges = JSON.stringify(params.guestBadges ?? []);

  await db.execute(
    `INSERT INTO players (player_id, display_name, avatar, career_xp, matches_played, matches_won, pounce_hits, badges_json, updated_at)
     VALUES (?, ?, '🎤', ?, ?, ?, ?, ?, ?)
     ON CONFLICT(player_id) DO UPDATE SET
       career_xp = MAX(players.career_xp, excluded.career_xp),
       matches_played = MAX(players.matches_played, excluded.matches_played),
       matches_won = MAX(players.matches_won, excluded.matches_won),
       pounce_hits = MAX(players.pounce_hits, excluded.pounce_hits),
       updated_at = excluded.updated_at`,
    [playerId, cleanDisplay, gXp, gMatches, gWins, gPounces, gBadges, Date.now()]
  );

  // Re-attribute any guest Adda posts created on this browser before signing in!
  if (params.guestPlayerId && params.guestPlayerId.startsWith("p-")) {
    await db.execute(
      "UPDATE community_posts SET author_id = ?, author_name = ? WHERE author_id = ?",
      [playerId, `@${handle}`, params.guestPlayerId]
    );
  }

  return loadFullUserProfile(db, playerId);
}

async function loadFullUserProfile(db: SqlDb, idOrHandle: string) {
  const cleanHandle = idOrHandle.replace(/^@/, "").toLowerCase();
  const authRow = await db.queryOne<any>(
    "SELECT * FROM auth_users WHERE player_id = ? OR handle = ?",
    [idOrHandle, cleanHandle]
  );
  const targetPlayerId = authRow?.player_id || idOrHandle;

  const playerRow = await db.queryOne<any>(
    "SELECT * FROM players WHERE player_id = ?",
    [targetPlayerId]
  );
  if (!playerRow && !authRow) return null;

  const authoredPosts = await db.queryAll<any>(
    `SELECT id, kind, topic_tag, title, body, solve_count, fire_count, laugh_count, brain_count, created_at
     FROM community_posts WHERE author_id = ? ORDER BY id DESC LIMIT 20`,
    [targetPlayerId]
  );

  const authoredPacks = await db.queryAll<any>(
    `SELECT p.id, p.title, p.format, p.question_count, p.thumbnail
     FROM pack_authors pa JOIN packs p ON p.id = pa.pack_id
     WHERE pa.author_id = ? ORDER BY pa.created_at DESC LIMIT 10`,
    [targetPlayerId]
  );

  const solvedRows = await db.queryAll<{ post_id: number }>(
    "SELECT post_id FROM player_clue_solves WHERE player_id = ?",
    [targetPlayerId]
  );

  const compRows = await db.queryAll<{ pack_id: string; best_score: number; stars: number }>(
    "SELECT pack_id, best_score, stars FROM player_pack_completions WHERE player_id = ?",
    [targetPlayerId]
  );
  const completedPacks: Record<string, { bestScore: number; stars: number }> = {};
  for (const r of compRows) {
    completedPacks[r.pack_id] = { bestScore: r.best_score, stars: r.stars };
  }

  return {
    playerId: targetPlayerId,
    isVerifiedGoogle: Boolean(authRow),
    handle: authRow?.handle || null,
    pictureUrl: authRow?.picture_url || null,
    bio: authRow?.bio || "KVizzing Arena Contestant",
    joinedAt: authRow?.created_at || null,
    displayName: playerRow?.display_name || authRow?.handle || "Kvizzer",
    avatar: playerRow?.avatar || "🎤",
    careerXp: playerRow?.career_xp ?? 0,
    qmKarma: playerRow?.qm_karma ?? 0,
    matchesPlayed: playerRow?.matches_played ?? 0,
    matchesWon: playerRow?.matches_won ?? 0,
    pounceHits: playerRow?.pounce_hits ?? 0,
    badges: playerRow?.badges_json ? JSON.parse(playerRow.badges_json) : [],
    solvedPostIds: solvedRows.map((r) => r.post_id),
    completedPacks,
    authoredPosts,
    authoredPacks,
  };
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
      fundaHint: c.funda_hint || `Submitted by ${c.author_name}`,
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

let authSchemaEnsured = false;

async function ensureAuthTables(db: SqlDb) {
  if (authSchemaEnsured) return;
  await db.execute(
    `CREATE TABLE IF NOT EXISTS auth_users (
      player_id TEXT PRIMARY KEY,
      google_sub TEXT UNIQUE NOT NULL,
      handle TEXT UNIQUE NOT NULL,
      email TEXT NOT NULL,
      picture_url TEXT,
      bio TEXT NOT NULL DEFAULT 'Workable Funda Enthusiast',
      created_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS player_clue_solves (
      player_id TEXT NOT NULL,
      post_id INTEGER NOT NULL,
      solved_at TEXT NOT NULL,
      PRIMARY KEY (player_id, post_id)
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS pack_authors (
      pack_id TEXT PRIMARY KEY,
      author_id TEXT NOT NULL,
      author_handle TEXT NOT NULL,
      created_at TEXT NOT NULL
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS player_post_reactions (
      voter_id TEXT NOT NULL,
      post_id INTEGER NOT NULL,
      reaction TEXT NOT NULL,
      PRIMARY KEY (voter_id, post_id, reaction)
    )`
  );
  await db.execute(
    `CREATE TABLE IF NOT EXISTS player_pack_completions (
      player_id TEXT NOT NULL,
      pack_id TEXT NOT NULL,
      best_score INTEGER NOT NULL DEFAULT 0,
      stars INTEGER NOT NULL DEFAULT 1,
      completed_at TEXT NOT NULL,
      PRIMARY KEY (player_id, pack_id)
    )`
  );

  // Ensure Mix-and-Match sentinel + all 101+ Exact YouTube Episodes exist in D1 (run once!)
  const hasWave3b = await db.queryOne("SELECT id FROM packs WHERE id = 'community-adda-live-pack'");
  const hasMusic = await db.queryOne("SELECT id FROM packs WHERE id = 'ep-eve-music'");
  if (!hasMusic || !hasWave3b) {
    await db.execute(
      `INSERT OR REPLACE INTO packs (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at)
       VALUES ('mix-and-match', 'Custom Mix & Match Show', 'pounce_bounce', 'medium', '🎛️', 'Dynamically shuffled custom KVizzing show', 'Mix & Match Studio', 8, '{}', '2026-04-20T00:00:00Z')`
    );
    for (const ep of EXACT_EPISODES as any[]) {
      const richPayload = {
        ...ep.payload,
        videoId: ep.videoId || null,
        panelists: ep.panelists || null,
        series: ep.series || null,
        isExactEpisode: true,
      };
      await db.execute(
        `INSERT OR REPLACE INTO packs (id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-04-20T00:00:00Z')`,
        [
          ep.id,
          ep.title,
          ep.format,
          ep.difficulty,
          ep.thumbnail,
          ep.description,
          ep.source_tag,
          ep.question_count,
          JSON.stringify(richPayload),
        ]
      );
    }
    const postCnt = await db.queryOne<{ cnt: number }>("SELECT COUNT(*) AS cnt FROM community_posts");
    if ((postCnt?.cnt ?? 0) < 6) {
      await db.execute(
        `INSERT INTO community_posts (kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint, canonical_answer, solve_count, fire_count, laugh_count, brain_count, created_at)
         VALUES
         ('funda_clue', 'seed-qm-1', '🎬 @IndiranagarQM', '👑 Mojorojo Boss', '#CinemaFunda', '1999 Matrix Role Turned Down!', 'Will Smith famously passed on playing Neo in The Matrix (1999) because he did not understand the bullet-time pitch—choosing to star in which steampunk Western flop instead?', 'Giant mechanical spider!', 'Wild Wild West', 19, 24, 9, 14, '2026-04-18T10:00:00Z'),
         ('funda_clue', 'seed-qm-2', '🏏 @ChinnaswamyBuzzer', '⚡ Shakya Speedster', '#CricketLore', 'MS Dhoni''s Lone International Wicket!', 'MS Dhoni rolled his arm over in the 2009 ICC Champions Trophy against West Indies and rattled the stumps for his ONLY international wicket ever. Name the batter!', 'West Indies middle-order batter (T. D.)', 'Travis Dowlin', 11, 18, 6, 15, '2026-04-19T12:00:00Z'),
         ('discussion', 'seed-qm-3', '🧠 @FilterKaapiKvizzer', '🎙️ Comedians Regular', '#BuzzingEp28', 'Ashish buzzing Severus Snape in 0.28 seconds in Ep. 28!!', 'Just played the Harry Potter Special pack here and STILL cannot fathom how Ashish buzzed in 0.28s before KV even finished saying silly incantations! Drop your best score on Ep. 28 below 👇', NULL, NULL, 0, 29, 21, 8, '2026-04-20T08:30:00Z')`
      );
    }
    await rebuildCommunityAddaPack(db);
  }
  // One-time live leaderboard scrub & @rattlesnake anonymization!
  const hasSeedQm = await db.queryOne("SELECT player_id FROM players WHERE player_id = 'seed-qm-1'");
  if (!hasSeedQm) {
    // Anonymize @rattlesnake's public display_name
    const rattle = await db.queryOne<{ player_id: string }>(
      "SELECT player_id FROM auth_users WHERE handle = 'rattlesnake'"
    );
    if (rattle) {
      await db.execute(
        "UPDATE players SET display_name = 'Rattlesnake', avatar = '🐍' WHERE player_id = ?",
        [rattle.player_id]
      );
    }
    // Remove 0-XP duplicate test accounts & automated Playwright E2E guest rows
    const zeroAuth = await db.queryAll<{ player_id: string }>(
      "SELECT u.player_id FROM auth_users u JOIN players p ON p.player_id = u.player_id WHERE u.handle != 'rattlesnake' AND p.career_xp = 0"
    );
    for (const z of zeroAuth) {
      await db.execute("DELETE FROM auth_users WHERE player_id = ?", [z.player_id]);
      await db.execute("DELETE FROM players WHERE player_id = ?", [z.player_id]);
    }
    await db.execute(
      `DELETE FROM players
       WHERE player_id LIKE 'p-%'
         AND (
           career_xp = 0
           OR display_name IN ('Host', '🎤 Host', 'Varun', '🎤 Varun', 'Kvizzer', '🎤 Kvizzer', 'Player', '🎤 Player', 'Diya', '🎤 Diya')
           OR LOWER(display_name) LIKE '%raman%'
         )`
    );
    await db.execute("DELETE FROM match_history WHERE winner_name IN ('Host', '🎤 Host', '🎤 Varun', 'Varun', '🎤 Diya Bajaj')");
    // Seed 3 authentic community KVizzer profiles so the leaderboard feels alive!
    const nowTs = Date.now();
    await db.execute(
      `INSERT OR IGNORE INTO players (player_id, display_name, avatar, career_xp, qm_karma, matches_played, matches_won, pounce_hits, badges_json, updated_at)
       VALUES
       ('seed-qm-1', '🎬 IndiranagarQM', '🎬', 140, 30, 9, 5, 6, '["first_crack","pounce_predator","buzzer_assassin"]', ?),
       ('seed-qm-2', '🏏 ChinnaswamyBuzzer', '🏏', 95, 20, 6, 3, 4, '["first_crack","clue_1_sniper"]', ?),
       ('seed-qm-3', '🧠 FilterKaapiKvizzer', '🧠', 70, 15, 5, 2, 3, '["first_crack"]', ?)`,
      [nowTs, nowTs, nowTs]
    );
  }
  authSchemaEnsured = true;
}

export function createApiRoutes(
  getDb: (c: any) => SqlDb,
  getAuthConfig: (c: any) => AuthRuntimeConfig = () => ({
    googleClientId: "",
    sessionSecret: "kvizzing-default-hmac-secret",
    allowDevLogin: false,
  })
) {
  const api = new Hono();
  api.use("*", cors());
  api.use("*", async (c, next) => {
    await ensureAuthTables(getDb(c));
    await next();
  });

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

  // ==========================================================================
  // GOOGLE OIDC JWT SSO & CONTESTANT PROFILES
  // ==========================================================================
  api.get("/auth/config", (c) => {
    const cfg = getAuthConfig(c);
    return c.json({
      googleClientId: cfg.googleClientId || null,
      allowDevLogin: Boolean(cfg.allowDevLogin),
    });
  });

  api.post("/auth/google", zValidator("json", GoogleAuthSchema), async (c) => {
    const cfg = getAuthConfig(c);
    if (!cfg.googleClientId) {
      return c.json({ error: "GOOGLE_CLIENT_ID is not configured on the server yet." }, 400);
    }
    const body = c.req.valid("json");
    try {
      const gPayload = await verifyGoogleIdToken(body.credential, cfg.googleClientId);
      const db = getDb(c);
      const profile = await upsertGoogleAccount(db, {
        sub: gPayload.sub,
        email: gPayload.email,
        name: gPayload.name || gPayload.given_name || gPayload.email.split("@")[0],
        picture: gPayload.picture,
        guestPlayerId: body.guestPlayerId,
        guestXp: body.guestXp,
        guestMatches: body.guestMatches,
        guestWins: body.guestWins,
        guestPounces: body.guestPounces,
        guestBadges: body.guestBadges,
      });
      const token = await signSessionToken(
        { uid: profile!.playerId, handle: profile!.handle! },
        cfg.sessionSecret
      );
      return c.json({ token, profile });
    } catch (err: any) {
      return c.json({ error: err.message || "Google authentication failed" }, 401);
    }
  });

  // Local-only test login (never enabled on production Cloudflare Workers!)
  api.post("/auth/dev-login", zValidator("json", DevLoginSchema), async (c) => {
    const cfg = getAuthConfig(c);
    if (!cfg.allowDevLogin) return c.json({ error: "Not available in production" }, 403);
    const body = c.req.valid("json");
    const db = getDb(c);
    const fakeSub = "dev-" + body.email.toLowerCase().replace(/[^a-z0-9]/g, "");
    const profile = await upsertGoogleAccount(db, {
      sub: fakeSub,
      email: body.email,
      name: body.name,
      guestPlayerId: body.guestPlayerId,
      guestXp: body.guestXp,
    });
    const token = await signSessionToken(
      { uid: profile!.playerId, handle: profile!.handle! },
      cfg.sessionSecret
    );
    return c.json({ token, profile });
  });

  api.get("/auth/me", async (c) => {
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    if (!sess) return c.json({ authenticated: false, profile: null });
    const db = getDb(c);
    const profile = await loadFullUserProfile(db, sess.uid);
    return c.json({ authenticated: Boolean(profile), profile });
  });

  api.patch("/profile", zValidator("json", UpdateProfileSchema), async (c) => {
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    if (!sess) return c.json({ error: "Sign in required" }, 401);

    const db = getDb(c);
    const b = c.req.valid("json");
    const cleanHandle = b.handle.toLowerCase();

    const conflict = await db.queryOne<any>(
      "SELECT player_id FROM auth_users WHERE handle = ? AND player_id != ?",
      [cleanHandle, sess.uid]
    );
    if (conflict) return c.json({ error: `@${cleanHandle} is already taken!` }, 409);

    await db.execute(
      "UPDATE auth_users SET handle = ?, bio = ? WHERE player_id = ?",
      [cleanHandle, b.bio.trim(), sess.uid]
    );
    await db.execute(
      "UPDATE players SET display_name = ?, avatar = ?, updated_at = ? WHERE player_id = ?",
      [b.displayName.trim(), b.avatar, Date.now(), sess.uid]
    );

    const profile = await loadFullUserProfile(db, sess.uid);
    const token = await signSessionToken(
      { uid: sess.uid, handle: cleanHandle },
      cfg.sessionSecret
    );
    return c.json({ token, profile });
  });

  api.get("/profile/:idOrHandle", async (c) => {
    const db = getDb(c);
    const profile = await loadFullUserProfile(db, c.req.param("idOrHandle"));
    if (!profile) return c.json({ error: "Contestant profile not found" }, 404);
    return c.json({ profile });
  });

  // ==========================================================================
  // EPISODE ARCHIVE & PACKS
  // ==========================================================================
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

  const LEGACY_HIDDEN_PACKS = new Set([
    "mix-and-match",
    "ep-yt-world-cup-2026",
    "buzz-kv-vol1",
    "buzz-kv-vol2",
    "buzz-youtube-highlights",
    "kv-world-cup-2026",
    "kv-masters-fandom",
    "kv-live-show-tour",
    "kv-comedians-editions-vault",
    "kv-biztech-india-vault",
    "kv-comedians-funda-1",
    "kv-4clue-connect-1",
    "kv-sports-rapid-sprint",
    "kv-evenings-culture-sprint",
  ]);

  api.get("/packs", async (c) => {
    const db = getDb(c);
    const fmt = c.req.query("format");
    const rawRows = fmt
      ? await db.queryAll<any>(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at FROM packs WHERE format = ? ORDER BY created_at DESC, id ASC",
          [fmt]
        )
      : await db.queryAll<any>(
          "SELECT id, title, format, difficulty, thumbnail, description, source_tag, question_count, payload_json, created_at FROM packs ORDER BY CASE WHEN id LIKE 'ep-yt-%' THEN 0 WHEN id = 'community-adda-live-pack' THEN 1 ELSE 2 END, id ASC"
        );
    const packs = rawRows
      .filter((r) => !LEGACY_HIDDEN_PACKS.has(r.id))
      .map((r) => {
        let meta: any = {};
        try {
          const parsed = JSON.parse(r.payload_json || "{}");
          meta = {
            videoId: parsed.videoId || null,
            panelists: parsed.panelists || null,
            series: parsed.series || null,
            isExactEpisode: Boolean(
              parsed.isExactEpisode ||
                /^(ep-yt-|ep-wc26-|ep-com-|ep-masters-|ep-kviz-|ep-anyone-|ep-members-|ep-eve-)/.test(String(r.id))
            ),
          };
        } catch {}
        const { payload_json, ...publicCols } = r;
        return { ...publicCols, ...meta };
      });
    return c.json({ packs });
  });

  api.post("/packs", zValidator("json", CreatePackSchema), async (c) => {
    const db = getDb(c);
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const body = c.req.valid("json");
    const nowIso = new Date().toISOString();
    const sourceTag = sess ? `@${sess.handle}` : body.source_tag;

    // Protect official KV packs & other users' packs from unauthorized overwrite!
    const existingPack = await db.queryOne<any>("SELECT id FROM packs WHERE id = ?", [body.id]);
    if (existingPack) {
      const ownerRow = await db.queryOne<any>(
        "SELECT author_id FROM pack_authors WHERE pack_id = ?",
        [body.id]
      );
      if (!ownerRow) {
        return c.json({ error: "Official KV packs cannot be overwritten — choose a new Pack ID!" }, 403);
      }
      if (!sess || ownerRow.author_id !== sess.uid) {
        return c.json({ error: "Only the original Quizmaster can update this pack!" }, 403);
      }
    }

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
        sourceTag,
        body.question_count,
        JSON.stringify(body.payload),
        nowIso,
      ]
    );

    if (sess) {
      await db.execute(
        "INSERT OR REPLACE INTO pack_authors (pack_id, author_id, author_handle, created_at) VALUES (?, ?, ?, ?)",
        [body.id, sess.uid, sess.handle, nowIso]
      );
      await db.execute(
        "UPDATE players SET qm_karma = qm_karma + 15, career_xp = career_xp + 15 WHERE player_id = ?",
        [sess.uid]
      );
    }

    return c.json({ ok: true, id: body.id }, 201);
  });

  // ==========================================================================
  // COMMUNITY ADDA FEED, PLAYABLE FAN CLUES, VERIFIED REPLIES & OPEN LOBBIES
  // ==========================================================================
  api.get("/community", async (c) => {
    const db = getDb(c);
    const posts = await db.queryAll<any>(
      `SELECT id, kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint,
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
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const b = c.req.valid("json");

    if (b.kind === "funda_clue" && (!b.canonicalAnswer || !b.canonicalAnswer.trim())) {
      return c.json({ error: "Funda clues must include the canonical answer!" }, 400);
    }

    let authorId = b.authorId;
    let authorName = b.authorName;
    if (sess) {
      const pRow = await db.queryOne<any>("SELECT display_name, avatar FROM players WHERE player_id = ?", [sess.uid]);
      authorId = sess.uid;
      authorName = `${pRow?.avatar || "🎤"} @${sess.handle}`;
    }

    await db.execute(
      `INSERT INTO community_posts
       (kind, author_id, author_name, author_rank, topic_tag, title, body, funda_hint, canonical_answer, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        b.kind,
        authorId,
        authorName,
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
        "UPDATE players SET qm_karma = qm_karma + 10, career_xp = career_xp + 10 WHERE player_id = ?",
        [authorId]
      );
      await rebuildCommunityAddaPack(db);
    }

    return c.json({ ok: true }, 201);
  });

  api.post("/community/posts/:id/solve", zValidator("json", SolvePostSchema), async (c) => {
    const db = getDb(c);
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const postId = Number(c.req.param("id"));
    const { guess } = c.req.valid("json");

    const row = await db.queryOne<any>(
      "SELECT author_id, canonical_answer FROM community_posts WHERE id = ? AND kind = 'funda_clue'",
      [postId]
    );
    if (!row || !row.canonical_answer) return c.json({ error: "Clue not found" }, 404);

    const correct = isAnswerMatch(guess, row.canonical_answer, []);
    if (!correct) return c.json({ correct: false });

    let awardedXp = 10;
    if (sess) {
      const already = await db.queryOne(
        "SELECT post_id FROM player_clue_solves WHERE player_id = ? AND post_id = ?",
        [sess.uid, postId]
      );
      if (already) {
        awardedXp = 0;
      } else {
        await db.execute(
          "INSERT INTO player_clue_solves (player_id, post_id, solved_at) VALUES (?, ?, ?)",
          [sess.uid, postId, new Date().toISOString()]
        );
        await db.execute(
          "UPDATE players SET career_xp = career_xp + 10 WHERE player_id = ?",
          [sess.uid]
        );
        await db.execute("UPDATE community_posts SET solve_count = solve_count + 1 WHERE id = ?", [postId]);
        if (row.author_id && row.author_id !== sess.uid) {
          await db.execute("UPDATE players SET qm_karma = qm_karma + 2 WHERE player_id = ?", [row.author_id]);
        }
      }
    } else {
      await db.execute("UPDATE community_posts SET solve_count = solve_count + 1 WHERE id = ?", [postId]);
    }

    return c.json({ correct: true, answer: row.canonical_answer, awardedXp });
  });

  api.post("/community/posts/:id/react", zValidator("json", ReactPostSchema), async (c) => {
    const db = getDb(c);
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const postId = Number(c.req.param("id"));
    const { reaction, voterId } = c.req.valid("json");
    const effectiveVoter = sess?.uid || voterId || "anon";
    const col = reaction === "fire" ? "fire_count" : reaction === "laugh" ? "laugh_count" : "brain_count";

    const existing = await db.queryOne(
      "SELECT voter_id FROM player_post_reactions WHERE voter_id = ? AND post_id = ? AND reaction = ?",
      [effectiveVoter, postId, reaction]
    );
    const post = await db.queryOne<any>("SELECT author_id FROM community_posts WHERE id = ?", [postId]);

    if (existing) {
      await db.execute(
        "DELETE FROM player_post_reactions WHERE voter_id = ? AND post_id = ? AND reaction = ?",
        [effectiveVoter, postId, reaction]
      );
      await db.execute(`UPDATE community_posts SET ${col} = MAX(0, ${col} - 1) WHERE id = ?`, [postId]);
      if (post?.author_id && post.author_id !== effectiveVoter) {
        await db.execute("UPDATE players SET qm_karma = MAX(0, qm_karma - 1) WHERE player_id = ?", [post.author_id]);
      }
      return c.json({ ok: true, toggled: false });
    }

    await db.execute(
      "INSERT INTO player_post_reactions (voter_id, post_id, reaction) VALUES (?, ?, ?)",
      [effectiveVoter, postId, reaction]
    );
    await db.execute(`UPDATE community_posts SET ${col} = ${col} + 1 WHERE id = ?`, [postId]);
    if (post?.author_id && post.author_id !== effectiveVoter) {
      await db.execute("UPDATE players SET qm_karma = qm_karma + 1 WHERE player_id = ?", [post.author_id]);
    }
    return c.json({ ok: true, toggled: true });
  });

  api.post("/community/posts/:id/reply", zValidator("json", ReplyPostSchema), async (c) => {
    const db = getDb(c);
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const postId = Number(c.req.param("id"));
    const { authorName, body } = c.req.valid("json");

    let finalAuthor = authorName;
    if (sess) {
      const pRow = await db.queryOne<any>("SELECT avatar FROM players WHERE player_id = ?", [sess.uid]);
      finalAuthor = `${pRow?.avatar || "🎤"} @${sess.handle}`;
    }

    await db.execute(
      "INSERT INTO community_replies (post_id, author_name, body, created_at) VALUES (?, ?, ?, ?)",
      [postId, finalAuthor, body, new Date().toISOString()]
    );
    return c.json({ ok: true }, 201);
  });

  // ==========================================================================
  // LEADERBOARD & ROOMS
  // ==========================================================================
  api.get("/leaderboard", async (c) => {
    const db = getDb(c);
    const topPlayers = await db.queryAll(
      `SELECT p.player_id, p.display_name, p.avatar, p.career_xp, p.qm_karma,
              p.matches_played, p.matches_won, p.pounce_hits, p.badges_json,
              u.handle, u.picture_url
       FROM players p
       LEFT JOIN auth_users u ON u.player_id = p.player_id
       WHERE p.career_xp > 0
         AND p.display_name NOT IN ('Host', '🎤 Host', 'Varun', '🎤 Varun', 'Player', '🎤 Player', 'Kvizzer', '🎤 Kvizzer')
       ORDER BY p.career_xp DESC LIMIT 20`
    );
    const recentMatches = await db.queryAll(
      "SELECT room_code, pack_title, format, winner_name, winner_score, player_count, finished_at FROM match_history ORDER BY id DESC LIMIT 10"
    );
    return c.json({ topPlayers, recentMatches });
  });

  api.post("/players/sync", zValidator("json", SyncPlayerSchema), async (c) => {
    const db = getDb(c);
    const cfg = getAuthConfig(c);
    const sess = await getBearerSession(c, cfg.sessionSecret);
    const p = c.req.valid("json");
    const targetId = sess ? sess.uid : p.playerId;

    // Prevent unauthenticated requests from overwriting a Google-verified account!
    if (targetId.startsWith("g-") && !sess) {
      return c.json({ error: "Unauthorized for verified profile" }, 403);
    }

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
        targetId,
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

    if (p.completedPacks) {
      const nowIso = new Date().toISOString();
      const entries = Object.entries(p.completedPacks).slice(0, 150);
      for (const [packId, val] of entries) {
        await db.execute(
          `INSERT INTO player_pack_completions (player_id, pack_id, best_score, stars, completed_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(player_id, pack_id) DO UPDATE SET
             best_score = MAX(player_pack_completions.best_score, excluded.best_score),
             stars = MAX(player_pack_completions.stars, excluded.stars)`,
          [targetId, packId, val.bestScore, val.stars, nowIso]
        );
      }
    }
    return c.json({ ok: true });
  });

  api.post("/rooms/mix", zValidator("json", MixRoomSchema), async (c) => {
    const db = getDb(c);
    const now = Date.now();
    await db.execute("DELETE FROM rooms WHERE updated_at < ?", [now - 86_400_000]);

    const body = c.req.valid("json");
    const mixedPack = buildMixAndMatchPack({
      format: body.format,
      difficulty: body.difficulty,
      categoryIds: body.categoryIds || [],
      topics: body.topics || [],
      count: body.count,
    });

    let code = randomRoomCode();
    for (let i = 0; i < 5; i++) {
      const exists = await db.queryOne("SELECT code FROM rooms WHERE code = ?", [code]);
      if (!exists) break;
      code = randomRoomCode();
    }

    const state = createInitialRoomState(
      code,
      mixedPack,
      body.hostId,
      body.hostName,
      { isSolo: body.isSolo }
    );

    const publicFlag = body.isSolo ? 0 : body.isPublic ? 1 : 0;
    await db.execute(
      `INSERT INTO rooms (code, pack_id, format, host_token, is_public, status, state_json, version, updated_at)
       VALUES (?, 'mix-and-match', ?, ?, ?, ?, ?, 1, ?)`,
      [code, mixedPack.format, body.hostId, publicFlag, state.status, JSON.stringify(state), now]
    );

    return c.json({
      code,
      version: 1,
      room: sanitizeRoomForClient(state, body.hostId),
    });
  });

  api.post("/rooms", zValidator("json", CreateRoomSchema), async (c) => {
    const db = getDb(c);
    const now = Date.now();
    await db.execute("DELETE FROM rooms WHERE updated_at < ?", [now - 86_400_000]);

    const { packId, hostId, hostName, isPublic, isSolo } = c.req.valid("json");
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
      hostName,
      { isSolo }
    );

    const publicFlag = isSolo ? 0 : isPublic ? 1 : 0;
    await db.execute(
      `INSERT INTO rooms (code, pack_id, format, host_token, is_public, status, state_json, version, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [code, packRow.id, packRow.format, hostId, publicFlag, state.status, JSON.stringify(state), now]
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

  api.post("/rooms/:code/switch-pack", zValidator("json", SwitchPackSchema), async (c) => {
    const db = getDb(c);
    const code = c.req.param("code").toUpperCase();
    const { playerId, packId } = c.req.valid("json");

    const row = await db.queryOne<any>("SELECT state_json, version FROM rooms WHERE code = ?", [code]);
    if (!row) return c.json({ error: "Room not found" }, 404);

    let state = JSON.parse(row.state_json);
    const caller = state.players?.find((p: any) => p.id === playerId);
    if (!caller?.isHost) return c.json({ error: "Only the Host can load the next episode" }, 403);

    if (packId === "mix-and-match") {
      const mixed = buildMixAndMatchPack({ format: state.format, difficulty: "mixed" });
      state = switchRoomPack(state, mixed);
      const nextVersion = Number(row.version) + 1;
      await db.execute(
        "UPDATE rooms SET pack_id = 'mix-and-match', format = ?, status = 'playing', state_json = ?, version = ?, updated_at = ? WHERE code = ?",
        [mixed.format, JSON.stringify(state), nextVersion, Date.now(), code]
      );
      return c.json({ version: nextVersion, room: sanitizeRoomForClient(state, playerId) });
    }

    const packRow = await db.queryOne<any>("SELECT * FROM packs WHERE id = ?", [packId]);
    if (!packRow) return c.json({ error: "Episode pack not found" }, 404);

    state = switchRoomPack(state, {
      id: packRow.id,
      title: packRow.title,
      format: packRow.format,
      payload: JSON.parse(packRow.payload_json),
    });

    const nextVersion = Number(row.version) + 1;
    await db.execute(
      "UPDATE rooms SET pack_id = ?, format = ?, status = 'playing', state_json = ?, version = ?, updated_at = ? WHERE code = ?",
      [packRow.id, packRow.format, JSON.stringify(state), nextVersion, Date.now(), code]
    );

    return c.json({
      version: nextVersion,
      room: sanitizeRoomForClient(state, playerId),
    });
  });

  return api;
}
