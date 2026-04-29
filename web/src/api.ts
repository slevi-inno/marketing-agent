import type {
  Campaign,
  CrawledPost,
  ContextAnalysis,
  GeneratedComment,
  SafetyResult,
  ScheduledItem,
  Platform,
} from '@marketing-agent/shared';

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  if (!resp.ok) {
    const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
    throw new Error(err.error || `HTTP ${resp.status}`);
  }
  if (resp.status === 204) return undefined as T;
  return resp.json();
}

export const api = {
  health: () => req<{ ok: boolean }>('/health'),

  campaigns: {
    list: () => req<Campaign[]>('/campaigns'),
    get: (id: string) => req<Campaign>(`/campaigns/${id}`),
    create: (input: Partial<Campaign>) =>
      req<Campaign>('/campaigns', { method: 'POST', body: JSON.stringify(input) }),
    delete: (id: string) => req<void>(`/campaigns/${id}`, { method: 'DELETE' }),
    systemPrompt: (id: string) => req<{ prompt: string }>(`/campaigns/${id}/system-prompt`),
  },

  crawler: {
    status: () => req<Record<Platform, boolean>>('/crawler/status'),
    run: (campaignId: string, body: { per_platform?: number; platforms?: Platform[] }) =>
      req<{ posts: CrawledPost[]; unavailable: Platform[]; errors: { platform: Platform; message: string }[] }>(
        `/crawler/run/${campaignId}`,
        { method: 'POST', body: JSON.stringify(body) }
      ),
    posts: (campaignId: string, status?: string) =>
      req<CrawledPost[]>(`/crawler/${campaignId}/posts${status ? `?status=${status}` : ''}`),
    setStatus: (postId: string, status: 'queued' | 'skipped' | 'found') =>
      req<CrawledPost>(`/crawler/posts/${postId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
  },

  context: {
    analyse: (postId: string) => req<ContextAnalysis>(`/context/analyse/${postId}`, { method: 'POST' }),
    forCampaign: (campaignId: string) => req<ContextAnalysis[]>(`/context/${campaignId}`),
    forPost: (postId: string) => req<ContextAnalysis>(`/context/post/${postId}`),
  },

  comments: {
    generate: (postId: string, variants = 3) =>
      req<GeneratedComment[]>(`/comments/generate/${postId}`, {
        method: 'POST',
        body: JSON.stringify({ variants }),
      }),
    forPost: (postId: string) => req<GeneratedComment[]>(`/comments/post/${postId}`),
    forCampaign: (campaignId: string) => req<GeneratedComment[]>(`/comments/${campaignId}`),
    update: (id: string, draft: string) =>
      req<GeneratedComment>(`/comments/${id}`, { method: 'PATCH', body: JSON.stringify({ draft }) }),
    delete: (id: string) => req<void>(`/comments/${id}`, { method: 'DELETE' }),
  },

  safety: {
    check: (commentId: string) => req<SafetyResult>(`/safety/check/${commentId}`, { method: 'POST' }),
    forComment: (commentId: string) => req<SafetyResult>(`/safety/comment/${commentId}`),
    forCampaign: (campaignId: string) => req<SafetyResult[]>(`/safety/${campaignId}`),
  },

  schedule: {
    create: (comment_id: string, scheduled_for: string) =>
      req<ScheduledItem>('/schedule', {
        method: 'POST',
        body: JSON.stringify({ comment_id, scheduled_for }),
      }),
    forCampaign: (campaignId: string) => req<ScheduledItem[]>(`/schedule/${campaignId}`),
    setStatus: (id: string, status: ScheduledItem['status']) =>
      req<ScheduledItem>(`/schedule/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    delete: (id: string) => req<void>(`/schedule/${id}`, { method: 'DELETE' }),
  },

  publish: {
    post: (scheduledId: string) => req<ScheduledItem>(`/publish/post/${scheduledId}`, { method: 'POST' }),
    engagement: (scheduledId: string) => req<any[]>(`/publish/engagement/${scheduledId}`),
    snapshot: (scheduledId: string, body: { upvotes?: number; replies?: number; views?: number; link_clicks?: number }) =>
      req<{ ok: boolean }>(`/publish/engagement/${scheduledId}/snapshot`, {
        method: 'POST',
        body: JSON.stringify(body),
      }),
    summary: (campaignId: string) => req<any[]>(`/publish/campaign/${campaignId}/summary`),
  },
};
