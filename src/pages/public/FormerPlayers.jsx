import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import SquadTabs from '../../components/SquadTabs';
import {formerCommand} from '../../repositories/former';
import {getPositionGroup} from '../../utils/playerPosition';

const groups={All:'All positions',GK:'Goalkeepers',DEF:'Defenders',MID:'Midfielders',FWD:'Forwards'};
const dateFormat=new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric',timeZone:'UTC'});
const month=value=>value?dateFormat.format(new Date(value+'-01')):'—';

function ArchiveRow({player}){
  const {name,position,joined,left_on,apps,goals,assists,honours}=player;
  return <details className="former-row">
    <summary>
      <span className="former-pos">{position}</span>
      <strong>{name}</strong>
      <span className="former-term">{joined&&left_on?month(joined)+' – '+month(left_on):
        joined?'Joined '+month(joined):left_on?'Left '+month(left_on):'—'}</span>
      <span className="former-toggle" aria-hidden="true"/>
    </summary>
    <dl>
      <div><dt>Appearances</dt><dd>{apps??'—'}</dd></div>
      <div><dt>Goals</dt><dd>{goals??'—'}</dd></div>
      <div><dt>Assists</dt><dd>{assists??'—'}</dd></div>
      <div><dt>Club honours</dt><dd>{honours.length?honours.map(h=>
        <div key={h.id}>{h.name} <em>{h.edition}</em></div>):'—'}</dd></div>
    </dl>
  </details>;
}

export default function FormerPlayers(){
  const [term,search]=useState('');
  const [position,filter]=useState('All');
  const {data,isLoading,isError,refetch}=useQuery({queryKey:['former','public'],
    queryFn:()=>formerCommand({action:'list'}),retry:1,refetchInterval:60000});
  const rows=data?.rows??[];
  const list=rows.filter(p=>(position==='All'||getPositionGroup(p.position)===position)
    && p.name.toLowerCase().includes(term.trim().toLowerCase()));
  return <section className="fc-section former">
    <div className="fc-title"><h1>Former <em>Players</em></h1></div>
    <SquadTabs/>
    {isLoading?<p>Loading players…</p>:isError?<button onClick={()=>refetch()}>Unable to load players · Retry</button>:
      !rows.length?<p>No former players published yet.</p>:<>
        <div className="former-tools">
          <span className="fc-kicker" aria-live="polite">{list.length} {list.length===1?'player':'players'}</span>
          <input type="search" placeholder="Search by name" aria-label="Search by name" value={term} onChange={e=>search(e.target.value)}/>
          <select aria-label="Position" value={position} onChange={e=>filter(e.target.value)}>
            {Object.entries(groups).map(([value,label])=><option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {list.map(p=><ArchiveRow key={p.id} player={p}/>)}
        {!list.length?<p>No players found. <button className="fc-textlink" onClick={()=>{search('');filter('All');}}>Clear filters</button></p>:
          <p className="former-note">Swoosh records only. A dash (—) means the record is unconfirmed.</p>}
      </>}
  </section>;
}
