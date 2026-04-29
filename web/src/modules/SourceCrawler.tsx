import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Campaign, CrawledPost, Platform } from '@marketing-agent/shared';
import { ModuleHeader, ErrorBar, NoCampaign, PlatformTag } from '../components';

export function SourceCrawler({ campaign }: { campaign: Campaign | null }) {
  const [posts, setPosts] = useState<CrawledPost[]>([]);
  const [adapterStatus, setAdapterStatus] = useState<Record<Platform, boolean>>({} as any);
  const [perPlatform, setPerPlatform] = useState(5);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const refreshPosts = async () => {
    if (!campaign) return;
    setPosts(await api.crawler.posts(campaign.id));
  };

  useEffect(() => { api.crawler.status().then(setAdapterStatus); }, []);
  useEffect(() => { setPosts([]); setInfo(null); refreshPosts(); }, [campaign?.id]);

  if (!campaign) return <><ModuleHeader num={2} title="Source crawler" accent="discover relevant posts" /><NoCampaign /></>;

  const run = async () => {
    setBusy(true); setError(null); setInfo(null);
    try {
      const r = await api.crawler.run(campaign.id, { per_platform: perPlatform });
      setPosts((prev) => [...r.posts, ...prev]);
      const lines: string[] = [`${r.posts.length} new posts`];
      if (r.unavailable.length) lines.push(`Unavailable adapters: ${r.unavailable.join(', ')} (set keys in .env)`);
      if (r.errors.length) lines.push(`Errors: ${r.errors.map((e) => `${e.platform}: ${e.message}`).join('; ')}`);
      setInfo(lines.join(' · '));
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const setStatus = async (postId: string, status: 'queued' | 'skipped' | 'found') => {
    const updated = await api.crawler.setStatus(postId, status);
    setPosts((prev) => prev.map((p) => p.id === postId ? updated : p));
  };

  const queued = posts.filter((p) => p.status === 'queued').length;

  return (
    <div className="module">
      <ModuleHeader num={2} title="Source crawler" accent={`${posts.length} found · ${queued} queued`} />
      <ErrorBar msg={error} />
      {info && <div className="success-bar">{info}</div>}

      <div className="bar">
        <span className="bar-label">Adapters:</span>
        {Object.entries(adapterStatus).map(([k, ok]) => (
          <span key={k} className={`chip ${ok ? 'ok' : 'warn'}`}>{k}{ok ? ' ✓' : ' (no key)'}</span>
        ))}
      </div>

      <div className="toolbar">
        <span className="bar-label">Results / platform:</span>
        <input type="number" min={1} max={10} value={perPlatform}
               onChange={(e) => setPerPlatform(+e.target.value)}
               style={{ width: 60, padding: '4px 8px', background: 'var(--paper2)', border: '1px solid var(--border)', borderRadius: 3 }} />
        <button className="btn primary" onClick={run} disabled={busy}>
          {busy ? <><span className="spinner" /> Crawling…</> : '▶ Run crawler'}
        </button>
      </div>

      {posts.length === 0 ? (
        <div className="empty"><strong>No posts yet</strong><p>Run the crawler to discover real posts from active adapters.</p></div>
      ) : (
        <div className="list">
          {posts.map((p) => (
            <div key={p.id} className={`post-card ${p.status}`}>
              <div className="post-card-hdr">
                <div>
                  <PlatformTag platform={p.platform} />
                  <div className="post-card-title" style={{ marginTop: 4 }}>{p.title}</div>
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                  <button className="btn sm" onClick={() => setStatus(p.id, 'queued')} disabled={p.status === 'queued'}>+ queue</button>
                  <button className="btn sm" onClick={() => setStatus(p.id, 'skipped')} disabled={p.status === 'skipped'}>skip</button>
                </div>
              </div>
              <div className="post-card-meta">
                <span>{p.domain}</span>
                <span>· {p.age}</span>
                <span>· reach {p.reach}</span>
                <span>· <a href={p.url} target="_blank" rel="noreferrer" style={{ color: 'var(--accent)' }}>open</a></span>
              </div>
              <div className="post-card-snippet">{p.snippet || '—'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
