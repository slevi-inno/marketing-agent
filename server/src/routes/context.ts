import { Router } from 'express';
import { db } from '../db.js';
import { jsonCompletion } from '../anthropic.js';
import type { ContextAnalysis, CrawledPost } from '@marketing-agent/shared';

const router = Router();

const SYSTEM = `You are a content analyst. Given a social media post or article snippet, extract structured context to help a comment writer craft a genuinely useful, authentic reply.

Respond ONLY with valid JSON, no markdown:
{
  "summary": "2-3 sentence plain-language summary of the core argument or question",
  "main_claim": "The single most important claim or question (1 sentence)",
  "sentiment": {"negative": 0-100, "neutral": 0-100, "positive": 0-100},
  "key_entities": ["up to 6 named topics, people, orgs, or concepts"],
  "conversation_angles": [{"type": "storytelling|provocative|informative|question", "angle": "specific angle (1 sentence)"}],
  "comment_hooks": ["2-3 phrases or facts a commenter could respond to directly"],
  "audience_sophistication": "novice|intermediate|expert",
  "engagement_opportunity": "high|medium|low",
  "recommended_tone": "conversational|authoritative|empathetic|challenging",
  "word_count_suggestion": 50-200
}`;

router.post('/analyse/:postId', async (req, res) => {
  const row = db.prepare('SELECT data, campaign_id FROM posts WHERE id = ?').get(req.params.postId) as
    | { data: string; campaign_id: string }
    | undefined;
  if (!row) return res.status(404).json({ error: 'post not found' });

  const post: CrawledPost = JSON.parse(row.data);
  const userMsg = `Platform: ${post.platform}
Title: ${post.title}
Content: ${post.snippet}
Reach: ${post.reach}`;

  try {
    const parsed = await jsonCompletion<Omit<ContextAnalysis, 'post_id' | 'analysed_at'>>(
      SYSTEM,
      userMsg,
      900
    );
    const analysis: ContextAnalysis = {
      ...parsed,
      post_id: post.id,
      analysed_at: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO analyses (post_id, campaign_id, data, analysed_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(post_id) DO UPDATE SET data = excluded.data, analysed_at = excluded.analysed_at`
    ).run(post.id, row.campaign_id, JSON.stringify(analysis), analysis.analysed_at);
    res.json(analysis);
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/:campaignId', (req, res) => {
  const rows = db
    .prepare('SELECT data FROM analyses WHERE campaign_id = ? ORDER BY analysed_at DESC')
    .all(req.params.campaignId) as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

router.get('/post/:postId', (req, res) => {
  const row = db.prepare('SELECT data FROM analyses WHERE post_id = ?').get(req.params.postId) as
    | { data: string }
    | undefined;
  if (!row) return res.status(404).json({ error: 'not analysed' });
  res.json(JSON.parse(row.data));
});

export default router;
