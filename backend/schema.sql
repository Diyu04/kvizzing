-- ============================================================================
-- KVizzing Arena — Relational SQLite / Cloudflare D1 Schema
-- Identical SQL runs on local Node `node:sqlite` AND Cloudflare D1 Edge SQLite
-- ============================================================================

CREATE TABLE IF NOT EXISTS packs (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  format TEXT NOT NULL CHECK (format IN ('buzz_grid', 'pounce_bounce', 'progressive_connect')),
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
  status TEXT NOT NULL CHECK (status IN ('lobby', 'playing', 'finished')),
  state_json TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rooms_updated ON rooms(updated_at);
