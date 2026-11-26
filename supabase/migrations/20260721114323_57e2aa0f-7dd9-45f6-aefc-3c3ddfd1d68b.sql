
CREATE OR REPLACE FUNCTION public.set_email_queue_service_role_key(_key text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, vault
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT id INTO v_id FROM vault.secrets WHERE name = 'email_queue_service_role_key' LIMIT 1;
  IF v_id IS NOT NULL THEN
    PERFORM vault.update_secret(v_id, _key);
  ELSE
    PERFORM vault.create_secret(_key, 'email_queue_service_role_key');
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.set_email_queue_service_role_key(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_email_queue_service_role_key(text) TO service_role;
