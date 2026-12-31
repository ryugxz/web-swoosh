-- รายชื่อที่แอดมินยืนยันแยกจากการซ่อนผู้เล่นใน Squad
create table football.former_players (
  id uuid primary key default gen_random_uuid(),
  player_id uuid unique not null references public.players(id) on delete cascade,
  display_name text not null check (length(trim(display_name)) between 1 and 60),
  joined date,
  left_on date,
  apps integer check (apps >= 0),
  goals integer check (goals >= 0),
  assists integer check (assists >= 0),
  published boolean not null default false,
  revision integer not null default 1,
  check (joined <= left_on),
  check (apps is distinct from 0 or (coalesce(goals,0)=0 and coalesce(assists,0)=0))
);
create table football.former_honours (
  archive_id uuid references football.former_players(id) on delete cascade,
  honour_id uuid references public.club_honours(id) on delete cascade,
  primary key (archive_id,honour_id)
);
alter table football.former_players enable row level security;
alter table football.former_honours enable row level security;
revoke all on football.former_players, football.former_honours from public, anon, authenticated;

create function football.withdraw_former() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  update football.former_players set published=false, revision=revision+1
  where player_id=new.id;
  return new;
end $$;
revoke all on function football.withdraw_former() from public, anon, authenticated;
create trigger reset_former after update of is_active,status,position on public.players
for each row when (new.is_active is distinct from old.is_active or new.status is distinct from old.status
  or new.position is distinct from old.position) execute function football.withdraw_former();

create function public.former_players(editor boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if editor and public.is_admin() is not true then raise insufficient_privilege; end if;
  return jsonb_build_object('rows', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id',case when editor then p.id else f.id end,
      'name',case when editor then coalesce(f.display_name,p.nickname) else f.display_name end,
      'position',p.position,'joined',to_char(f.joined,'YYYY-MM'),'left_on',to_char(f.left_on,'YYYY-MM'),
      'apps',f.apps,'goals',f.goals,'assists',f.assists,
      'honours',coalesce((select jsonb_agg(jsonb_build_object('id',h.id,'name',h.name,'edition',h.edition)
        order by h.edition desc,h.name) from football.former_honours a join public.club_honours h on h.id=a.honour_id
        where a.archive_id=f.id),'[]'::jsonb)
    ) || case when editor then jsonb_build_object('revision',coalesce(f.revision,0),
      'published',coalesce(f.published,false),'nickname',p.nickname,'number',p.shirt_number) else '{}'::jsonb end
      order by f.left_on desc nulls last,f.display_name,p.id)
    from public.players p left join football.former_players f on p.id=f.player_id
    where not p.is_active and p.status in ('active','retired') and (editor or f.published)
  ),'[]'::jsonb),'honours',case when editor then coalesce((
    select jsonb_agg(jsonb_build_object('id',id,'name',name,'edition',edition) order by edition desc,name)
    from public.club_honours),'[]'::jsonb) end);
end $$;
revoke all on function public.former_players(boolean) from public;
grant execute on function public.former_players(boolean) to anon,authenticated;

create function public.save_former_player(command jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare
  target uuid;
  entry football.former_players;
  op text;
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  target := (command->>'id')::uuid;
  op := command->>'action';
  perform 1 from public.players where id=target and not is_active and status in ('active','retired') for update;
  if not found or op is null or op not in ('publish','draft','withdraw') then raise invalid_parameter_value; end if;
  select * into entry from football.former_players where player_id=target;
  if coalesce(entry.revision,0) is distinct from (command->>'revision')::integer then
    raise exception 'stale revision' using errcode='40001';
  end if;
  if op='withdraw' then
    if entry.published is not true then raise invalid_parameter_value; end if;
    update football.former_players set published=false,revision=revision+1 where player_id=target returning * into entry;
    return entry.revision;
  end if;
  if op='publish' and (command->'confirmed') is distinct from 'true'::jsonb then raise invalid_parameter_value; end if;
  if command->>'joined' !~ '^[0-9]{4}-(0[1-9]|1[0-2])$' or command->>'left_on' !~ '^[0-9]{4}-(0[1-9]|1[0-2])$'
    or (command->>'left_on'||'-01')::date>current_date or (command->>'joined'||'-01')::date>current_date
    or jsonb_typeof(command->'honours') is distinct from 'array' then raise invalid_parameter_value; end if;
  insert into football.former_players as prev (player_id,display_name,joined,left_on,apps,goals,assists,published)
  values(target,trim(command->>'name'),(command->>'joined'||'-01')::date,(command->>'left_on'||'-01')::date,
    (command->>'apps')::integer,(command->>'goals')::integer,(command->>'assists')::integer,op='publish')
  on conflict (player_id) do update set display_name=excluded.display_name,joined=excluded.joined,
    left_on=excluded.left_on,apps=excluded.apps,goals=excluded.goals,assists=excluded.assists,
    published=excluded.published,revision=prev.revision+1 returning * into entry;
  delete from football.former_honours where archive_id=entry.id;
  insert into football.former_honours select entry.id, value::uuid from jsonb_array_elements_text(command->'honours');
  return entry.revision;
end $$;
revoke all on function public.save_former_player(jsonb) from public,anon;
grant execute on function public.save_former_player(jsonb) to authenticated;
