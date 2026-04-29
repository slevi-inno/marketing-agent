import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const dbPath = process.env.DB_PATH || './data/app.db';
mkdirSync(dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  data JSON NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  data JSON NOT NULL,
  status TEXT NOT NULL DEFAULT 'found',
  discovered_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_posts_campaign ON posts(campaign_id);
CREATE INDEX IF NOT EXISTS idx_posts_status ON posts(status);

CREATE TABLE IF NOT EXISTS analyses (
  post_id TEXT PRIMARY KEY REFERENCES posts(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL,
  data JSON NOT NULL,
  analysed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  campaign_id TEXT NOT NULL,
  data JSON NOT NULL,
  generated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments(post_id);

CREATE TABLE IF NOT EXISTS safety (
  comment_id TEXT PRIMARY KEY REFERENCES comments(id) ON DELETE CASCADE,
  verdict TEXT NOT NULL,
  data JSON NOT NULL,
  checked_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS schedule (
  id TEXT PRIMARY KEY,
  comment_id TEXT NOT NULL REFERENCES comments(id) ON DELETE CASCADE,
  post_id TEXT NOT NULL,
  campaign_id TEXT NOT NULL,
  scheduled_for TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  posted_at TEXT,
  external_id TEXT,
  error TEXT
);
CREATE INDEX IF NOT EXISTS idx_schedule_status ON schedule(status);
CREATE INDEX IF NOT EXISTS idx_schedule_when ON schedule(scheduled_for);

CREATE TABLE IF NOT EXISTS engagement (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  scheduled_id TEXT NOT NULL REFERENCES schedule(id) ON DELETE CASCADE,
  collected_at TEXT NOT NULL,
  upvotes INTEGER DEFAULT 0,
  replies INTEGER DEFAULT 0,
  views INTEGER DEFAULT 0,
  link_clicks INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_engagement_scheduled ON engagement(scheduled_id);
`);

export type Row = Record<string, unknown>;
