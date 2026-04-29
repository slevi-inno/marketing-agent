import type { Platform } from '@marketing-agent/shared';

export interface SearchResult {
  platform: Platform;
  title: string;
  url: string;
  domain: string;
  age: string;
  engagement: number;
  reach: number;
  type: 'article' | 'thread' | 'post' | 'video';
  snippet: string;
}

export interface SearchAdapter {
  platform: Platform;
  available: () => boolean;
  search: (opts: {
    keywords: string[];
    topic: string;
    perPlatform: number;
    excludedDomains: string[];
  }) => Promise<SearchResult[]>;
}
