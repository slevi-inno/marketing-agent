import type { SearchAdapter, SearchResult } from './types.js';

export const newsAdapter: SearchAdapter = {
  platform: 'news',
  available: () => !!process.env.NEWSAPI_KEY,
  async search({ keywords, perPlatform, excludedDomains }) {
    const key = process.env.NEWSAPI_KEY;
    if (!key) return [];
    const q = encodeURIComponent(keywords.join(' OR '));
    const exclude = excludedDomains.length
      ? `&excludeDomains=${encodeURIComponent(excludedDomains.join(','))}`
      : '';
    const url = `https://newsapi.org/v2/everything?q=${q}&sortBy=relevancy&language=en&pageSize=${perPlatform * 2}${exclude}`;
    const resp = await fetch(url, { headers: { 'X-Api-Key': key } });
    if (!resp.ok) throw new Error(`newsapi ${resp.status}`);
    const data = (await resp.json()) as any;
    const articles: any[] = (data.articles || []).slice(0, perPlatform);
    return articles.map((a) => {
      const ageMs = Math.max(0, Date.now() - new Date(a.publishedAt).getTime());
      const ageH = Math.floor(ageMs / 3600_000);
      const age = ageH < 24 ? `${ageH}h ago` : `${Math.floor(ageH / 24)}d ago`;
      const domain = (() => {
        try { return new URL(a.url).hostname.replace(/^www\./, ''); }
        catch { return a.source?.name || ''; }
      })();
      return {
        platform: 'news' as const,
        title: a.title,
        url: a.url,
        domain,
        age,
        engagement: 0,
        reach: 70,
        type: 'article' as const,
        snippet: a.description || a.content || '',
      };
    });
  },
};
