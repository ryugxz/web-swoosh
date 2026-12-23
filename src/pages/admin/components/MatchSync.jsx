import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { reviewMatches, syncMatches } from '../../../repositories/clubFeed';
import { format } from '../../../services/fixtures';

const eaUrl='https://proclubs.ea.com/api/fc/clubs/matches?platform=common-gen5&clubIds=671277&matchType=friendlyMatch&maxResultCount=10';
const time = iso => format(iso,{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})+' ICT';

export default function MatchSync({accountId}) {
  const client=useQueryClient();
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState('');
  const {data,refetch,isError}=useQuery({
    queryKey:['admin',accountId,'club-review'],queryFn:reviewMatches,refetchInterval:30000,gcTime:0,
  });
  const status=data?.state;
  const info=status?.summary;
  async function run(body={}) {
    setBusy(true);
    setMessage('');
    try {
      const result=await syncMatches(body);
      setMessage('Published '+result.verified+' matches · EA '+result.ea);
      await client.invalidateQueries({queryKey:['club-reports']});
    } catch {
      setMessage('Sync failed or busy. Check the latest status and retry.');
    } finally {
      setBusy(false);
      refetch();
    }
  }
  async function upload(e) {
    const file=e.target.files[0];
    e.target.value='';
    if(!file) return;
    try {
      if(file.size>3000000) throw Error();
      const games=JSON.parse(await file.text());
      if(!Array.isArray(games)||!games.length||games.length>10) throw Error();
      await run({games});
    } catch { setMessage('Choose the EA friendly matches JSON file.'); }
  }
  return <section className="office-sync">
    <h3>FT Leagues & EA Clubs</h3>
    <p>{isError?'Status unavailable':status?.status} {status?.finished_at && time(status.finished_at)}</p>
    {info && <p>EA {info.ea || '—'} · {info.archived ?? '—'} archived · {info.verified ?? '—'} verified</p>}
    <button className="office-add" disabled={busy} onClick={()=>run()}>{busy?'Syncing…':'Sync FT now'}</button>
    <details open>
      <summary>Import EA friendly matches</summary>
      <a href={eaUrl} target="_blank" rel="noreferrer">Open EA data ↗</a>
      <p>Save the latest 10 games as JSON and select the file here. Only Swoosh friendly matches are accepted.</p>
      <input type="file" disabled={busy} accept=".json,application/json" onChange={upload}/>
    </details>
    <p role="status">{message}</p>
    {data?.rows.filter(row=>row.candidates.length).map(row=><label key={row.ft_id}>
      <strong>#{row.ft_id} · {row.fixture.names.join(' vs ')} · {row.fixture.score?.join(' – ') || 'Awaiting FT'}</strong>
      <small>{time(row.fixture.kickoff)}</small>
      <select value={row.choice || ''} disabled={busy || row.fixture.score?.length!==2}
        onChange={e=>run({ft_id:row.ft_id,choice:e.target.value})}>
        <option value="">Auto · {row.suggested || 'Needs review'}</option>
        <option value="hold">Hold · Exclude stats</option>
        {row.candidates.map(c=><option key={c.id} value={c.id}>{time(c.kickoff)} · {c.score.join(' – ')} · {c.id}</option>)}
      </select>
    </label>)}
  </section>;
}
