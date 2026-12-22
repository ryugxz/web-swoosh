-- Website-TeamSwoosh v2 — Complete Schema and Policies

create extension if not exists pgcrypto;
create extension if not exists citext;

-- ENUMS
create type public.user_role as enum ('admin', 'member');
create type public.user_status as enum ('active', 'inactive', 'suspended');
create type public.player_status as enum ('active', 'injured', 'loaned', 'retired');
create type public.match_status as enum ('scheduled', 'live', 'completed', 'postponed', 'cancelled');
create type public.match_result as enum ('win', 'loss', 'draw');
create type public.order_status as enum ('pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded');
create type public.payment_status as enum ('unpaid', 'pending', 'paid', 'failed', 'refunded');

-- TRIGGERS
create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- PROFILES (Admin / Member Users)
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username citext unique,
  display_name text,
  email citext not null unique,
  avatar_url text,
  role public.user_role not null default 'member',
  status public.user_status not null default 'active',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();

-- PLAYERS (No Auth)
create table public.players (
  id uuid primary key default gen_random_uuid(),
  first_name text not null,
  last_name text not null,
  nickname text,
  shirt_number smallint unique,
  position text not null,
  secondary_position text,
  foot text default 'right',
  country text,
  birth_date date,
  height numeric,
  weight numeric,
  photo_url text,
  thumbnail_url text,
  status public.player_status not null default 'active',
  is_active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_players_updated_at before update on public.players for each row execute function public.set_updated_at();

-- PLAYER STATS (Aggregate Career Stats)
create table public.player_stats (
  id uuid primary key default gen_random_uuid(),
  player_id uuid not null unique references public.players(id) on delete cascade,
  matches integer not null default 0,
  wins integer not null default 0,
  draws integer not null default 0,
  losses integer not null default 0,
  goals integer not null default 0,
  assists integer not null default 0,
  clean_sheets integer not null default 0,
  shots integer not null default 0,
  shots_on_target integer not null default 0,
  passes integer not null default 0,
  pass_accuracy numeric(5,2) not null default 0.00,
  dribbles integer not null default 0,
  dribble_success numeric(5,2) not null default 0.00,
  tackles integer not null default 0,
  interceptions integer not null default 0,
  yellow_cards integer not null default 0,
  red_cards integer not null default 0,
  rating_average numeric(3,2) not null default 0.00,
  minutes_played integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_player_stats_updated_at before update on public.player_stats for each row execute function public.set_updated_at();

-- Function to initialize player_stats on player creation
create or replace function public.initialize_player_stats()
returns trigger language plpgsql set search_path = public as $$
begin
  insert into public.player_stats (player_id) values (new.id);
  return new;
end;
$$;
create trigger on_player_created after insert on public.players for each row execute function public.initialize_player_stats();

-- MATCHES
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  league text,
  season text,
  matchday text,
  date timestamptz not null,
  home_team text not null,
  away_team text not null,
  home_score smallint,
  away_score smallint,
  result public.match_result,
  status public.match_status not null default 'scheduled',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_matches_updated_at before update on public.matches for each row execute function public.set_updated_at();

-- MATCH PLAYER STATS
create table public.match_player_stats (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  player_id uuid not null references public.players(id) on delete cascade,
  rating numeric(3,1),
  minutes smallint not null default 0,
  goals smallint not null default 0,
  assists smallint not null default 0,
  shots smallint not null default 0,
  shots_on_target smallint not null default 0,
  passes smallint not null default 0,
  pass_accuracy numeric(5,2) not null default 0.00,
  dribbles smallint not null default 0,
  dribble_success numeric(5,2) not null default 0.00,
  tackles smallint not null default 0,
  interceptions smallint not null default 0,
  yellow_cards smallint not null default 0,
  red_cards smallint not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique(match_id, player_id)
);
create trigger set_match_player_stats_updated_at before update on public.match_player_stats for each row execute function public.set_updated_at();

-- Function to recalculate player career stats automatically
create or replace function public.recalculate_player_stats()
returns trigger language plpgsql set search_path = public as $$
declare
  p_id uuid;
begin
  if tg_op = 'DELETE' then
    p_id := old.player_id;
  else
    p_id := new.player_id;
  end if;

  update public.player_stats
  set 
    matches = (select count(*) from public.match_player_stats where player_id = p_id),
    goals = coalesce((select sum(goals) from public.match_player_stats where player_id = p_id), 0),
    assists = coalesce((select sum(assists) from public.match_player_stats where player_id = p_id), 0),
    shots = coalesce((select sum(shots) from public.match_player_stats where player_id = p_id), 0),
    shots_on_target = coalesce((select sum(shots_on_target) from public.match_player_stats where player_id = p_id), 0),
    passes = coalesce((select sum(passes) from public.match_player_stats where player_id = p_id), 0),
    pass_accuracy = coalesce((select avg(pass_accuracy) from public.match_player_stats where player_id = p_id and passes > 0), 0.00),
    dribbles = coalesce((select sum(dribbles) from public.match_player_stats where player_id = p_id), 0),
    dribble_success = coalesce((select avg(dribble_success) from public.match_player_stats where player_id = p_id and dribbles > 0), 0.00),
    tackles = coalesce((select sum(tackles) from public.match_player_stats where player_id = p_id), 0),
    interceptions = coalesce((select sum(interceptions) from public.match_player_stats where player_id = p_id), 0),
    yellow_cards = coalesce((select sum(yellow_cards) from public.match_player_stats where player_id = p_id), 0),
    red_cards = coalesce((select sum(red_cards) from public.match_player_stats where player_id = p_id), 0),
    rating_average = coalesce((select avg(rating) from public.match_player_stats where player_id = p_id and rating is not null), 0.00),
    minutes_played = coalesce((select sum(minutes) from public.match_player_stats where player_id = p_id), 0)
  where player_id = p_id;
  
  return null;
end;
$$;

create trigger on_match_stats_change
after insert or update or delete on public.match_player_stats
for each row execute function public.recalculate_player_stats();


-- PRODUCTS
create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text,
  price numeric(12,2) not null,
  stock integer not null default 0,
  category text not null,
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_products_updated_at before update on public.products for each row execute function public.set_updated_at();

-- ORDERS
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete restrict,
  status public.order_status not null default 'pending',
  payment_status public.payment_status not null default 'unpaid',
  total_price numeric(12,2) not null default 0,
  shipping_address jsonb not null default '{}'::jsonb,
  tracking_number text,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);
create trigger set_orders_updated_at before update on public.orders for each row execute function public.set_updated_at();

-- ORDER ITEMS
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null,
  price numeric(12,2) not null,
  created_at timestamptz not null default timezone('utc', now())
);

-- NOTIFICATIONS
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  message text not null,
  read boolean not null default false,
  created_at timestamptz not null default timezone('utc', now())
);


-- PROFILE AUTO-CREATION FROM AUTH
create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, username, display_name, role)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'username', split_part(new.email, '@', 1) || '-' || left(new.id::text, 8)),
    coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)),
    'member' -- By default, everyone registered is a website member
  );
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_auth_user();


-- ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.players enable row level security;
alter table public.player_stats enable row level security;
alter table public.matches enable row level security;
alter table public.match_player_stats enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.notifications enable row level security;

-- RLS Helper Function
create or replace function public.is_admin()
returns boolean language sql security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- Policies: Profiles
create policy "Public profiles are viewable by everyone." on public.profiles for select using (true);
create policy "Users can insert their own profile." on public.profiles for insert with check (auth.uid() = id);
create policy "Users can update own profile." on public.profiles for update using (auth.uid() = id);
create policy "Admins can update all profiles." on public.profiles for update using (public.is_admin());

-- Policies: Players
create policy "Players are viewable by everyone." on public.players for select using (true);
create policy "Admins can insert players." on public.players for insert with check (public.is_admin());
create policy "Admins can update players." on public.players for update using (public.is_admin());
create policy "Admins can delete players." on public.players for delete using (public.is_admin());

-- Policies: Player Stats
create policy "Player stats are viewable by everyone." on public.player_stats for select using (true);
create policy "Admins can insert player stats." on public.player_stats for insert with check (public.is_admin());
create policy "Admins can update player stats." on public.player_stats for update using (public.is_admin());
create policy "Admins can delete player stats." on public.player_stats for delete using (public.is_admin());

-- Policies: Matches
create policy "Matches are viewable by everyone." on public.matches for select using (true);
create policy "Admins can insert matches." on public.matches for insert with check (public.is_admin());
create policy "Admins can update matches." on public.matches for update using (public.is_admin());
create policy "Admins can delete matches." on public.matches for delete using (public.is_admin());

-- Policies: Match Player Stats
create policy "Match stats are viewable by everyone." on public.match_player_stats for select using (true);
create policy "Admins can insert match stats." on public.match_player_stats for insert with check (public.is_admin());
create policy "Admins can update match stats." on public.match_player_stats for update using (public.is_admin());
create policy "Admins can delete match stats." on public.match_player_stats for delete using (public.is_admin());

-- Policies: Products
create policy "Products are viewable by everyone." on public.products for select using (true);
create policy "Admins can insert products." on public.products for insert with check (public.is_admin());
create policy "Admins can update products." on public.products for update using (public.is_admin());
create policy "Admins can delete products." on public.products for delete using (public.is_admin());

-- Policies: Orders
create policy "Users view own orders. Admins view all." on public.orders for select using (auth.uid() = profile_id or public.is_admin());
create policy "Users can create orders." on public.orders for insert with check (auth.uid() = profile_id);
create policy "Admins can update orders." on public.orders for update using (public.is_admin());

-- Policies: Order Items
create policy "Users view own order items. Admins view all." on public.order_items for select using (
  exists (select 1 from public.orders o where o.id = order_items.order_id and o.profile_id = auth.uid()) 
  or public.is_admin()
);
create policy "Users can create order items." on public.order_items for insert with check (
  exists (select 1 from public.orders o where o.id = order_items.order_id and o.profile_id = auth.uid())
);
create policy "Admins can update order items." on public.order_items for update using (public.is_admin());
create policy "Admins can delete order items." on public.order_items for delete using (public.is_admin());

-- Policies: Notifications
create policy "Users view own notifications. Admins view all." on public.notifications for select using (auth.uid() = profile_id or public.is_admin());
create policy "Admins can insert notifications." on public.notifications for insert with check (public.is_admin());
create policy "Users can update own notifications." on public.notifications for update using (auth.uid() = profile_id);
create policy "Users can delete own notifications." on public.notifications for delete using (auth.uid() = profile_id);


-- STORAGE BUCKETS
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('players', 'players', true),
  ('products', 'products', true),
  ('match-images', 'match-images', true),
  ('misc', 'misc', true)
on conflict (id) do update set name = excluded.name, public = excluded.public;

-- Storage Policies
create policy "Avatars are publicly accessible" on storage.objects for select using (bucket_id = 'avatars');
create policy "Users can upload their own avatar" on storage.objects for insert with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can update their own avatar" on storage.objects for update using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "Users can delete their own avatar" on storage.objects for delete using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy "Players bucket is publicly accessible" on storage.objects for select using (bucket_id = 'players');
create policy "Admins can manage players bucket" on storage.objects for all using (bucket_id = 'players' and public.is_admin());

create policy "Products bucket is publicly accessible" on storage.objects for select using (bucket_id = 'products');
create policy "Admins can manage products bucket" on storage.objects for all using (bucket_id = 'products' and public.is_admin());

create policy "Match images bucket is publicly accessible" on storage.objects for select using (bucket_id = 'match-images');
create policy "Admins can manage match images bucket" on storage.objects for all using (bucket_id = 'match-images' and public.is_admin());

create policy "Misc bucket is publicly accessible" on storage.objects for select using (bucket_id = 'misc');
create policy "Admins can manage misc bucket" on storage.objects for all using (bucket_id = 'misc' and public.is_admin());
