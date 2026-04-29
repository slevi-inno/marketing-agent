import { Router } from 'express';
import { nanoid } from 'nanoid';
import { db } from '../db.js';
import { jsonCompletion } from '../anthropic.js';
import type { Campaign, ContextAnalysis, CrawledPost, GeneratedComment } from '@marketing-agent/shared';

const router = Router();

interface DraftItem { draft: string; angle: string; word_count: number }

router.post('/generate/:postId', async (req, res) => {
  const variants = Math.min(5, Math.max(1, Number(req.body?.variants ?? 3)));

  const postRow = db.prepare('SELECT data, campaign_id FROM posts WHERE id = ?').get(req.params.postId) as
    | { data: string; campaign_id: string }
    | undefined;
  if (!postRow) return res.status(404).json({ error: 'post not found' });
  const post: CrawledPost = JSON.parse(postRow.data);

  const cRow = db.prepare('SELECT data FROM campaigns WHERE id = ?').get(postRow.campaign_id) as
    | { data: string } | undefined;
  if (!cRow) return res.status(404).json({ error: 'campaign not found' });
  const campaign: Campaign = JSON.parse(cRow.data);

  const aRow = db.prepare('SELECT data FROM analyses WHERE post_id = ?').get(post.id) as
    | { data: string } | undefined;
  const analysis: ContextAnalysis | null = aRow ? JSON.parse(aRow.data) : null;

  const intensityLine = {
    subtle: 'Never include the destination URL. Mention the offering only if it adds genuine value.',
    moderate: 'You may include the destination URL when it naturally fits.',
    direct: 'Include the destination URL with a clear call to action.',
  }[campaign.promotion_intensity];

  const system = `You are a thoughtful commenter who adds authentic value to online conversations.

Topic: "${campaign.topic}"
Offering: ${campaign.destination_url}
Platform: ${post.platform}
${intensityLine}

Rules:
- Never start with "I" or a marketing phrase.
- Match the tone of the platform.
- Each variant must take a distinct angle.
- Return JSON ONLY, no markdown.

Schema: { "drafts": [{ "draft": string, "angle": string, "word_count": number }] }`;

  const user = `Post title: ${post.title}
Post snippet: ${post.snippet}
${analysis ? `Suggested tone: ${analysis.recommended_tone}\nTarget length: ${analysis.word_count_suggestion} words\nHooks: ${analysis.comment_hooks?.join(' | ')}` : ''}

Generate ${variants} comment drafts.`;

  try {
    const parsed = await jsonCompletion<{ drafts: DraftItem[] }>(system, user, 1500);
    const now = new Date().toISOString();
    const insert = db.prepare(
      'INSERT INTO comments (id, post_id, campaign_id, data, generated_at) VALUES (?, ?, ?, ?, ?)'
    );
    const saved: GeneratedComment[] = [];
    const tx = db.transaction(() => {
      parsed.drafts.forEach((d, i) => {
        const c: GeneratedComment = {
          id: 'c_' + nanoid(10),
          post_id: post.id,
          campaign_id: campaign.id,
          draft: d.draft,
          variant: i + 1,
          angle: d.angle,
          word_count: d.word_count,
          generated_at: now,
        };
        insert.run(c.id, post.id, campaign.id, JSON.stringify(c), now);
        saved.push(c);
      });
    });
    tx();
    res.json(saved);
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/post/:postId', (req, res) => {
  const rows = db.prepare('SELECT data FROM comments WHERE post_id = ? ORDER BY generated_at DESC')
    .all(req.params.postId) as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

router.get('/:campaignId', (req, res) => {
  const rows = db.prepare('SELECT data FROM comments WHERE campaign_id = ? ORDER BY generated_at DESC')
    .all(req.params.campaignId) as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

router.patch('/:id', (req, res) => {
  const row = db.prepare('SELECT data FROM comments WHERE id = ?').get(req.params.id) as { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'not found' });
  const c: GeneratedComment = JSON.parse(row.data);
  if (typeof req.body?.draft === 'string') c.draft = req.body.draft;
  c.word_count = c.draft.split(/\s+/).filter(Boolean).length;
  db.prepare('UPDATE comments SET data = ? WHERE id = ?').run(JSON.stringify(c), req.params.id);
  res.json(c);
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.status(204).end();
});

export default router;
