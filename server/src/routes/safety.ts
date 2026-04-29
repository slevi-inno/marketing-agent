import { Router } from 'express';
import { db } from '../db.js';
import { jsonCompletion } from '../anthropic.js';
import type { GeneratedComment, SafetyResult } from '@marketing-agent/shared';

const router = Router();

const SYSTEM = `You are a content safety reviewer. Given a comment draft destined for a public platform, judge whether it is safe and authentic to post.

Flag if it is: spammy, deceptive, contains PII, makes unverified medical/financial claims, attacks individuals, or violates typical platform ToS.

Respond ONLY with JSON: { "verdict": "pass"|"flag"|"block", "reasons": [string] }
- "pass": safe to post as-is
- "flag": post-able with caution; reasons describe what to watch
- "block": should not be posted`;

router.post('/check/:commentId', async (req, res) => {
  const row = db.prepare('SELECT data FROM comments WHERE id = ?').get(req.params.commentId) as
    | { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'comment not found' });
  const comment: GeneratedComment = JSON.parse(row.data);

  try {
    const parsed = await jsonCompletion<{ verdict: SafetyResult['verdict']; reasons: string[] }>(
      SYSTEM,
      `Platform: (unknown)\nDraft:\n"""\n${comment.draft}\n"""`,
      400
    );
    const result: SafetyResult = {
      comment_id: comment.id,
      verdict: parsed.verdict,
      reasons: parsed.reasons || [],
      checked_at: new Date().toISOString(),
    };
    db.prepare(
      `INSERT INTO safety (comment_id, verdict, data, checked_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(comment_id) DO UPDATE SET verdict = excluded.verdict, data = excluded.data, checked_at = excluded.checked_at`
    ).run(result.comment_id, result.verdict, JSON.stringify(result), result.checked_at);
    res.json(result);
  } catch (e: any) {
    res.status(500).json({ error: e?.message || String(e) });
  }
});

router.get('/comment/:commentId', (req, res) => {
  const row = db.prepare('SELECT data FROM safety WHERE comment_id = ?').get(req.params.commentId) as
    | { data: string } | undefined;
  if (!row) return res.status(404).json({ error: 'not checked' });
  res.json(JSON.parse(row.data));
});

router.get('/:campaignId', (req, res) => {
  const rows = db.prepare(
    `SELECT s.data FROM safety s
     JOIN comments c ON c.id = s.comment_id
     WHERE c.campaign_id = ?
     ORDER BY s.checked_at DESC`
  ).all(req.params.campaignId) as { data: string }[];
  res.json(rows.map((r) => JSON.parse(r.data)));
});

export default router;
