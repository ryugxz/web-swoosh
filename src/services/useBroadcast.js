import {useQuery} from '@tanstack/react-query';
import {findBroadcast, inBroadcastWindow} from './matchday';

async function loadBroadcast({signal}) {
  const response=await fetch('/api/matchday',{signal,cache:'no-store'});
  if (!response.ok) throw Error('Broadcast unavailable');
  return response.json();
}

export function useBroadcast(calendar, updated) {
  const enabled=calendar.some(game=>inBroadcastWindow(game,updated));
  const query=useQuery({
    queryKey:['matchday','official'],queryFn:loadBroadcast,enabled,
    staleTime:15000,refetchInterval:30000,retry:false
  });
  return enabled && !query.isError
    ? findBroadcast(calendar,query.data,Math.max(updated,query.dataUpdatedAt)) : null;
}
