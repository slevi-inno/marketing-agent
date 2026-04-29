import { Router } from 'express';
import { nanoid } from 'nanoid';
import { db } from '../db.js';
import type { GeneratedComment, ScheduledItem } from '@marketing-agent/shared';

const router = Router();

router.post('/', (req, res) => {
  const { comment_id, scheduled_for } = req.body as { comment_id: string; scheduled_for: string };
  if (!comment_id || !scheduled_for) return res.status(400).json({ error: 'comment_id and scheduled_for required' });
  const cRow = db.prepare('SELECT data FROM comments WHERE id = ?').get(comment_id) as { data: string } | undefined;
  if (!cRow) return res.status(404).json({ error: 'comment not found' });
  const c: GeneratedComment = JSON.parse(cRow.data);

  const item: ScheduledItem = {
    id: 's_' + nanoid(10),
    comment_id: c.id,
    post_id: c.post_id,
    campaign_id: c.campaign_id,
    scheduled_for,
    status: 'approved',
    posted_at: null,
    external_id: null,
    error: null,
  };
  db.prepare(
    'INSERT INTO schedule (id, comment_id, post_id, campaign_id, scheduled_for, status) VALUES (?, ?, ?, ?, ?, ?)'
  ).run(item.id, item.comment_id, item.post_id, item.campaign_id, item.scheduled_for, item.status);
  res.status(201).json(item);
});

router.get('/:campaignId', (req, res) => {
  const rows = db
    .prepare('SELECT * FROM schedule WHERE campaign_id = ? ORDER BY scheduled_for ASC')
    .all(req.params.campaignId) as ScheduledItem[];
  res.json(rows);
});

router.patch('/:id/status', (req, res) => {
  const { status } = req.body as { status: ScheduledItem['status'] };
  db.prepare('UPDATE schedule SET status = ? WHERE id = ?').run(status, req.params.id);
  const row = db.prepare('SELECT * FROM schedule WHERE id = ?').get(req.params.id);
  res.json(row);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM schedule WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

export default router;
