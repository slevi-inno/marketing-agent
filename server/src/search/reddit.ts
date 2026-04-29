import type { SearchAdapter, SearchResult } from './types.js';

let token: { value: string; expiresAt: number } | null = null;

async function getToken(): Promise<string | null> {
  const id = process.env.REDDIT_CLIENT_ID;
  const secret = process.env.REDDIT_CLIENT_SECRET;
  const ua = process.env.REDDIT_USER_AGENT || 'marketing-agent/0.1';
  if (!id || !secret) return null;
  if (token && token.expiresAt > Date.now() + 30_000) return token.value;

  const auth = Buffer.from(`${id}:${secret}`).toString('base64');
  const resp = await fetch('https://www.reddit.com/api/v1/access_token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${auth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'User-Agent': ua,
    },
    body: 'grant_type=client_credentials',
  });
  if (!resp.ok) throw new Error(`reddit auth ${resp.status}`);
  const data = (await resp.json()) as { access_token: string; expires_in: number };
  token = { value: data.access_token, expiresAt: Date.now() + data.expires_in * 1000 };
  return token.value;
}

function ageFromUtc(utc: number): string {
  const diffSec = Math.max(0, Math.floor(Date.now() / 1000) - utc);
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

export const redditAdapter: SearchAdapter = {
  platform: 'reddit',
  available: () => !!(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET),
  async search({ keywords, perPlatform, excludedDomains }) {
    const tok = await getToken();
    if (!tok) return [];
    const ua = process.env.REDDIT_USER_AGENT || 'marketing-agent/0.1';
    const q = encodeURIComponent(keywords.join(' OR '));
    const url = `https://oauth.reddit.com/search?q=${q}&sort=relevance&limit=${perPlatform * 3}&type=link`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${tok}`, 'User-Agent': ua },
    });
    if (!resp.ok) throw new Error(`reddit search ${resp.status}`);
    const data = (await resp.json()) as any;
    const children: any[] = data?.data?.children ?? [];
    const results: SearchResult[] = children
      .map((c) => c.data)
      .filter((d) => !excludedDomains.some((e) => (d.domain || '').toLowerCase().includes(e.toLowerCase())))
      .slice(0, perPlatform)
      .map((d) => ({
        platform: 'reddit' as const,
        title: d.title,
        url: `https://reddit.com${d.permalink}`,
        domain: `r/${d.subreddit}`,
        age: ageFromUtc(d.created_utc),
        engagement: (d.ups || 0) + (d.num_comments || 0),
        reach: Math.min(98, 40 + Math.floor(Math.log10((d.ups || 1) + 1) * 15)),
        type: 'thread' as const,
        snippet: (d.selftext || '').slice(0, 280) || d.title,
      }));
    return results;
  },
};
