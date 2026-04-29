export type Platform =
  | 'reddit'
  | 'twitter'
  | 'linkedin'
  | 'quora'
  | 'youtube'
  | 'facebook'
  | 'news';

export type Intensity = 'subtle' | 'moderate' | 'direct';

export interface Campaign {
  id: string;
  name: string;
  topic: string;
  destination_url: string;
  keywords: string[];
  excluded_domains: string[];
  target_platforms: Platform[];
  promotion_intensity: Intensity;
  link_allowed: boolean;
  max_posts_per_day: number;
  min_reach_score: number;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
}

export interface CrawledPost {
  id: string;
  campaign_id: string;
  platform: Platform;
  title: string;
  url: string;
  domain: string;
  age: string;
  engagement: number;
  reach: number;
  fit: number;
  type: 'article' | 'thread' | 'post' | 'video';
  snippet: string;
  status: 'found' | 'queued' | 'skipped';
  discovered_at: string;
}

export interface ContextAnalysis {
  post_id: string;
  summary: string;
  main_claim: string;
  sentiment: { negative: number; neutral: number; positive: number };
  key_entities: string[];
  conversation_angles: { type: string; angle: string }[];
  comment_hooks: string[];
  audience_sophistication: 'novice' | 'intermediate' | 'expert';
  engagement_opportunity: 'high' | 'medium' | 'low';
  recommended_tone: string;
  word_count_suggestion: number;
  analysed_at: string;
}

export interface GeneratedComment {
  id: string;
  post_id: string;
  campaign_id: string;
  draft: string;
  variant: number;
  angle: string;
  word_count: number;
  generated_at: string;
}

export type SafetyVerdict = 'pass' | 'flag' | 'block';

export interface SafetyResult {
  comment_id: string;
  verdict: SafetyVerdict;
  reasons: string[];
  checked_at: string;
}

export type ScheduleStatus = 'pending' | 'approved' | 'scheduled' | 'posted' | 'failed';

export interface ScheduledItem {
  id: string;
  comment_id: string;
  post_id: string;
  campaign_id: string;
  scheduled_for: string;
  status: ScheduleStatus;
  posted_at: string | null;
  external_id: string | null;
  error: string | null;
}

export interface EngagementSnapshot {
  scheduled_id: string;
  collected_at: string;
  upvotes: number;
  replies: number;
  views: number;
  link_clicks: number;
}
