CREATE OR REPLACE FUNCTION public._debug_read_email_key()
RETURNS int LANGUAGE sql SECURITY DEFINER SET search_path = ''
AS $$ SELECT length(decrypted_secret)::int FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key' $$;
REVOKE ALL ON FUNCTION public._debug_read_email_key() FROM PUBLIC, anon, authenticated;