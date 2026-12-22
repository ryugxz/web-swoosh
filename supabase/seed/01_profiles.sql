-- Development profile setup.
-- This file only updates existing profiles and never creates auth.users.

update public.profiles
set role = 'admin', display_name = 'Admin', status = 'active'
where email = 'admin@swoosh.com';

update public.profiles
set display_name = 'Member', status = 'active'
where email = 'member@swoosh.com';
