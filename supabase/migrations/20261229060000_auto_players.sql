-- Admin decisions outrank suggestions. A withdrawal survives the next sync.
create table football.ea_holds (
  binding text primary key,
  actor uuid not null references public.profiles(id),
  changed_at timestamptz not null default now()
);
create table football.ea_auto (
  binding text primary key,
  player uuid not null references public.players(id) on delete cascade
);
alter table football.ea_holds enable row level security;
alter table football.ea_auto enable row level security;
revoke all on football.ea_holds,football.ea_auto from public,anon,authenticated,service_role;
create trigger ea_hold_history after insert or delete on football.ea_holds
  for each row execute function football.record_change();
create trigger ea_auto_history after insert or delete on football.ea_auto
  for each row execute function football.record_change();

alter view football.ea_candidates rename to ea_report_rows;

-- Count names before filtering identities: an unlinked duplicate is still ambiguous.
create view football.ea_evidence with (security_invoker=true) as
with roster as (
  select e.tournament,e.match_id,lower(btrim(e.label)) label,
    count(*) over(partition by e.tournament,e.match_id,lower(btrim(e.label))) names,
    case when a.role in ('start','sub_on','played') and e.p->>'role' in ('start','sub_on','played') and p.is_active then i.player end matched
  from football.ft_entries e
  left join football.identities i on i.person=e.person
  left join football.appearances a on a.tournament=e.tournament and a.match_id=e.match_id
    and a.player=i.player and a.person=e.person and a.played_home=e.played_home
  left join public.players p on p.id=i.player
), names as (
  select r.*,lower(btrim(stats->>'playername')) label,
    count(*) over(partition by tournament,match_id,lower(btrim(stats->>'playername'))) ea_names
  from football.ea_report_rows r
), evidence as (
  select n.*,f.matched,
    (n.copies<>1 or n.ea_names<>1 or n.label='' or coalesce(f.names,0)>1
      or (f.names=1 and f.matched is null) is true) ambiguous
  from names n left join (
    select tournament,match_id,label,max(names) names,min(matched::text)::uuid matched
    from roster group by tournament,match_id,label
  ) f using(tournament,match_id,label)
), proof as (
  select binding,min(matched::text)::uuid target
  from evidence group by binding
  having count(distinct matched)=1 and not bool_or(ambiguous)
)
select e.*,p.target,
  (p.target is not null and (e.matched=p.target or exists(
     select from roster x where x.tournament=e.tournament and x.match_id=e.match_id and x.matched=p.target
  ))) is true eligible
from evidence e left join proof p using(binding);
revoke all on football.ea_evidence from public,anon,authenticated,service_role;

-- Only accept one binding per player per match. Never silently transfer an old ID.
create function football.refresh_ea_auto() returns void
language plpgsql security definer set search_path='' as $$
begin
  perform pg_advisory_xact_lock(380038);
  with evidence as materialized (select * from football.ea_evidence)
  insert into football.ea_auto(binding,player)
  select distinct e.binding,e.target from evidence e
  where e.eligible and e.player is null
    and not exists(select from football.ea_holds h where h.binding=e.binding)
    and not exists(select from evidence x where x.tournament=e.tournament and x.match_id=e.match_id
      and x.binding<>e.binding and coalesce(x.player,x.target)=e.target)
  on conflict do nothing;
end $$;
revoke all on function football.refresh_ea_auto() from public,anon,authenticated,service_role;

create function football.after_ea_sync() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  perform football.refresh_ea_auto();
  return null;
end $$;
revoke all on function football.after_ea_sync() from public,anon,authenticated,service_role;
create trigger auto_players after update of status on public.club_sync
  for each row when (new.status='done') execute function football.after_ea_sync();
select football.refresh_ea_auto();

-- Revalidate on every read, even before the next sync. An admin-confirmed
-- account can survive a rename; automatic matches still require FT attendance.
create view football.ea_candidates with (security_invoker=true) as
with resolved as (
  select e.*,h.binding is not null held,
    case when e.player is not null then e.player
      when h.binding is null and e.eligible and a.player=e.target then a.player end resolved_player,
    e.player is null and a.player is not null and e.eligible and a.player=e.target automatic,
    (e.player is null and (e.ambiguous or (a.player is not null and e.target is distinct from a.player))) needs_review
  from football.ea_evidence e left join football.ea_auto a using(binding)
  left join football.ea_holds h using(binding)
)
select tournament,match_id,kickoff,ea_id,side,slot,opponent,stats,binding,
  resolved_player player,copies,
  count(*) over(partition by tournament,match_id,resolved_player) assignments,
  automatic,held,needs_review
from resolved;
revoke all on football.ea_candidates from public,anon,authenticated,service_role;

create or replace function public.review_ea_players(command jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  op text:=coalesce(command->>'action','read');
  candidate football.ea_candidates;
  target uuid;
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if op in ('confirm','remove') then
    perform pg_advisory_xact_lock(380038);
    select * into strict candidate from football.ea_candidates
      where ea_id=command->>'game' and slot=(command->>'slot')::int and stats->>'playername'=command->>'name'
        and tournament=command->>'cup' and match_id=(command->>'match')::bigint;
    target:=(command->>'player')::uuid;
    if op='remove' then
      if target is null or candidate.player is distinct from target then raise serialization_failure; end if;
      delete from football.ea_links where binding=candidate.binding;
      delete from football.ea_auto where binding=candidate.binding;
      insert into football.ea_holds(binding,actor) values(candidate.binding,auth.uid()) on conflict do nothing;
    else
      if candidate.player is not null or candidate.copies<>1 or not exists(select from public.players where id=target and is_active)
        or exists(select from football.ea_candidates c join football.ea_candidates other using(tournament,match_id)
          where c.binding=candidate.binding and other.player=target)
        or exists(select from football.appearances a
          where a.tournament=candidate.tournament and a.match_id=candidate.match_id and a.player=target
          and (a.role='pending' or a.played_home<>(candidate.side=0)))
      then raise invalid_parameter_value; end if;
      delete from football.ea_holds where binding=candidate.binding;
      delete from football.ea_auto where binding=candidate.binding;
      insert into football.ea_links(binding,player,confirmed_by) values(candidate.binding,target,auth.uid());
    end if;
  elsif op<>'read' then raise invalid_parameter_value;
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object(
    'game',ea_id,'cup',tournament,'match',match_id,'slot',slot,'kickoff',kickoff,'opponent',opponent,
    'name',stats->>'playername','goals',stats->>'goals','assists',stats->>'assists',
    'reusable',binding like 'id/%','player',player,'conflict',copies>1 or (player is not null and assignments>1),
    'automatic',automatic,'held',held,'needsReview',needs_review,
    'blocked',coalesce((select jsonb_agg(a.player) from football.appearances a
      where a.tournament=c.tournament and a.match_id=c.match_id and (a.role='pending' or a.played_home<>(c.side=0))),'[]'))
    order by kickoff desc,slot) from football.ea_candidates c),'[]');
end $$;
revoke all on function public.review_ea_players(jsonb) from public,anon;
grant execute on function public.review_ea_players(jsonb) to authenticated;
