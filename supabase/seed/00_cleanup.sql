-- Cleanup for development seed runs.
-- This file only removes application data and never touches auth.users.

delete from public.notifications;
delete from public.order_items;
delete from public.orders;
delete from public.match_player_stats;
delete from public.matches;
delete from public.products;
delete from public.player_stats;
delete from public.players;
