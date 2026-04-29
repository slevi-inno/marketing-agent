import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Campaign, CrawledPost, GeneratedComment } from '@marketing-agent/shared';
import { ModuleHeader, ErrorBar, NoCampaign, PlatformTag } from '../components';

export function CommentGenerator({ campaign }: { campaign: Campaign | null }) {
  const [posts, setPosts] = useState<CrawledPost[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [comments, setComments] = useState<GeneratedComment[]>([]);
  const [variants, setVariants] = useState(3);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campaign) return;
    api.crawler.posts(campaign.id, 'queued').then((qs) => {
      setPosts(qs);
      if (qs[0]) { setActiveId(qs[0].id); loadComments(qs[0].id); }
    });
  }, [campaign?.id]);

  const loadComments = async (postId: string) => {
    setComments(await api.comments.forPost(postId));
  };

  if (!campaign) return <><ModuleHeader num={4} title="Comment generator" accent="draft replies" /><NoCampaign /></>;

  const generate = async () => {
    if (!activeId) return;
    setBusy(true); setError(null);
    try {
      const drafts = await api.comments.generate(activeId, variants);
      setComments((prev) => [...drafts, ...prev]);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  const updateDraft = async (id: string, draft: string) => {
    setComments((prev) => prev.map((c) => c.id === id ? { ...c, draft } : c));
  };

  const saveDraft = async (id: string) => {
    const c = comments.find((x) => x.id === id);
    if (!c) return;
    const updated = await api.comments.update(id, c.draft);
    setComments((prev) => prev.map((x) => x.id === id ? updated : x));
  };

  const deleteDraft = async (id: string) => {
    await api.comments.delete(id);
    setComments((prev) => prev.filter((c) => c.id !== id));
  };

  const active = posts.find((p) => p.id === activeId);

  return (
    <div className="module">
      <ModuleHeader num={4} title="Comment generator" accent={`${comments.length} drafts`} />
      <ErrorBar msg={error} />

      {posts.length === 0 ? (
        <div className="empty"><strong>No queued posts</strong><p>Queue posts in the source crawler first.</p></div>
      ) : (
        <>
          <div className="bar">
            <span className="bar-label">Post:</span>
            <select value={activeId ?? ''} onChange={(e) => { setActiveId(e.target.value); loadComments(e.target.value); }}
                    style={{ flex: 1, padding: '5px 8px', background: 'var(--paper2)', border: '1px solid var(--border)', borderRadius: 3 }}>
              {posts.map((p) => <option key={p.id} value={p.id}>{p.title.slice(0, 80)}</option>)}
            </select>
            <span className="bar-label">Variants:</span>
            <input type="number" min={1} max={5} value={variants} onChange={(e) => setVariants(+e.target.value)}
                   style={{ width: 50, padding: '4px 8px', background: 'var(--paper2)', border: '1px solid var(--border)', borderRadius: 3 }} />
            <button className="btn primary" onClick={generate} disabled={busy}>
              {busy ? <><span className="spinner" /> …</> : '✎ Generate drafts'}
            </button>
          </div>

          {active && (
            <div className="block">
              <div className="block-hdr"><PlatformTag platform={active.platform} /> <span className="block-hdr-label">{active.title}</span></div>
              <div className="block-body" style={{ fontFamily: 'var(--sans)', fontSize: 12 }}>{active.snippet}</div>
            </div>
          )}

          <div className="list">
            {comments.length === 0 ? (
              <div className="empty"><strong>No drafts</strong><p>Click "Generate drafts" to write comments with AI.</p></div>
            ) : comments.map((c) => (
              <div key={c.id} className="block">
                <div className="block-hdr">
                  <span className="block-hdr-label">Variant {c.variant} · {c.angle}</span>
                  <span style={{ fontSize: 10, color: 'var(--ink3)' }}>{c.word_count} words</span>
                </div>
                <div className="block-body">
                  <textarea
                    value={c.draft}
                    onChange={(e) => updateDraft(c.id, e.target.value)}
                    style={{ width: '100%', minHeight: 80, background: 'var(--paper)', border: '1px solid var(--border)', borderRadius: 3, padding: 8, fontFamily: 'var(--sans)', fontSize: 13, color: 'var(--ink)', resize: 'vertical' }}
                  />
                  <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                    <button className="btn sm" onClick={() => saveDraft(c.id)}>Save edits</button>
                    <button className="btn sm" onClick={() => deleteDraft(c.id)}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
