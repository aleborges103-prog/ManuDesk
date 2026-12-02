-- Virada semanal via pg_cron: segunda 00:05 em Manaus = 04:05 UTC (Manaus não tem horário de verão).
-- O app também chama ensure_rollover() de forma preguiçosa (get_me/get_league/add_xp) caso o cron falhe.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
select cron.unschedule(jobid) from cron.job where jobname = 'inm-weekly-rollover';
select cron.schedule('inm-weekly-rollover', '5 4 * * 1', $$select public.ensure_rollover()$$);
