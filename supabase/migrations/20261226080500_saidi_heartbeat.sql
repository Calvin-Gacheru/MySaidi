select cron.schedule('saidi-heartbeat', '* * * * *', $$
  select net.http_post(
    url := 'https://YOUR-PROJECT-REF.supabase.co/functions/v1/bot',
    headers := jsonb_build_object('content-type', 'application/json', 'x-cron-key', (select decrypted_secret from vault.decrypted_secrets where name = 'saidi_cron_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 140000)
$$);
select cron.schedule('saidi-log-cleanup', '17 0 * * *', $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);
