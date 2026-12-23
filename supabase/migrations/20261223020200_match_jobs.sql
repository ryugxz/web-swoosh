-- Server-only random credential. Only the digest is configured on the Vercel reader.
alter table public.club_scheduler add column reader_token text not null default (gen_random_uuid()::text || gen_random_uuid()::text);
select cron.schedule('swoosh-ft-ea','*/15 * * * *','select private.queue_club_sync()');
