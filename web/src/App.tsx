import { useEffect, useState } from 'react';
import { api } from './api';
import type { Campaign } from '@marketing-agent/shared';
import { CampaignConfig } from './modules/CampaignConfig';
import { SourceCrawler } from './modules/SourceCrawler';
import { ContextReader } from './modules/ContextReader';
import { CommentGenerator } from './modules/CommentGenerator';
import { SafetyScheduler } from './modules/SafetyScheduler';
import { PosterTracker } from './modules/PosterTracker';

const MODULES = [
  { id: 1, key: 'config', name: 'Campaign config' },
  { id: 2, key: 'crawler', name: 'Source crawler' },
  { id: 3, key: 'reader', name: 'Context reader' },
  { id: 4, key: 'generator', name: 'Comment generator' },
  { id: 5, key: 'safety', name: 'Safety + scheduler' },
  { id: 6, key: 'poster', name: 'Poster + tracker' },
] as const;

type ModuleKey = typeof MODULES[number]['key'];

export function App() {
  const [active, setActive] = useState<ModuleKey>('config');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [activeCampaignId, setActiveCampaignId] = useState<string | null>(null);

  const refreshCampaigns = async () => {
    const list = await api.campaigns.list();
    setCampaigns(list);
    if (!activeCampaignId && list.length) setActiveCampaignId(list[0].id);
  };

  useEffect(() => { refreshCampaigns().catch(console.error); }, []);

  const activeCampaign = campaigns.find((c) => c.id === activeCampaignId) ?? null;

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <h1>Promotion <em>engine</em></h1>
          <p>6 modules · single user</p>
        </div>
        {MODULES.map((m) => (
          <button
            key={m.key}
            className={`nav-item ${active === m.key ? 'active' : ''}`}
            onClick={() => setActive(m.key)}
          >
            <span className="nav-num">0{m.id}</span>
            <span>{m.name}</span>
          </button>
        ))}
        <div className="sidebar-footer">
          <div>Active campaign</div>
          {activeCampaign ? (
            <>
              <div className="cmp-pill">{activeCampaign.id}</div>
              <div style={{ marginTop: 4, fontSize: 10, color: 'var(--ink2)' }}>{activeCampaign.name}</div>
            </>
          ) : (
            <div style={{ marginTop: 4, fontSize: 10 }}>none — create one in module 01</div>
          )}
          {campaigns.length > 1 && (
            <select
              className="field"
              style={{ width: '100%', marginTop: 8, padding: '4px 6px', fontSize: 11 }}
              value={activeCampaignId ?? ''}
              onChange={(e) => setActiveCampaignId(e.target.value)}
            >
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          )}
        </div>
      </aside>
      <main className="main">
        {active === 'config' && (
          <CampaignConfig
            onCreated={async (c) => { await refreshCampaigns(); setActiveCampaignId(c.id); }}
            campaigns={campaigns}
            onSelect={setActiveCampaignId}
            activeCampaignId={activeCampaignId}
          />
        )}
        {active === 'crawler' && <SourceCrawler campaign={activeCampaign} />}
        {active === 'reader' && <ContextReader campaign={activeCampaign} />}
        {active === 'generator' && <CommentGenerator campaign={activeCampaign} />}
        {active === 'safety' && <SafetyScheduler campaign={activeCampaign} />}
        {active === 'poster' && <PosterTracker campaign={activeCampaign} />}
      </main>
    </div>
  );
}
