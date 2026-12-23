import { supabase } from '../lib/supabase';

export async function readReports() {
  const {data} = await supabase.from('club_reports').select('ft_id,report').throwOnError();
  return Object.fromEntries(data.map(row=>[row.ft_id,row.report]));
}

export async function reviewMatches() {
  const [status,review] = await Promise.all([
    supabase.from('club_sync').select('*').single().throwOnError(),
    supabase.from('club_review').select('*').order('ft_id',{ascending:false}).throwOnError(),
  ]);
  return {state:status.data,rows:review.data};
}

export async function syncMatches(body) {
  const {data,error} = await supabase.functions.invoke('sync-matches',{body});
  if(error) throw error;
  return data;
}
