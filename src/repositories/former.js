import {previewDatabase,supabase} from '../lib/supabase';
import {manageSeasons} from './seasonsRepository';

export async function formerCommand(input){
  if(previewDatabase)return manageSeasons({action:'former',input});
  const read=['editor','list'].includes(input.action);
  const {data,error}=read?await supabase.rpc('former_players',{editor:input.action==='editor'}):
    await supabase.rpc('save_former_player',{command:input});
  if(error)throw error;
  return data;
}
