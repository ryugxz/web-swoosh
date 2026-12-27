-- Phase 02.2. Local allowlist only. No scheduled jobs, credentials or legacy writes.
create schema football;
revoke all on schema football from public, anon, authenticated;
grant usage on schema football to authenticated, service_role;

create table football.seasons (
  label text primary key check (btrim(label) <> ''),
  sort_year smallint not null
);
create table football.tournaments (
  id text primary key,
  title text not null check (btrim(title) <> ''),
  game text, ft_status text,
  suggested text references football.seasons,
  override_season text references football.seasons,
  season text generated always as (coalesce(override_season,suggested)) stored references football.seasons,
  hidden boolean not null default false,
  checked_at timestamptz not null default now(),
  check (id like 'ft:%' or (id like 'manual:%' and suggested is null and override_season is not null)),
  unique (id,season)
);
create index on football.tournaments(season);
create index on football.tournaments(suggested);
create index on football.tournaments(override_season);
create table football.profile_defaults (
  singleton boolean primary key default true check(singleton),
  season text not null references football.seasons,
  tournament text,
  foreign key(tournament,season) references football.tournaments(id,season) on update cascade
);
create table football.identities (
  person text primary key check (btrim(person) <> ''),
  player uuid not null references public.players(id) on delete cascade,
  unique(person,player)
);
create index on football.identities(player);
create table football.fixtures (
  tournament text references football.tournaments,
  match_id bigint check(match_id>0),
  home text not null, away text not null, kickoff timestamptz,
  home_goals integer check(home_goals>=0), away_goals integer check(away_goals>=0),
  source text check(source in ('FT','EA')), ea text unique,
  primary key(tournament,match_id),
  check(home<>away and (home_goals is null)=(away_goals is null)),
  check((source is not distinct from 'EA')=(ea is not null)),
  check(source is null or home_goals is not null)
);
create index on football.fixtures(tournament,kickoff);
create table football.appearances (
  tournament text, match_id bigint, player uuid references public.players(id) on delete cascade,
  person text, confirmed_by uuid references public.profiles(id),
  role text not null check(role in ('start','sub_on','pending','played')),
  position text, rating numeric check(rating>0 and rating<=10),
  goals integer check(goals>=0), assists integer check(assists>=0),
  shots integer check(shots>=0), passes integer check(passes>=0),
  completed integer check(completed is null or completed between 0 and passes and passes is not null),
  tackles integer check(tackles>=0), won integer check(won is null or won between 0 and tackles and tackles is not null),
  saves integer check(saves>=0), red_cards integer check(red_cards>=0),
  primary key(tournament,match_id,player),
  foreign key(tournament,match_id) references football.fixtures on delete cascade,
  foreign key(person,player) references football.identities(person,player) on delete cascade,
  check(person is not null or confirmed_by is not null)
);
create index on football.appearances(player,tournament);
create index on football.appearances(person,player);
create index on football.appearances(confirmed_by);
create table football.audit (
  id bigint generated always as identity primary key,
  changed_at timestamptz not null default clock_timestamp(),
  actor uuid, entity text not null, action text not null, previous jsonb, current_row jsonb
);
create function football.record_change() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into football.audit(actor,entity,action,previous,current_row)
    values(auth.uid(),tg_table_name,tg_op,to_jsonb(old),to_jsonb(new));
  return null;
end $$;
revoke all on function football.record_change() from public;
do $$
declare t text;
begin
  foreach t in array array['seasons','tournaments','fixtures','identities','profile_defaults','appearances','audit'] loop
    execute format('alter table football.%I enable row level security',t);
    execute format('revoke all on football.%I from public,anon,authenticated,service_role',t);
    execute format('grant select on football.%I to authenticated,service_role',t);
    execute format('create policy admin_access on football.%I to authenticated using ((select public.is_admin())) with check ((select public.is_admin()))',t);
    execute format('create policy worker on football.%I to service_role using (true) with check (true)',t);
    if t <> 'audit' then
      execute format('grant insert,update,delete on football.%I to service_role',t);
    end if;
    if t in ('seasons','tournaments','identities','profile_defaults') then
      execute format('create trigger record_change after insert or update or delete on football.%I for each row execute function football.record_change()',t);
    end if;
  end loop;
end $$;
grant insert,update on football.seasons,football.profile_defaults to authenticated;
grant insert,delete on football.identities to authenticated;
grant insert(id,title,override_season,hidden),update(override_season,hidden) on football.tournaments to authenticated;
create policy manual_only on football.tournaments as restrictive for insert to authenticated
  with check(id like 'manual:%');

-- A corrected result must never retain the previous game's statistics.
create function football.invalidate_fixture() returns trigger
language plpgsql set search_path='' as $$
begin
  if (old.home,old.away,old.kickoff,old.home_goals,old.away_goals)
    is distinct from (new.home,new.away,new.kickoff,new.home_goals,new.away_goals) then
    delete from football.appearances where tournament=old.tournament and match_id=old.match_id;
    new.ea=null;
    new.source=null;
  end if;
  return new;
end $$;
create trigger invalidate_fixture before update on football.fixtures
  for each row execute function football.invalidate_fixture();

create view football.calendar with (security_invoker=true) as
select t.id,t.title,t.season,t.ft_status,t.hidden,count(f.match_id) games,
  count(f.home_goals) finished,
  min(f.kickoff) filter(where f.home_goals is null and f.kickoff>now()) next_kickoff,
  case when count(f.match_id)=0 then 'unknown'
       when count(f.home_goals)=count(f.match_id) then 'all_reported'
       when bool_or(f.home_goals is null and f.kickoff>now()) then 'scheduled'
       else 'awaiting' end as club_status
from football.tournaments t left join football.fixtures f on f.tournament=t.id group by t.id;
grant select on football.calendar to authenticated,service_role;

-- Public projection never exposes identities, EA identifiers or the admin audit.
create view public.football_player_matches with (security_barrier=true) as
select t.season,t.title,a.tournament,a.match_id,a.player,f.kickoff,f.home,f.away,f.home_goals,f.away_goals,
  f.source,a.role,a.position,a.rating,a.goals,a.assists,a.shots,a.passes,a.completed,a.tackles,a.won,a.saves,a.red_cards
from football.appearances a join football.fixtures f using(tournament,match_id)
join football.tournaments t on t.id=a.tournament join public.players p on p.id=a.player
where not t.hidden and t.season is not null and p.is_active and a.role<>'pending' and f.home_goals is not null;
revoke all on public.football_player_matches from public,anon,authenticated;
grant select on public.football_player_matches to anon,authenticated;


-- Read only, filtered exactly like the match detail. Nulls do not enter averages.
create view public.football_season_totals with (security_invoker=true) as
select season,tournament,player,count(*) as appearances,count(rating) as rated,
       round(avg(rating),2) as average_rating,sum(goals) as goals,count(goals) as goals_reported,
       sum(assists) as assists,count(assists) as assists_reported
from public.football_player_matches group by season,tournament,player;
revoke all on public.football_season_totals from public,anon,authenticated;
grant select on public.football_season_totals to anon,authenticated;

create trigger log_manual_confirmations after insert on football.appearances
  for each row when (new.confirmed_by is not null) execute function football.record_change();
