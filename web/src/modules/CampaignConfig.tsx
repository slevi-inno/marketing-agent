import { useState } from 'react';
import { api } from '../api';
import type { Campaign, Intensity, Platform } from '@marketing-agent/shared';
import { ModuleHeader, TagInput, ErrorBar } from '../components';

const PLATFORMS: Platform[] = ['reddit', 'twitter', 'linkedin', 'quora', 'youtube', 'facebook', 'news'];

export function CampaignConfig({ onCreated, campaigns, onSelect, activeCampaignId }: {
  onCreated: (c: Campaign) => void;
  campaigns: Campaign[];
  onSelect: (id: string) => void;
  activeCampaignId: string | null;
}) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [keywords, setKeywords] = useState<string[]>([]);
  const [excluded, setExcluded] = useState<string[]>([]);
  const [platforms, setPlatforms] = useState<Platform[]>(['reddit', 'news', 'youtube']);
  const [intensity, setIntensity] = useState<Intensity>('subtle');
  const [maxPosts, setMaxPosts] = useState(10);
  const [minReach, setMinReach] = useState(40);
  const today = new Date().toISOString().slice(0, 10);
  const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(future);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const togglePlatform = (p: Platform) =>
    setPlatforms((prev) => prev.includes(p) ? prev.filter((x) => x !== p) : [...prev, p]);

  const submit = async () => {
    setError(null);
    setBusy(true);
    try {
      const c = await api.campaigns.create({
        name, topic, destination_url: destinationUrl, keywords,
        excluded_domains: excluded, target_platforms: platforms,
        promotion_intensity: intensity, max_posts_per_day: maxPosts,
        min_reach_score: minReach, start_date: startDate, end_date: endDate,
      });
      onCreated(c);
      setName(''); setTopic(''); setDestinationUrl(''); setKeywords([]); setExcluded([]);
    } catch (e: any) { setError(e.message); }
    finally { setBusy(false); }
  };

  return (
    <div className="module">
      <ModuleHeader num={1} title="Campaign config" accent="define the campaign" />
      <ErrorBar msg={error} />

      {campaigns.length > 0 && (
        <div className="bar">
          <span className="bar-label">Existing campaigns:</span>
          {campaigns.map((c) => (
            <button
              key={c.id}
              className={`btn sm ${c.id === activeCampaignId ? 'primary' : ''}`}
              onClick={() => onSelect(c.id)}
            >{c.name}</button>
          ))}
        </div>
      )}

      <div className="section">
        <div className="sec-title">Core identity</div>
        <div className="field">
          <label>Campaign name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. AI in healthcare Q3" />
        </div>
        <div className="field">
          <label>Topic — be specific, not broad</label>
          <textarea value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. How AI is changing diagnostics for small clinics in rural areas" />
          <div className="hint">The comment generator reads this verbatim. Vague = vague comments.</div>
        </div>
        <div className="field">
          <label>Destination URL</label>
          <input type="url" value={destinationUrl} onChange={(e) => setDestinationUrl(e.target.value)} placeholder="https://yourblog.com/article" />
        </div>
      </div>

      <div className="section">
        <div className="sec-title">Search keywords</div>
        <div className="field">
          <label>Keywords (type + Enter, min 2)</label>
          <TagInput value={keywords} onChange={setKeywords} placeholder="rural healthcare AI" />
        </div>
      </div>

      <div className="section">
        <div className="sec-title">Exclusions</div>
        <div className="field">
          <label>Excluded domains (type + Enter)</label>
          <TagInput value={excluded} onChange={setExcluded} placeholder="competitor.com" />
        </div>
      </div>

      <div className="section">
        <div className="sec-title">Target platforms</div>
        <div className="plat-grid">
          {PLATFORMS.map((p) => (
            <button key={p} className={`plat-btn ${platforms.includes(p) ? 'on' : ''}`} onClick={() => togglePlatform(p)}>{p}</button>
          ))}
        </div>
      </div>

      <div className="section">
        <div className="sec-title">Promotion rules</div>
        <div className="field">
          <label>Intensity</label>
          <div className="int-row">
            {(['subtle', 'moderate', 'direct'] as Intensity[]).map((i) => (
              <button key={i} className={`int-btn ${intensity === i ? 'on' : ''}`} onClick={() => setIntensity(i)}>
                {i}<small>{i === 'subtle' ? 'value only' : i === 'moderate' ? 'natural mention' : 'always link'}</small>
              </button>
            ))}
          </div>
        </div>
        <div className="row2">
          <div className="field"><label>Max posts / day</label>
            <input type="number" value={maxPosts} onChange={(e) => setMaxPosts(+e.target.value)} min={1} max={100} /></div>
          <div className="field"><label>Min reach score (0–100)</label>
            <input type="number" value={minReach} onChange={(e) => setMinReach(+e.target.value)} min={0} max={100} /></div>
        </div>
        <div className="row2">
          <div className="field"><label>Start date</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
          <div className="field"><label>End date</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
        </div>
      </div>

      <button className="btn primary" onClick={submit} disabled={busy} style={{ width: '100%', padding: 11 }}>
        {busy ? 'Creating…' : 'Create campaign →'}
      </button>
    </div>
  );
}
