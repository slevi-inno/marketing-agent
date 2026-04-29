import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Campaign, ScheduledItem } from '@marketing-agent/shared';
import { ModuleHeader, ErrorBar, NoCampaign } from '../components';

interface SummaryRow {
  scheduled_id: string;
  status: string;
  posted_at: string | null;
  external_id: string | null;
  upvotes: number; replies: number; views: number; link_clicks: number;
}

export function PosterTracker({ campaign }: { campaign: Campaign | null }) {
  const [scheduled, setScheduled] = useState<ScheduledItem[]>([]);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = async () => {
    if (!campaign) return;
    const [s, sum] = await Promise.all([
      api.schedule.forCampaign(campaign.id),
      api.publish.summary(campaign.id),
    ]);
    setScheduled(s);
    setSummary(sum);
  };
  useEffect(() => { refresh(); }, [campaign?.id]);

  if (!campaign) return <><ModuleHeader num={6} title="Poster tracker" accent="post and measure" /><NoCampaign /></>;

  const post = async (id: string) => {
    setBusy(id); setError(null);
    try { await api.publish.post(id); await refresh(); }
    catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };

  const snapshot = async (id: string, body: any) => {
    await api.publish.snapshot(id, body);
    await refresh();
  };

  const totals = summary.reduce((acc, r) => ({
    posted: acc.posted + (r.status === 'posted' ? 1 : 0),
    upvotes: acc.upvotes + r.upvotes,
    replies: acc.replies + r.replies,
    views: acc.views + r.views,
    link_clicks: acc.link_clicks + r.link_clicks,
  }), { posted: 0, upvotes: 0, replies: 0, views: 0, link_clicks: 0 });

  return (
    <div className="module">
      <ModuleHeader num={6} title="Poster tracker" accent={`${totals.posted} posted · ${totals.link_clicks} clicks`} />
      <ErrorBar msg={error} />

      <div className="bar">
        <span className="chip">{totals.posted} posted</span>
        <span className="chip">{totals.upvotes} upvotes</span>
        <span className="chip">{totals.replies} replies</span>
        <span className="chip">{totals.views} views</span>
        <span className="chip ok">{totals.link_clicks} link clicks</span>
        <span style={{ marginLeft: 'auto', fontSize: 10, color: 'var(--ink3)' }}>
          (Posting is stubbed — wire OAuth per platform to enable real posting)
        </span>
      </div>

      {scheduled.length === 0 ? (
        <div className="empty"><strong>Nothing scheduled</strong><p>Approve and schedule comments in module 05.</p></div>
      ) : (
        <div className="list">
          {scheduled.map((s) => {
            const eng = summary.find((r) => r.scheduled_id === s.id);
            return (
              <div key={s.id} className="block">
                <div className="block-hdr">
                  <span className="block-hdr-label">{s.id} · scheduled {new Date(s.scheduled_for).toLocaleString()}</span>
                  <span className={`chip ${s.status === 'posted' ? 'ok' : s.status === 'failed' ? 'err' : ''}`}>{s.status}</span>
                </div>
                <div className="block-body">
                  <dl className="kvs" style={{ marginBottom: 8 }}>
                    <dt>Comment</dt><dd>{s.comment_id}</dd>
                    <dt>Post</dt><dd>{s.post_id}</dd>
                    {s.external_id && <><dt>External id</dt><dd>{s.external_id}</dd></>}
                    {s.posted_at && <><dt>Posted at</dt><dd>{new Date(s.posted_at).toLocaleString()}</dd></>}
                    {s.error && <><dt>Error</dt><dd style={{ color: 'var(--err)' }}>{s.error}</dd></>}
                  </dl>
                  {s.status !== 'posted' ? (
                    <button className="btn primary sm" onClick={() => post(s.id)} disabled={busy === s.id}>
                      {busy === s.id ? '…' : '▶ Post now (stub)'}
                    </button>
                  ) : eng ? (
                    <EngagementInput row={eng} onSnapshot={(body) => snapshot(s.id, body)} />
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function EngagementInput({ row, onSnapshot }: { row: SummaryRow; onSnapshot: (b: any) => void }) {
  const [up, setUp] = useState(row.upvotes);
  const [rep, setRep] = useState(row.replies);
  const [views, setViews] = useState(row.views);
  const [clicks, setClicks] = useState(row.link_clicks);
  const num = (v: number, set: (n: number) => void) => (
    <input type="number" value={v} onChange={(e) => set(+e.target.value)}
           style={{ width: 70, padding: '3px 6px', background: 'var(--paper)', border: '1px solid var(--border)', borderRadius: 3, fontFamily: 'var(--mono)', fontSize: 11 }} />
  );
  return (
    <div style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 10, color: 'var(--ink3)', flexWrap: 'wrap' }}>
      up {num(up, setUp)} replies {num(rep, setRep)} views {num(views, setViews)} clicks {num(clicks, setClicks)}
      <button className="btn sm" onClick={() => onSnapshot({ upvotes: up, replies: rep, views, link_clicks: clicks })}>+ snapshot</button>
    </div>
  );
}
