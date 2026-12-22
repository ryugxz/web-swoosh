-- Run once in the Supabase SQL editor after the first account has registered.
-- Replace the email literal, review the returned row, then commit.
begin;

update public.profiles
set role = 'admin'
where email = 'replace-with-first-admin@example.com'
returning id, username, email, role, status;

-- Replace ROLLBACK with COMMIT only after confirming exactly one intended row.
rollback;
