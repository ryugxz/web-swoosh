alter table football.tv_videos
  add column segments jsonb not null default '[]',
  add column picture text check(length(picture)<=150000 and picture ~ '^data:image/jpeg;base64,[a-zA-Z0-9+/]+=*$'),
  drop constraint tv_videos_video_key;
create unique index tv_fixture_video on football.tv_videos(video,cup,game) nulls not distinct;

create or replace function public.save_club_tv(command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  key uuid:=(command->>'id')::uuid;
  v football.tv_videos;
  fixture bigint:=(command->>'game')::bigint;
  tournament text:=command->>'cup';
  parts jsonb:=coalesce(command->'segments','[]');
  part jsonb;
  previous_start numeric:=-1;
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
  if jsonb_typeof(parts)<>'array' or jsonb_array_length(parts)>40 or
    (parts<>'[]' and (fixture is null or command->>'category'<>'Highlights'))
    then raise invalid_parameter_value; end if;
  for part in select value from jsonb_array_elements(parts) loop
    if jsonb_typeof(part)<>'object' or not (part ?& array['label','start','end']) or
      part-array['label','start','end']<>'{}' or jsonb_typeof(part->'label')<>'string' or
      length(trim(part->>'label')) not between 1 and 70 or (part->>'label') ~* '(youtu|https?:|www[.]|[[:cntrl:]])' or
      jsonb_typeof(part->'start')<>'number' or jsonb_typeof(part->'end')<>'number' or
      (part->>'start')::numeric<0 or (part->>'start')::numeric<previous_start or
      (part->>'end')::numeric<=(part->>'start')::numeric or (part->>'end')::numeric>86400
      then raise invalid_parameter_value; end if;
    previous_start:=(part->>'start')::numeric;
  end loop;
  if key is null then
    insert into football.tv_videos(video,title,category,cup,game,published,segments,picture)
    values(command->>'video',trim(command->>'title'),command->>'category',tournament,fixture,operation='publish',parts,command->>'picture') returning id into key;
  else
    update football.tv_videos set segments=parts,picture=command->>'picture',video=command->>'video',title=trim(command->>'title'),
      category=command->>'category',cup=tournament,game=fixture,published=operation='publish',
      revision=revision+1,updated_at=now() where id=key;
  end if;
  return key;
end $$;
revoke all on function public.save_club_tv(jsonb) from public,anon;
grant execute on function public.save_club_tv(jsonb) to authenticated;
