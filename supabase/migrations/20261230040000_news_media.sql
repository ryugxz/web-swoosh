-- Store only the reviewed highlight ID and a small, browser-reencoded poster.
-- Full-match links have no field in either the editor RPC or the public view.
alter table football.news
  add column highlight text check (highlight ~ '^[A-Za-z0-9_-]{11}$'),
  add column picture text check (length(picture)<=150000 and picture ~ '^data:image/jpeg;base64,/9j/[A-Za-z0-9+/]+=*$');

alter function public.save_club_news(jsonb) rename to save_news_text;
revoke all on function public.save_news_text(jsonb) from public,anon,authenticated;
create function public.save_club_news(command jsonb)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  story uuid;
  clip text:=command->>'highlight';
begin
  if public.is_admin() is not true then raise insufficient_privilege; end if;
  if command->>'action'='withdraw' then return public.save_news_text(command); end if;
  if command ?| array['source','replay','fullGame'] or
    concat(command->>'title',' ',command->>'body') ~* '(youtu[.]be|youtube(-nocookie)?[.]com|https?:[/][/])' or
    (clip is not null and command->'approved' is distinct from 'true'::jsonb)
    then raise invalid_parameter_value; end if;
  story:=public.save_news_text(command);
  update football.news set highlight=clip, picture=command->>'picture' where id=story;
  return story;
end $$;
revoke all on function public.save_club_news(jsonb) from public,anon;
grant execute on function public.save_club_news(jsonb) to authenticated;
