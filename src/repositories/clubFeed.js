import { supabase } from '../lib/supabase';

export async function readLineup(id,signal) {
  const {data}=await supabase.from('club_lineups').select('ft_id,kickoff,teams,sides')
    .eq('ft_id',id).abortSignal(signal).throwOnError();
  return data.find(row=>String(row.ft_id)===String(id)) ?? null;
}

export async function readReports() {
  const {data} = await supabase.from('club_reports').select('ft_id,report').throwOnError();
  return Object.fromEntries(data.map(row=>[row.ft_id,row.report]));
}

export async function reviewMatches() {
  const [status, review, ea, reports] = await Promise.all([
    supabase.from('club_sync').select('*').single().throwOnError(),
    supabase.from('club_review').select('*').order('ft_id',{ascending:false}).throwOnError(),
    supabase.from('club_ea_status').select('*').maybeSingle().throwOnError(),
    supabase.from('club_reports').select('ft_id,ea_id').throwOnError(),
  ]);
  // A suggestion is not proof of publication (e.g. two FT fixtures claimed the same game).
  const selected = new Map(reports.data.map(row => [row.ft_id, row.ea_id]));
  return {
    state: status.data,
    rows: review.data.map(row => ({ ...row, selected: selected.get(row.ft_id) ?? null })),
    ea: ea.data,
  };
}

export async function syncMatches(body) {
  const {data,error} = await supabase.functions.invoke('sync-matches',{body});
  if(error) throw error;
  return data;
}
