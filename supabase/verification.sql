-- Run after the Phase S2 migration in the Supabase SQL editor or with psql.
-- Every result set should be empty except the final inventory queries.

-- Application tables missing the required UUID key or audit timestamps.
with required_tables(table_name) as (
  values ('profiles'), ('players'), ('teams'), ('products'), ('orders'), ('order_items'),
         ('registrations'), ('leagues'), ('league_teams'), ('matches'), ('match_players'),
         ('notifications'), ('settings')
)
select rt.table_name
from required_tables rt
where not exists (
  select 1 from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = rt.table_name and c.column_name = 'id' and c.data_type = 'uuid'
) or not exists (
  select 1 from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = rt.table_name and c.column_name = 'created_at' and c.data_type = 'timestamp with time zone'
) or not exists (
  select 1 from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = rt.table_name and c.column_name = 'updated_at' and c.data_type = 'timestamp with time zone'
);

-- Tables without RLS enabled.
with required_tables(table_name) as (
  values ('profiles'), ('players'), ('teams'), ('products'), ('orders'), ('order_items'),
         ('registrations'), ('leagues'), ('league_teams'), ('matches'), ('match_players'),
         ('notifications'), ('settings')
)
select rt.table_name
from required_tables rt
left join pg_class c on c.relname = rt.table_name and c.relnamespace = 'public'::regnamespace
where c.relrowsecurity is not true;

-- Foreign keys expected by the relational model.
select conrelid::regclass as table_name, conname
from pg_constraint
where contype = 'f' and connamespace = 'public'::regnamespace
order by table_name::text, conname;

-- Index inventory for review.
select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
order by tablename, indexname;

-- Private storage bucket inventory.
select id, name, public from storage.buckets
where id in ('avatars', 'players', 'products', 'payments', 'league', 'misc')
order by id;
