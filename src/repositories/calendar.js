import { supabase } from '../lib/supabase';

export async function readCalendar(signal){
  const {data,error}=await supabase.rpc('ft_calendar').abortSignal(signal);
  if(error||!Array.isArray(data))throw Error('FT calendar unavailable');
  return data;
}
