import { useState, KeyboardEvent } from 'react';

export function ModuleHeader({ num, title, accent, sub }: { num: number; title: string; accent: string; sub?: string }) {
  return (
    <header className="module-hdr">
      <h2>{title.split(' ').slice(0, -1).join(' ')} <em>{title.split(' ').slice(-1)[0]}</em></h2>
      <p>Module {num} of 6 · {sub || accent}</p>
    </header>
  );
}

export function TagInput({ value, onChange, placeholder }: { value: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [draft, setDraft] = useState('');
  const handle = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const v = draft.trim();
    if (!v || value.includes(v)) { setDraft(''); return; }
    onChange([...value, v]);
    setDraft('');
  };
  return (
    <div className="tag-wrap" onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
      {value.map((t) => (
        <span className="tag" key={t}>
          {t}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== t))}>×</button>
        </span>
      ))}
      <input
        className="tag-input"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={handle}
        placeholder={placeholder || 'Type + Enter'}
      />
    </div>
  );
}

export function PlatformTag({ platform }: { platform: string }) {
  return <span className={`platform-tag pt-${platform}`}>{platform}</span>;
}

export function ErrorBar({ msg }: { msg: string | null }) {
  if (!msg) return null;
  return <div className="error-bar">⚠ {msg}</div>;
}

export function NoCampaign() {
  return (
    <div className="empty">
      <strong>No campaign selected</strong>
      <p>Create a campaign in <b>01 Campaign config</b> to get started.</p>
    </div>
  );
}
