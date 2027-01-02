-- ============================================================================
-- KVizzing Arena — Relational SQLite / Cloudflare D1 Schema
-- Identical SQL runs on local Node `node:sqlite` AND Cloudflare D1 Edge SQLite
-- ============================================================================

CREATE TABLE IF NOT EXISTS packs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('buzz_grid', 'pounce_bounce', 'progressive_connect', 'rapid_buzzer')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
  thumbnail TEXT NOT NULL DEFAULT '🎙️',
  description TEXT NOT NULL,
  source_tag TEXT NOT NULL DEFAULT 'Community Pack',
  question_count INTEGER NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_packs_format ON packs(format);

CREATE TABLE IF NOT EXISTS rooms (
  code TEXT PRIMARY KEY,
  pack_id TEXT NOT NULL REFERENCES packs(id),
  format TEXT NOT NULL,
  host_token TEXT NOT NULL,
  is_public INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL CHECK (status IN ('lobby', 'playing', 'finished')),
  state_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rooms_updated ON rooms(updated_at);

CREATE TABLE IF NOT EXISTS players (
  player_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  avatar TEXT NOT NULL DEFAULT '🎤',
  career_xp INTEGER NOT NULL DEFAULT 0,
  qm_karma INTEGER NOT NULL DEFAULT 0,
  matches_played INTEGER NOT NULL DEFAULT 0,
  matches_won INTEGER NOT NULL DEFAULT 0,
  pounce_hits INTEGER NOT NULL DEFAULT 0,
  badges_json TEXT NOT NULL DEFAULT '[]',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_players_xp ON players(career_xp DESC);

CREATE TABLE IF NOT EXISTS match_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  room_code TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  pack_title TEXT NOT NULL,
  format TEXT NOT NULL,
  winner_name TEXT NOT NULL,
  winner_score INTEGER NOT NULL,
  player_count INTEGER NOT NULL,
  finished_at TEXT NOT NULL
);

-- ============================================================================
-- KVIZZERS COMMUNITY ADDA (Discussions, Fan-Submitted Funda Clues & Replies)
-- ============================================================================

CREATE TABLE IF NOT EXISTS community_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL CHECK (kind IN ('funda_clue', 'discussion')),
  author_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_rank TEXT NOT NULL DEFAULT '🎟️ Open-Mic',
  topic_tag TEXT NOT NULL DEFAULT '#WorkableHai',
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  funda_hint TEXT,
  canonical_answer TEXT,         -- Kept strictly server-side; never sent unmasked!
  solve_count INTEGER NOT NULL DEFAULT 0,
  fire_count INTEGER NOT NULL DEFAULT 0,
  laugh_count INTEGER NOT NULL DEFAULT 0,
  brain_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS community_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES community_posts(id),
  author_name TEXT NOT NULL,
  body TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- ============================================================================
-- GOOGLE SIGN-IN ACCOUNTS, SERVER-VERIFIED CLUE SOLVES & AUTHORED PACKS
-- ============================================================================

CREATE TABLE IF NOT EXISTS auth_users (
  player_id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE NOT NULL,
  handle TEXT UNIQUE NOT NULL,
  email TEXT NOT NULL,
  picture_url TEXT,
  bio TEXT NOT NULL DEFAULT 'Workable Funda Enthusiast',
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_auth_users_handle ON auth_users(handle);

CREATE TABLE IF NOT EXISTS player_clue_solves (
  player_id TEXT NOT NULL,
  post_id INTEGER NOT NULL,
  solved_at TEXT NOT NULL,
  PRIMARY KEY (player_id, post_id)
);

CREATE TABLE IF NOT EXISTS pack_authors (
  pack_id TEXT PRIMARY KEY,
  author_id TEXT NOT NULL,
  author_handle TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS player_post_reactions (
  voter_id TEXT NOT NULL,
  post_id INTEGER NOT NULL,
  reaction TEXT NOT NULL,
  PRIMARY KEY (voter_id, post_id, reaction)
);

CREATE TABLE IF NOT EXISTS player_pack_completions (
  player_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  best_score INTEGER NOT NULL DEFAULT 0,
  stars INTEGER NOT NULL DEFAULT 1,
  completed_at TEXT NOT NULL,
  PRIMARY KEY (player_id, pack_id)
);

CREATE INDEX IF NOT EXISTS idx_replies_post ON community_replies(post_id);

CREATE TABLE IF NOT EXISTS episodes_archive (
  video_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  playlist_title TEXT NOT NULL,
  duration_sec INTEGER NOT NULL DEFAULT 0,
  view_count INTEGER NOT NULL DEFAULT 0,
  search_Snippet TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_archive_views ON episodes_archive(view_count DESC);
