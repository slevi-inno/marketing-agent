import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Campaign, ContextAnalysis, CrawledPost } from '@marketing-agent/shared';
import { ModuleHeader, ErrorBar, NoCampaign, PlatformTag } from '../components';

export function ContextReader({ campaign }: { campaign: Campaign | null }) {
  const [posts, setPosts] = useState<CrawledPost[]>([]);
  const [analyses, setAnalyses] = useState<Record<string, ContextAnalysis>>({});
  const [activeId, setActiveId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campaign) return;
    api.crawler.posts(campaign.id, 'queued').then((qs) => {
      setPosts(qs);
      setActiveId(qs[0]?.id ?? null);
    });
    api.context.forCampaign(campaign.id).then((rows) => {
      const map: Record<string, ContextAnalysis> = {};
      rows.forEach((r) => { map[r.post_id] = r; });
      setAnalyses(map);
    });
  }, [campaign?.id]);

  if (!campaign) return <><ModuleHeader num={3} title="Context reader" accent="extract context" /><NoCampaign /></>;

  const active = posts.find((p) => p.id === activeId) || null;
  const analysis = activeId ? analyses[activeId] : null;

  const analyse = async (postId: string) => {
    setBusy(true); setError(null);
    try {
      const a = await api.context.analyse(postId);
      setAnalyses((prev) => ({ ...prev, [postId]: a }));
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const analyseAll = async () => {
    for (const p of posts) {
      if (analyses[p.id]) continue;
      setActiveId(p.id);
      await analyse(p.id);
    }
  };

  return (
    <div className="module">
      <ModuleHeader num={3} title="Context reader" accent={`${Object.keys(analyses).length} of ${posts.length} analysed`} />
      <ErrorBar msg={error} />

      {posts.length === 0 ? (
        <div className="empty"><strong>No queued posts</strong><p>Queue posts in <b>02 Source crawler</b> first.</p></div>
      ) : (
        <>
          <div className="bar">
            <span className="bar-label">Queue ↓</span>
            {posts.map((p, i) => (
              <button
                key={p.id}
                className={`chip ${analyses[p.id] ? 'ok' : ''}`}
                onClick={() => setActiveId(p.id)}
                style={{ cursor: 'pointer', borderColor: p.id === activeId ? 'var(--accent)' : undefined }}
              >
                {i + 1}. {p.title.slice(0, 28)}{p.title.length > 28 ? '…' : ''}
              </button>
            ))}
            <button className="btn sm" onClick={analyseAll} disabled={busy} style={{ marginLeft: 'auto' }}>
              {busy ? <><span className="spinner" /> …</> : 'Analyse all'}
            </button>
          </div>

          {active && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <div>
                <div className="block">
                  <div className="block-hdr"><span className="block-hdr-label">Post</span></div>
                  <div className="block-body">
                    <PlatformTag platform={active.platform} />
                    <div className="serif" style={{ fontSize: 16, marginTop: 8 }}>{active.title}</div>
                    <div className="post-card-meta" style={{ marginTop: 8 }}>
                      <span>{active.domain}</span><span>· reach {active.reach}</span>
                    </div>
                    <div className="post-card-snippet" style={{ marginTop: 8 }}>{active.snippet}</div>
                  </div>
                </div>
                <button className="btn primary" style={{ width: '100%' }} onClick={() => analyse(active.id)} disabled={busy}>
                  {busy ? <><span className="spinner" /> Analysing…</> : analysis ? 'Re-analyse →' : 'Analyse this post →'}
                </button>
              </div>

              <div>
                {!analysis ? (
                  <div className="empty"><strong>Not analysed yet</strong><p>Click "Analyse" to extract context with AI.</p></div>
                ) : (
                  <>
                    <Block label="Summary"><div className="serif">{analysis.summary}</div></Block>
                    <Block label="Main claim">{analysis.main_claim}</Block>
                    <Block label="Sentiment">
                      <div style={{ display: 'flex', gap: 12, fontSize: 11 }}>
                        <span style={{ color: 'var(--err)' }}>neg {analysis.sentiment.negative}%</span>
                        <span style={{ color: 'var(--ink3)' }}>neu {analysis.sentiment.neutral}%</span>
                        <span style={{ color: 'var(--ok)' }}>pos {analysis.sentiment.positive}%</span>
                      </div>
                    </Block>
                    <Block label="Key entities">
                      {analysis.key_entities.map((e) => <span key={e} className="chip" style={{ marginRight: 4 }}>{e}</span>)}
                    </Block>
                    <Block label="Comment angles">
                      {analysis.conversation_angles.map((c, i) => (
                        <div key={i}><b>{c.type}:</b> {c.angle}</div>
                      ))}
                    </Block>
                    <Block label="Comment hooks">
                      {analysis.comment_hooks.map((h, i) => (
                        <div key={i} style={{ borderLeft: '2px solid var(--border2)', paddingLeft: 10, marginBottom: 4 }}>"{h}"</div>
                      ))}
                    </Block>
                    <Block label="Writing guidance">
                      <dl className="kvs">
                        <dt>Audience</dt><dd>{analysis.audience_sophistication}</dd>
                        <dt>Opportunity</dt><dd>{analysis.engagement_opportunity}</dd>
                        <dt>Tone</dt><dd>{analysis.recommended_tone}</dd>
                        <dt>Length</dt><dd>{analysis.word_count_suggestion} words</dd>
                      </dl>
                    </Block>
                  </>
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="block">
      <div className="block-hdr"><span className="block-hdr-label">{label}</span></div>
      <div className="block-body">{children}</div>
    </div>
  );
}
