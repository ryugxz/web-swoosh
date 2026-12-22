-- Development notification examples.

insert into public.notifications (profile_id, title, message, read)
select id, 'Welcome to Team Swoosh', 'Welcome to Team Swoosh', false
from public.profiles where email = 'admin@swoosh.com' and not exists (
  select 1 from public.notifications n where n.profile_id = public.profiles.id and n.title = 'Welcome to Team Swoosh'
);

insert into public.notifications (profile_id, title, message, read)
select id, 'Match reminder', 'Next match starts tomorrow', false
from public.profiles where email = 'admin@swoosh.com' and not exists (
  select 1 from public.notifications n where n.profile_id = public.profiles.id and n.title = 'Match reminder'
);

insert into public.notifications (profile_id, title, message, read)
select id, 'Order update', 'Your order has been shipped', true
from public.profiles where email = 'admin@swoosh.com' and not exists (
  select 1 from public.notifications n where n.profile_id = public.profiles.id and n.title = 'Order update'
);
