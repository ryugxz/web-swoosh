create table football.news (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 120 and title ~ '[^[:space:]]'),
  body text not null check (length(body) between 1 and 5000 and body ~ '[^[:space:]]'),
  cover text not null check (cover in ('captains','keeper','midfield')),
  cup text, game bigint check (game > 0),
  check ((cup is null) = (game is null)),
  published_at timestamptz,
  updated_at timestamptz not null default now(),
  revision integer not null default 1,
  unique(cup,game)
);
alter table football.news enable row level security;
revoke all on football.news from public,anon,authenticated;

-- Read the same published fixtures as Match Centre, including score corrections.
create view football.news_games as
select substr(t.id,4) cup,(m->>'matchId')::bigint game,
  jsonb_build_object('home',m#>>'{team,0,name}','away',m#>>'{team,1,name}',
    'score',m->'fullTime','competition',t.title,'season',t.season) result
from football.ft_snapshots s join football.tournaments t on t.id=s.tournament
cross join lateral jsonb_array_elements(s.fixtures) m
where not t.hidden and t.season is not null
  and '6609798d55398026bf3eac3b' in (m#>>'{team,0,_id}',m#>>'{team,1,_id}')
  and jsonb_array_length(m->'fullTime')=2
  and m#>>'{fullTime,0}' ~ '^[0-9]+$' and m#>>'{fullTime,1}' ~ '^[0-9]+$';
revoke all on football.news_games from public,anon,authenticated;

create function public.club_news(editor boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if editor and public.is_admin() is not true then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(n)||jsonb_build_object('result',g.result)
    order by case when editor then n.updated_at else n.published_at end desc,n.id),'[]')
    from football.news n left join football.news_games g using(cup,game)
    where editor or (n.published_at is not null and (n.game is null or g.result is not null)));
end $$;
revoke all on function public.club_news(boolean) from public;
grant execute on function public.club_news(boolean) to anon,authenticated;

create function public.match_news(cup_id text,game_id bigint)
returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('id',n.id,'title',n.title)
  from football.news n join football.news_games g using(cup,game)
  where n.published_at is not null and n.cup=cup_id and n.game=game_id;
$$;
revoke all on function public.match_news(text,bigint) from public;
grant execute on function public.match_news(text,bigint) to anon,authenticated;

create function public.save_club_news(command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  item football.news;
  action text:=command->>'action';
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if action is null or action not in ('draft','publish','withdraw') then raise invalid_parameter_value; end if;
  if command->>'id' is not null then
    select * into item from football.news where id=(command->>'id')::uuid for update;
    if not found or item.revision is distinct from (command->>'revision')::integer then
      raise serialization_failure;
    end if;
  end if;
  if action='withdraw' then
    if item.published_at is null then raise invalid_parameter_value; end if;
    update football.news set published_at=null,updated_at=now(),revision=revision+1 where id=item.id;
    return item.id;
  end if;
  if action='draft' and item.published_at is not null then raise invalid_parameter_value; end if;
  item.title:=btrim(command->>'title');
  item.body:=btrim(command->>'body');
  item.cover:=command->>'cover';
  item.cup:=command->>'cup';
  item.game:=(command->>'game')::bigint;
  if item.game is not null and not exists(select from football.news_games g
      where g.cup=item.cup and g.game=item.game) then raise invalid_parameter_value; end if;
  if action='publish' then item.published_at:=coalesce(item.published_at,now()); end if;
  if item.id is null then
    insert into football.news(title,body,cover,cup,game,published_at)
    values(item.title,item.body,item.cover,item.cup,item.game,item.published_at) returning id into item.id;
  else
    update football.news set title=item.title,body=item.body,cover=item.cover,cup=item.cup,game=item.game,
      published_at=item.published_at,updated_at=now(),revision=revision+1 where id=item.id;
  end if;
  return item.id;
end $$;
revoke all on function public.save_club_news(jsonb) from public,anon;
grant execute on function public.save_club_news(jsonb) to authenticated;
