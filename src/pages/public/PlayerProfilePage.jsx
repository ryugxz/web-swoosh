import PlayerRail from '../../components/ui/PlayerRail';
import { useQuery } from '@tanstack/react-query';
import { playerFootballProfile } from '../../repositories/seasonsRepository';
import PlayerStatistics from '../../components/PlayerStatistics';
import { useState } from 'react';
import { portraitSheet } from '../../utils/portraitSheets';
import { useParams, Link } from 'react-router-dom';
import { useSquad } from '../../hooks/queries/usePlayerQueries';
import PlayerPortrait from '../../components/ui/PlayerPortrait';
import ShirtBack from '../../components/ui/ShirtBack';
import { getPositionGroup } from '../../utils/playerPosition';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import ErrorState from '../../components/ui/ErrorState';
import '../../styles/player.css';
import '../../styles/palace.css';

import {playerFacts} from '../../services/playerFacts.mjs'
import crest from '../../assets/images/logo-swoosh.png'
import {Totals} from '../../components/ProfileNumbers'
import {clubId} from '../../services/fixtures'
import {playerGames} from '../../services/playerSeasonStats.mjs'
const roles={GK:'Goalkeeper',DEF:'Defender',MID:'Midfielder',FWD:'Forward'}
function Stage({player:p,players,games}){
 const facts=playerFacts(p)
 const [failed,setFailed]=useState(false)
 return <section className="pc-stage">
 <div className="pc-bio"><h1><span>{p.shirt_number}</span> {p.name}</h1><b>{roles[getPositionGroup(p.position)]} · {p.position}</b>
 <dl>{facts.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>{/^https:\/\/(www\.)?instagram\.com\//i.test(p.instagram)&&<a href={p.instagram} target="_blank" rel="noreferrer">Instagram ↗</a>}</div>
 <div className="pc-portrait">{!failed&&portraitSheet(p)?<ShirtBack player={p} eager onImageError={()=>setFailed(true)}/>:<PlayerPortrait player={p} eager/>}</div>
 {games.length>0&&<div className="pc-record"><small>All time</small><h2>Swoosh career</h2><Totals games={games}/></div>}
 <Link className="pc-kit" to="/#kit-section"><img alt="" src={crest}/><span>{p.name} {p.shirt_number}<b>Club kit ↗</b></span></Link>
 <PlayerRail players={players} player={p} Anchor={Link} link={other=>({to:'/player/'+other.id})} squad={{to:'/squad'}}/>
 </section>
}

function Profile({player,players}){
 const enabled=import.meta.env.DEV || import.meta.env.VITE_FOOTBALL_PROFILES==='true'
 const {data,isLoading,isError,refetch}=useQuery({
   queryKey:['football-profile',player.id],queryFn:()=>playerFootballProfile(player.id),
   enabled,retry:1,gcTime:0
 })
 const games=enabled?playerGames(data?.games??[]).filter(g=>g.team===clubId):[]
 return <>
  <div className="player-toolbar"><Link to="/squad" className="fc-textlink">← Full squad</Link></div>
  <div className="pc"><Stage player={player} players={players} games={games}/></div>
  {enabled&&isLoading&&<LoadingSpinner message="Loading statistics…"/>}
  {enabled&&isError&&<ErrorState message="Unable to load statistics." onRetry={()=>refetch()}/>}
  {enabled&&!!data?.games?.length&&<PlayerStatistics player={player} data={data}/>}
 </>
}
export default function PlayerProfilePage() {
  const { id } = useParams();
  const { data: players = [], isLoading, isError } = useSquad();
  if (isLoading) return <LoadingSpinner message="Loading profile..." />;
  if (isError) return <ErrorState message="Unable to load the squad." />;
  const player = players.find(p => p.id === id || p.firebase_id === id);
  if (!player) return <ErrorState message="Player not found." />;
  return <Profile key={player.id} player={player} players={players}/>;
}
