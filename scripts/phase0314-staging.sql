-- เฉพาะ web-swoosh-staging นอกโฟลเดอร์ migration ปกติ
do $$ begin
  if to_regclass('public.club_scheduler') is not null or
    not exists(select from public.players where nickname='DemoKeeper') or
    (select count(*) from public.players)<>3 then raise exception 'Unexpected environment'; end if;
end $$;

create table football.qa314_receipts(
  actor uuid not null, run_id uuid not null,
  game integer not null check(game in (31102,31103)),
  gap boolean not null default false,
  primary key(actor,run_id,game)
);
alter table football.qa314_receipts enable row level security;
revoke all on football.qa314_receipts from public,anon,authenticated,service_role;

create function public.qa314_queue(run uuid, op text, ids integer[], missed boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  who uuid:=auth.uid();
  added int:=0;
  total int;
  warning boolean;
begin
  if who is null or public.is_admin() is not true then raise insufficient_privilege; end if;
  if run is null or ids is null or missed is null or cardinality(ids)>2
    or not (ids <@ array[31102,31103]) or cardinality(ids)<>(select count(distinct id) from unnest(ids) id)
    then raise invalid_parameter_value; end if;
  perform pg_advisory_xact_lock(hashtextextended(run::text,314));
  if op='accept' then
    insert into football.qa314_receipts(actor,run_id,game)
      select who,run,id from unnest(ids) id on conflict do nothing;
    get diagnostics added=row_count;
    if missed then
      update football.qa314_receipts set gap=true where actor=who and run_id=run;
    end if;
  elsif op='cleanup' then
    delete from football.qa314_receipts where actor=who and run_id=run;
  elsif op is distinct from 'status' then raise invalid_parameter_value;
  end if;
  select count(*),coalesce(bool_or(gap),false) into total,warning
    from football.qa314_receipts where actor=who and run_id=run;
  return jsonb_build_object('ea','archived','added',added,'duplicates',cardinality(ids)-added,
    'rejected',0,'archived',total,'gap',warning);
end $$;
revoke all on function public.qa314_queue(uuid,text,integer[],boolean) from public,anon,service_role;
grant execute on function public.qa314_queue(uuid,text,integer[],boolean) to authenticated;
