import {previewDatabase,supabase} from '../lib/supabase';
import {manageSeasons} from './seasonsRepository';

export async function tvCommand(input){
  if(previewDatabase)return manageSeasons({action:'tv',input});
  const read=['editor','list'].includes(input.action);
  const {data,error}=read?await supabase.rpc('club_tv',{editor:input.action==='editor'}):
    await supabase.rpc('save_club_tv',{command:input});
  if(error)throw error;
  return data;
}
export const tvQuery={queryKey:['club-tv'],queryFn:()=>tvCommand({action:'list'}),staleTime:15000,refetchInterval:60000,retry:1};
