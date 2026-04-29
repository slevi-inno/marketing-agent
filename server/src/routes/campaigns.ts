import { Router } from 'express';
import { z } from 'zod';
import { nanoid } from 'nanoid';
import { db } from '../db.js';
import type { Campaign } from '@marketing-agent/shared';

const router = Router();

const CampaignInput = z.object({
  name: z.string().min(1),
  topic: z.string().min(20),
  destination_url: z.string().url(),
  keywords: z.array(z.string()).min(2),
  excluded_domains: z.array(z.string()).default([]),
  target_platforms: z.array(z.string()).min(1),
  promotion_intensity: z.enum(['subtle', 'moderate', 'direct']),
  max_posts_per_day: z.number().int().min(1).max(100).default(10),
  min_reach_score: z.number().int().min(0).max(100).default(40),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
});

router.get('/', (_req, res) => {
  const rows = db.prepare('SELECT data FROM campaigns ORDER BY created_at DESC').all() as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

router.get('/:id', (req, res) => {
  const row = db.prepare('SELECT data FROM campaigns WHERE id = ?').get(req.params.id) as { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'not found' });
  res.json(JSON.parse(row.data));
});

router.post('/', (req, res) => {
  const parsed = CampaignInput.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'validation', issues: parsed.error.issues });
  const c: Campaign = {
    id: 'cmp_' + nanoid(8).toUpperCase(),
    ...parsed.data,
    excluded_domains: parsed.data.excluded_domains ?? [],
    start_date: parsed.data.start_date ?? null,
    end_date: parsed.data.end_date ?? null,
    target_platforms: parsed.data.target_platforms as Campaign['target_platforms'],
    link_allowed: parsed.data.promotion_intensity !== 'subtle',
    created_at: new Date().toISOString(),
  };
  db.prepare('INSERT INTO campaigns (id, data, created_at) VALUES (?, ?, ?)')
    .run(c.id, JSON.stringify(c), c.created_at);
  res.status(201).json(c);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

router.get('/:id/system-prompt', (req, res) => {
  const row = db.prepare('SELECT data FROM campaigns WHERE id = ?').get(req.params.id) as { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'not found' });
  const c: Campaign = JSON.parse(row.data);
  const intensityLine = {
    subtle: 'Never drop a promotional link or make a hard sell. Reference the offering only as a natural part of your perspective.',
    moderate: 'You may naturally mention the offering and include the link when it genuinely adds value.',
    direct: 'Include the destination URL with a clear call to action when contextually appropriate.',
  }[c.promotion_intensity];
  const prompt = `You are a knowledgeable, thoughtful commenter engaging authentically in online conversations about:

"${c.topic}"

Your comments add genuine value — insight, perspective, or useful information. You are not a marketer.

${intensityLine}

Offering: ${c.destination_url}
Platforms: ${c.target_platforms.join(', ')}.

Rules:
— Never start a comment with "I" or a promotional phrase.
— Never use corporate or marketing language.
— Match the tone of the platform and thread.
— If a comment would feel forced, return an empty result instead.`;
  res.json({ prompt });
});

export default router;
