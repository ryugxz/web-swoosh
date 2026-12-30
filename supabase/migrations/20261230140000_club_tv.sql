create table football.tv_videos (
  id uuid primary key default gen_random_uuid(),
  video text not null unique check(video ~ '^[a-zA-Z0-9_-]{11}$'),
  title text not null check(length(title) between 1 and 100 and title ~ '[^[:space:]]' and title !~* '(youtu|https?:|www[.])'),
  category text not null check(category in ('Highlights','Interviews','Behind the scenes','Club')),
  cup text, game bigint, check((cup is null)=(game is null)),
  published boolean not null default false,
  revision integer not null default 1,
  updated_at timestamptz not null default now()
);
alter table football.tv_videos enable row level security;
revoke all on football.tv_videos from public,anon,authenticated;

create function public.club_tv(editor boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
  if editor and public.is_admin() is not true then raise insufficient_privilege; end if;
  return (select coalesce(jsonb_agg(to_jsonb(v)||jsonb_build_object('result',g.result)
    order by v.updated_at desc,v.id),'[]') from football.tv_videos v
    left join football.news_games g using(cup,game)
    where editor or (v.published and (v.game is null or g.result is not null)));
end $$;
revoke all on function public.club_tv(boolean) from public;
grant execute on function public.club_tv(boolean) to anon,authenticated;

create function public.save_club_tv(command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  key uuid:=(command->>'id')::uuid;
  v football.tv_videos;
  fixture bigint:=(command->>'game')::bigint;
  tournament text:=command->>'cup';
  operation text:=command->>'action';
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if key is not null then
    select * into v from football.tv_videos where id=key for update;
    if not found or v.revision is distinct from (command->>'revision')::integer then raise serialization_failure; end if;
    if operation='withdraw' then
      update football.tv_videos set published=false,revision=revision+1,updated_at=now() where id=key;
      return key;
    end if;
  end if;
  if operation is null or operation not in ('publish','draft') or
    command->'approved' is distinct from 'true'::jsonb or command ?| array['source','replay','fullGame'] or
    (fixture is not null and not exists(select 1 from football.news_games g where g.cup=tournament and g.game=fixture))
    then raise invalid_parameter_value; end if;
  if key is null then
    insert into football.tv_videos(video,title,category,cup,game,published)
    values(command->>'video',trim(command->>'title'),command->>'category',tournament,fixture,operation='publish') returning id into key;
  else
    update football.tv_videos set video=command->>'video',title=trim(command->>'title'),
      category=command->>'category',cup=tournament,game=fixture,published=operation='publish',
      revision=revision+1,updated_at=now() where id=key;
  end if;
  return key;
end $$;
revoke all on function public.save_club_tv(jsonb) from public,anon;
grant execute on function public.save_club_tv(jsonb) to authenticated;
