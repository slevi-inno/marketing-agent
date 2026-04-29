import { useEffect, useState } from 'react';
import { api } from '../api';
import type { Campaign, GeneratedComment, SafetyResult, ScheduledItem } from '@marketing-agent/shared';
import { ModuleHeader, ErrorBar, NoCampaign } from '../components';

export function SafetyScheduler({ campaign }: { campaign: Campaign | null }) {
  const [comments, setComments] = useState<GeneratedComment[]>([]);
  const [safety, setSafety] = useState<Record<string, SafetyResult>>({});
  const [scheduled, setScheduled] = useState<ScheduledItem[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!campaign) return;
    Promise.all([
      api.comments.forCampaign(campaign.id),
      api.safety.forCampaign(campaign.id),
      api.schedule.forCampaign(campaign.id),
    ]).then(([cs, ss, sched]) => {
      setComments(cs);
      const map: Record<string, SafetyResult> = {};
      ss.forEach((s) => { map[s.comment_id] = s; });
      setSafety(map);
      setScheduled(sched);
    });
  }, [campaign?.id]);

  if (!campaign) return <><ModuleHeader num={5} title="Safety scheduler" accent="approve and queue" /><NoCampaign /></>;

  const check = async (id: string) => {
    setBusy(id); setError(null);
    try {
      const r = await api.safety.check(id);
      setSafety((prev) => ({ ...prev, [id]: r }));
    } catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };

  const checkAll = async () => {
    for (const c of comments) if (!safety[c.id]) await check(c.id);
  };

  const schedule = async (commentId: string, when: string) => {
    setBusy(commentId); setError(null);
    try {
      const item = await api.schedule.create(commentId, when);
      setScheduled((prev) => [...prev, item]);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(null); }
  };

  const verdictChip = (v: SafetyResult['verdict']) => {
    const cls = v === 'pass' ? 'ok' : v === 'flag' ? 'warn' : 'err';
    return <span className={`chip ${cls}`}>{v}</span>;
  };

  const isScheduled = (commentId: string) => scheduled.some((s) => s.comment_id === commentId);

  return (
    <div className="module">
      <ModuleHeader num={5} title="Safety scheduler" accent={`${Object.keys(safety).length} of ${comments.length} reviewed`} />
      <ErrorBar msg={error} />

      <div className="toolbar">
        <button className="btn primary" onClick={checkAll} disabled={!!busy}>Check all unreviewed</button>
        <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ink3)' }}>
          {scheduled.length} scheduled
        </span>
      </div>

      {comments.length === 0 ? (
        <div className="empty"><strong>No drafts</strong><p>Generate comment drafts in module 04 first.</p></div>
      ) : (
        <div className="list">
          {comments.map((c) => {
            const s = safety[c.id];
            const sched = scheduled.find((x) => x.comment_id === c.id);
            return (
              <div key={c.id} className="block">
                <div className="block-hdr">
                  <span className="block-hdr-label">Variant {c.variant} · {c.angle}</span>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {s ? verdictChip(s.verdict) : <span className="chip">unreviewed</span>}
                    {sched && <span className="chip ok">scheduled {new Date(sched.scheduled_for).toLocaleString()}</span>}
                  </div>
                </div>
                <div className="block-body">
                  <div style={{ fontFamily: 'var(--sans)', fontSize: 13, color: 'var(--ink)', marginBottom: 8 }}>{c.draft}</div>
                  {s && s.reasons.length > 0 && (
                    <ul style={{ fontSize: 11, color: 'var(--ink3)', paddingLeft: 18, marginBottom: 8 }}>
                      {s.reasons.map((r, i) => <li key={i}>{r}</li>)}
                    </ul>
                  )}
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                    <button className="btn sm" onClick={() => check(c.id)} disabled={busy === c.id}>
                      {busy === c.id ? '…' : s ? 're-check' : 'safety check'}
                    </button>
                    {!sched && s?.verdict !== 'block' && (
                      <ScheduleControl onSchedule={(when) => schedule(c.id, when)} disabled={isScheduled(c.id)} />
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function ScheduleControl({ onSchedule, disabled }: { onSchedule: (when: string) => void; disabled?: boolean }) {
  const defaultWhen = new Date(Date.now() + 3600_000).toISOString().slice(0, 16);
  const [when, setWhen] = useState(defaultWhen);
  return (
    <>
      <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)}
             style={{ padding: '4px 8px', background: 'var(--paper2)', border: '1px solid var(--border)', borderRadius: 3, fontFamily: 'var(--mono)', fontSize: 11 }} />
      <button className="btn sm primary" disabled={disabled} onClick={() => onSchedule(new Date(when).toISOString())}>schedule →</button>
    </>
  );
}
