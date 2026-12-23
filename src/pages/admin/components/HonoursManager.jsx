import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { previewOnly, removeHonour, saveHonour } from '../../../repositories/honoursRepository';
import { HonourCard } from '../../../sections/HonoursSection';

const empty = { name: '', edition: '', type: 'cup' };

export default function HonoursManager({ titles, refetch, busy, save }) {
  const client = useQueryClient();
  const [draft, setDraft] = useState(empty);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  function edit(title) {
    setMessage('');
    setError('');
    setDraft(title);
  }

  function change(action, message) {
    save(async () => {
      setError('');
      setMessage('');
      try {
        await action();
        setDraft(empty);
        setMessage(message);
        await client.invalidateQueries({ queryKey: ['honours'] });
        await refetch();
      } catch (err) {
        setError(err.message);
      }
    });
  }

  return <>
    <div className="office-honours">
      <form className="bg-swoosh-card p-6" onSubmit={event => {
        event.preventDefault();
        change(() => saveHonour(draft), draft.id ? 'Title updated.' : 'Title added.');
      }}>
        <fieldset disabled={busy}>
          <h3>{draft.id ? 'Edit title' : 'Add a title'}</h3>
          <label>Competition
            <input className="block mt-2 p-3 w-full" required maxLength={80} placeholder="e.g. TEL Cup"
              value={draft.name} onChange={e => edit({ ...draft, name: e.target.value })}/>
          </label>
          <label>Season or year
            <input className="block mt-2 p-3 w-full" required maxLength={40} placeholder="e.g. Season 2 · 2024/25"
              value={draft.edition} onChange={e => edit({ ...draft, edition: e.target.value })}/>
          </label>
          <div role="group" aria-label="Trophy style" className="flex gap-2">
            {['cup','league'].map(type => <button key={type} type="button" aria-pressed={type === draft.type}
              className="flex-1 border border-white/20 py-3"
              onClick={() => edit({ ...draft, type })}>{type === 'cup' ? 'Cup' : 'League'}</button>)}
          </div>
          <div className="flex gap-5 items-center">
            <button type="submit">{busy ? 'Saving…' : draft.id ? 'Save changes' : '+ Add honour'}</button>
            {draft.id && <button type="button" onClick={() => edit(empty)}>Cancel</button>}
          </div>
          <p className="text-xs text-white/65">{previewOnly ? 'Local preview · Saved in this browser only' : 'Changes appear on the home page immediately after saving.'}</p>
        </fieldset>
      </form>
      <div className="honours border border-white/10 flex flex-col justify-center p-6">
        <div className="fc-kicker mb-6">Home preview</div>
        <HonourCard title={{ ...draft, name: draft.name.trim() || 'Competition name', edition: draft.edition.trim() || 'Season' }}/>
      </div>
    </div>
    {error && <p className="mt-4 text-red-300" role="alert">{error}</p>}
    {message && <p className="mt-4 text-green-300" role="status">{message}</p>}
    <h3 className="mt-8 mb-3">Champions · {titles.length}</h3>
    {titles.map(title => <div key={title.id} className="flex flex-wrap items-center gap-4 border-t border-white/15 py-4">
      <div className="flex-1"><strong>{title.name}</strong><div className="text-white/65">{title.edition}</div></div>
      <button disabled={busy} className="text-[#dbb973]" onClick={() => {
        edit(title);
        window.scrollTo(0, 0);
      }}>Edit</button>
      <button disabled={busy} className="text-white/70" onClick={() => {
        if (window.confirm(`Remove ${title.name} (${title.edition}) from Club Honours?`)) {
          change(() => removeHonour(title.id), 'Title removed.');
        }
      }}>Remove</button>
    </div>)}
  </>;
}
