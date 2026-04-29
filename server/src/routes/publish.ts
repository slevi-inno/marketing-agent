import { Router } from 'express';
import { db } from '../db.js';
import type { ScheduledItem } from '@marketing-agent/shared';

const router = Router();

// Platform poster — none of the free APIs we wired up support automated posting
// without per-user OAuth. This route stubs the actual post and records the result.
router.post('/post/:scheduledId', async (req, res) => {
  const row = db.prepare('SELECT * FROM schedule WHERE id = ?').get(req.params.scheduledId) as
    | ScheduledItem | undefined;
  if (!row) return res.status(404).json({ error: 'not found' });
  if (row.status === 'posted') return res.status(409).json({ error: 'already posted' });

  // Stub: in a real deployment, dispatch by platform here.
  const fakeExternalId = 'ext_' + Math.random().toString(36).slice(2, 10);
  const postedAt = new Date().toISOString();
  db.prepare('UPDATE schedule SET status = ?, posted_at = ?, external_id = ? WHERE id = ?')
    .run('posted', postedAt, fakeExternalId, req.params.scheduledId);

  // seed an initial engagement row of zeros
  db.prepare(
    'INSERT INTO engagement (scheduled_id, collected_at, upvotes, replies, views, link_clicks) VALUES (?, ?, 0, 0, 0, 0)'
  ).run(req.params.scheduledId, postedAt);

  const updated = db.prepare('SELECT * FROM schedule WHERE id = ?').get(req.params.scheduledId);
  res.json({ ...(updated as object), note: 'posting is stubbed; wire OAuth per-platform to enable real posting' });
});

router.get('/engagement/:scheduledId', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM engagement WHERE scheduled_id = ? ORDER BY collected_at DESC')
    .all(req.params.scheduledId);
  res.json(rows);
});

router.post('/engagement/:scheduledId/snapshot', (req, res) => {
  const { upvotes = 0, replies = 0, views = 0, link_clicks = 0 } = req.body || {};
  const at = new Date().toISOString();
  db.prepare(
    'INSERT INTO engagement (scheduled_id, collected_at, upvotes, replies, views, link_clicks) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(req.params.scheduledId, at, upvotes, replies, views, link_clicks);
  res.status(201).json({ ok: true });
});

router.get('/campaign/:campaignId/summary', (req, res) => {
  const rows = db.prepare(
    `SELECT s.id as scheduled_id, s.status, s.posted_at, s.external_id,
            COALESCE(MAX(e.upvotes), 0) as upvotes,
            COALESCE(MAX(e.replies), 0) as replies,
            COALESCE(MAX(e.views), 0) as views,
            COALESCE(MAX(e.link_clicks), 0) as link_clicks
     FROM schedule s
     LEFT JOIN engagement e ON e.scheduled_id = s.id
     WHERE s.campaign_id = ?
     GROUP BY s.id
     ORDER BY s.scheduled_for DESC`
  ).all(req.params.campaignId);
  res.json(rows);
});

export default router;
