import type { SearchAdapter, SearchResult } from './types.js';

export const youtubeAdapter: SearchAdapter = {
  platform: 'youtube',
  available: () => !!process.env.YOUTUBE_API_KEY,
  async search({ keywords, perPlatform, excludedDomains }) {
    const key = process.env.YOUTUBE_API_KEY;
    if (!key) return [];
    const q = encodeURIComponent(keywords.join(' '));
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${q}&maxResults=${perPlatform * 2}&order=relevance&key=${key}`;
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`youtube ${resp.status}`);
    const data = (await resp.json()) as any;
    const items: any[] = (data.items || [])
      .filter((it: any) => !excludedDomains.some((e) => (it.snippet?.channelTitle || '').toLowerCase().includes(e.toLowerCase())))
      .slice(0, perPlatform);
    return items.map((it) => {
      const vid = it.id.videoId;
      const sn = it.snippet;
      const ageMs = Math.max(0, Date.now() - new Date(sn.publishedAt).getTime());
      const ageH = Math.floor(ageMs / 3600_000);
      const age = ageH < 24 ? `${ageH}h ago` : `${Math.floor(ageH / 24)}d ago`;
      return {
        platform: 'youtube' as const,
        title: sn.title,
        url: `https://youtube.com/watch?v=${vid}`,
        domain: sn.channelTitle,
        age,
        engagement: 0,
        reach: 65,
        type: 'video' as const,
        snippet: sn.description || '',
      };
    });
  },
};
