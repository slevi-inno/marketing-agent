import { Router } from 'express';
import { nanoid } from 'nanoid';
import { db } from '../db.js';
import { crawl, adapterStatus } from '../search/index.js';
import type { Campaign, CrawledPost, Platform } from '@marketing-agent/shared';

const router = Router();

router.get('/status', (_req, res) => {
  res.json(adapterStatus());
});

router.post('/run/:campaignId', async (req, res) => {
  const row = db.prepare('SELECT data FROM campaigns WHERE id = ?').get(req.params.campaignId) as { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'campaign not found' });
  const c: Campaign = JSON.parse(row.data);

  const perPlatform = Number(req.body?.per_platform ?? 5);
  const platformOverride = req.body?.platforms as Platform[] | undefined;
  const platforms = platformOverride?.length ? platformOverride : c.target_platforms;

  try {
    const report = await crawl({
      topic: c.topic,
      keywords: c.keywords,
      platforms,
      perPlatform,
      excludedDomains: c.excluded_domains,
      minReach: c.min_reach_score,
    });

    const insert = db.prepare(
      'INSERT INTO posts (id, campaign_id, data, status, discovered_at) VALUES (?, ?, ?, ?, ?)'
    );
    const now = new Date().toISOString();
    const saved: CrawledPost[] = [];
    const tx = db.transaction(() => {
      for (const r of report.results) {
        const post: CrawledPost = {
          id: 'p_' + nanoid(10),
          campaign_id: c.id,
          ...r,
          fit: 75,
          status: 'found',
          discovered_at: now,
        };
        insert.run(post.id, c.id, JSON.stringify(post), 'found', now);
        saved.push(post);
      }
    });
    tx();

    res.json({
      posts: saved,
      unavailable: report.unavailable,
      errors: report.errors,
    });
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/:campaignId/posts', (req, res) => {
  const status = req.query.status as string | undefined;
  const sql = status
    ? 'SELECT data FROM posts WHERE campaign_id = ? AND status = ? ORDER BY discovered_at DESC'
    : 'SELECT data FROM posts WHERE campaign_id = ? ORDER BY discovered_at DESC';
  const rows = (status
    ? db.prepare(sql).all(req.params.campaignId, status)
    : db.prepare(sql).all(req.params.campaignId)) as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

router.patch('/posts/:id/status', (req, res) => {
  const { status } = req.body as { status: string };
  if (!['found', 'queued', 'skipped'].includes(status)) {
    return res.status(400).json({ error: 'invalid status' });
  }
  const row = db.prepare('SELECT data FROM posts WHERE id = ?').get(req.params.id) as { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'not found' });
  const post: CrawledPost = JSON.parse(row.data);
  post.status = status as CrawledPost['status'];
  db.prepare('UPDATE posts SET status = ?, data = ? WHERE id = ?')
    .run(status, JSON.stringify(post), req.params.id);
  res.json(post);
});

export default router;
