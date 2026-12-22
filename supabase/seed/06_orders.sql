-- Development ecommerce seed data.
-- This file safely skips if the referenced profile does not exist.

with target_profile as (
  select id from public.profiles where email = 'admin@swoosh.com' limit 1
)
insert into public.orders (
  profile_id,
  status,
  payment_status,
  total_price,
  shipping_address,
  tracking_number
)
select
  tp.id,
  'pending',
  'paid',
  890.00,
  '{"city":"Bangkok","country":"Thailand","line1":"123 Swoosh Street"}'::jsonb,
  'ORD-1001'
from target_profile tp
where tp.id is not null
and not exists (select 1 from public.orders o where o.tracking_number = 'ORD-1001');

with target_profile as (
  select id from public.profiles where email = 'admin@swoosh.com' limit 1
),
new_order as (
  select id from public.orders where tracking_number = 'ORD-1001' limit 1
)
insert into public.order_items (
  order_id,
  product_id,
  quantity,
  price
)
select
  no.id,
  p.id,
  1,
  890.00
from new_order no
join public.products p on p.slug = 'swoosh-home-jersey-2026';

with target_profile as (
  select id from public.profiles where email = 'admin@swoosh.com' limit 1
)
insert into public.orders (
  profile_id,
  status,
  payment_status,
  total_price,
  shipping_address,
  tracking_number
)
select
  tp.id,
  'processing',
  'paid',
  490.00,
  '{"city":"Bangkok","country":"Thailand","line1":"88 Team Road"}'::jsonb,
  'ORD-1002'
from target_profile tp
where tp.id is not null
and not exists (select 1 from public.orders o where o.tracking_number = 'ORD-1002');

with target_profile as (
  select id from public.profiles where email = 'admin@swoosh.com' limit 1
)
insert into public.orders (
  profile_id,
  status,
  payment_status,
  total_price,
  shipping_address,
  tracking_number
)
select
  tp.id,
  'shipped',
  'paid',
  650.00,
  '{"city":"Chiang Mai","country":"Thailand","line1":"7 Stadium Lane"}'::jsonb,
  'ORD-1003'
from target_profile tp
where tp.id is not null
and not exists (select 1 from public.orders o where o.tracking_number = 'ORD-1003');

with target_profile as (
  select id from public.profiles where email = 'admin@swoosh.com' limit 1
)
insert into public.orders (
  profile_id,
  status,
  payment_status,
  total_price,
  shipping_address,
  tracking_number
)
select
  tp.id,
  'delivered',
  'paid',
  320.00,
  '{"city":"Phuket","country":"Thailand","line1":"21 Beach Avenue"}'::jsonb,
  'ORD-1004'
from target_profile tp
where tp.id is not null
and not exists (select 1 from public.orders o where o.tracking_number = 'ORD-1004');
