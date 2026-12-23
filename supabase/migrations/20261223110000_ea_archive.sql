-- FT completion is independent of EA ingestion. Preserve the last success on errors.
alter table public.club_sync add column ft_success_at timestamptz;
update public.club_sync set ft_success_at = finished_at where status = 'done';

create schema if not exists private;
grant usage on schema private to service_role;
create function private.track_ft_success() returns trigger
language plpgsql security invoker set search_path = '' as $$
begin
  if new.status = 'done' then new.ft_success_at := new.finished_at; end if;
  return new;
end $$;
revoke all on function private.track_ft_success() from public, anon, authenticated;
create trigger remember_ft_success before update of status on public.club_sync
  for each row execute function private.track_ft_success();

create table public.club_ea_status (
  id int primary key check (id = 1),
  checked_at timestamptz,
  last_attempt_at timestamptz,
  failed boolean not null default false,
  gap boolean not null default false,
  new_at timestamptz,
  new_source text check (new_source in ('windows','json')),
  imported_at timestamptz,
  source text check (source in ('windows','json')),
  added int not null default 0,
  duplicates int not null default 0,
  rejected int not null default 0,
  archived bigint not null
);
insert into public.club_ea_status(id, archived) select 1, count(*) from public.club_games;
alter table public.club_ea_status enable row level security;
revoke all on public.club_ea_status from public, anon, authenticated;
grant select, update on public.club_ea_status to service_role;
grant select on public.club_ea_status to authenticated;
create policy ea_status_admin on public.club_ea_status for select to authenticated
  using ((select public.is_admin()));

-- Store only IDs and counts in the intake log, never raw EA responses or credentials.
create table private.club_ea_runs (
  received_at timestamptz not null default clock_timestamp(),
  observed_at timestamptz not null,
  source text not null,
  failed boolean not null,
  ids text[] not null,
  added int not null,
  duplicates int not null,
  rejected int not null,
  gap_detected boolean not null
);
create index club_ea_recent_window on private.club_ea_runs(observed_at desc)
  where source = 'windows' and not failed and cardinality(ids) > 0;
alter table private.club_ea_runs enable row level security;
revoke all on private.club_ea_runs from public, anon, authenticated;
grant select, insert on private.club_ea_runs to service_role;

-- The Edge Function passes only validated cleanGame rows. Serializing on the
-- singleton keeps inserts, rollups and the comparison window in one transaction.
create function public.archive_ea_games(
  games jsonb, rejected_count int, origin text, collected_at timestamptz, failure boolean
) returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  s public.club_ea_status%rowtype;
  window_ids text[];
  prior_ids text[];
  inserted int;
  repeated int;
  gap_found boolean := false;
  received timestamptz := clock_timestamp();
  unsuccessful boolean;
begin
  if origin is null or origin not in ('windows','json') or collected_at is null
     or not isfinite(collected_at) or collected_at > received + interval '5 minutes'
     or failure is null or rejected_count is null or rejected_count not between 0 and 10
     or jsonb_typeof(games) is distinct from 'array'
     or jsonb_array_length(games) + rejected_count > 10
     or (failure and jsonb_array_length(games) > 0) then
    raise exception 'Invalid EA batch' using errcode = '22023';
  end if;
  unsuccessful := failure or (rejected_count > 0 and jsonb_array_length(games) = 0);
  select * into strict s from public.club_ea_status where id = 1 for update;
  window_ids := array(select distinct g->>'id' from jsonb_array_elements(games) g);
  insert into public.club_games(id,kickoff,game)
    select id,kickoff,game from jsonb_to_recordset(games) as g(id text,kickoff timestamptz,game jsonb)
    on conflict (id) do nothing;
  get diagnostics inserted = row_count;
  repeated := jsonb_array_length(games) - inserted;

  -- Replaying queued older batches can recover unseen games, but cannot roll
  -- back the device heartbeat or clear an outage from a later attempt.
  if origin = 'windows' and not unsuccessful and cardinality(window_ids) = 10
     and (s.checked_at is null or collected_at > s.checked_at) then
    select ids into prior_ids from private.club_ea_runs
      where source = 'windows' and not failed and cardinality(ids) > 0
      order by observed_at desc limit 1;
    gap_found := prior_ids is not null and not (prior_ids && window_ids);
  end if;

  insert into private.club_ea_runs(observed_at,source,failed,ids,added,duplicates,rejected,gap_detected)
    values(collected_at,origin,unsuccessful,window_ids,inserted,repeated,rejected_count,gap_found);
  update public.club_ea_status set
    last_attempt_at = case when origin = 'windows' then greatest(last_attempt_at,collected_at) else last_attempt_at end,
    checked_at = case when origin = 'windows' and not unsuccessful then greatest(checked_at,collected_at) else checked_at end,
    failed = case when origin = 'windows' and (last_attempt_at is null or collected_at > last_attempt_at)
                  then unsuccessful else failed end,
    gap = gap or gap_found,
    new_at = case when inserted > 0 then received else new_at end,
    new_source = case when inserted > 0 then origin else new_source end,
    imported_at = case when origin = 'json' then received else imported_at end,
    added = inserted, duplicates = repeated, rejected = rejected_count, source = origin,
    archived = archived + inserted
  where id = 1 returning * into s;
  return to_jsonb(s);
end $$;

create function public.ack_ea_gap() returns void
language sql security invoker set search_path = '' as $$
  update public.club_ea_status set gap = false where id = 1;
$$;
revoke all on function public.archive_ea_games(jsonb,int,text,timestamptz,boolean), public.ack_ea_gap()
  from public, anon, authenticated;
grant execute on function public.archive_ea_games(jsonb,int,text,timestamptz,boolean), public.ack_ea_gap()
  to service_role;
