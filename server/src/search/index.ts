import type { Platform } from '@marketing-agent/shared';
import type { SearchAdapter, SearchResult } from './types.js';
import { redditAdapter } from './reddit.js';
import { newsAdapter } from './news.js';
import { youtubeAdapter } from './youtube.js';

const stub = (platform: Platform): SearchAdapter => ({
  platform,
  available: () => false,
  async search() { return []; },
});

const adapters: Record<Platform, SearchAdapter> = {
  reddit: redditAdapter,
  news: newsAdapter,
  youtube: youtubeAdapter,
  twitter: stub('twitter'),
  linkedin: stub('linkedin'),
  quora: stub('quora'),
  facebook: stub('facebook'),
};

export interface CrawlOptions {
  topic: string;
  keywords: string[];
  platforms: Platform[];
  perPlatform: number;
  excludedDomains: string[];
  minReach: number;
}

export interface CrawlReport {
  results: SearchResult[];
  unavailable: Platform[];
  errors: { platform: Platform; message: string }[];
}

export async function crawl(opts: CrawlOptions): Promise<CrawlReport> {
  const unavailable: Platform[] = [];
  const errors: { platform: Platform; message: string }[] = [];
  const all: SearchResult[] = [];

  await Promise.all(
    opts.platforms.map(async (p) => {
      const adapter = adapters[p];
      if (!adapter.available()) {
        unavailable.push(p);
        return;
      }
      try {
        const r = await adapter.search({
          keywords: opts.keywords,
          topic: opts.topic,
          perPlatform: opts.perPlatform,
          excludedDomains: opts.excludedDomains,
        });
        all.push(...r);
      } catch (e: any) {
        errors.push({ platform: p, message: e?.message || String(e) });
      }
    })
  );

  const filtered = all.filter((r) => r.reach >= opts.minReach);
  return { results: filtered, unavailable, errors };
}

export function adapterStatus(): Record<Platform, boolean> {
  return Object.fromEntries(
    Object.entries(adapters).map(([k, v]) => [k, v.available()])
  ) as Record<Platform, boolean>;
}
