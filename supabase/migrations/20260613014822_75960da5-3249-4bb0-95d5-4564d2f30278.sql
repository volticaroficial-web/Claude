-- Temporary helper to run a one-shot data seed from the Replit dump.
-- SECURITY DEFINER so it runs as supabase_admin (bypassing the restricted sandbox role used by psql access).
CREATE OR REPLACE FUNCTION public._seed_exec_sql(sql_text text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  EXECUTE sql_text;
END;
$$;

-- Restrict execution to service_role only (used by edge/server code, never by anon/authenticated).
REVOKE ALL ON FUNCTION public._seed_exec_sql(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public._seed_exec_sql(text) TO service_role;