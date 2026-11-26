-- Run against the live database; every returned passed value must be true.
WITH targets(table_name, policy_name, kind) AS (
  VALUES
    ('classified_cache', 'Public read classified cache', 'admin'),
    ('ev_specs_cache', 'Public can read ev specs cache', 'admin'),
    ('obd_pid_label_hypotheses', 'hypotheses public read', 'identity'),
    ('obd_pid_aggregates', 'aggregates readable by authenticated', 'identity'),
    ('obd_dtc_catalog', 'obd_dtc_catalog read', 'identity')
)
SELECT t.table_name,
  COALESCE(p.roles = ARRAY['authenticated']::name[]
    AND CASE WHEN t.kind = 'admin'
      THEN p.qual LIKE '%has_role(auth.uid(), ''admin''%'
        AND NOT has_table_privilege('anon', 'public.' || t.table_name, 'SELECT')
        AND has_table_privilege('service_role', 'public.' || t.table_name, 'SELECT')
      ELSE p.qual LIKE '%auth.uid()%IS NOT NULL%'
    END
    AND c.relrowsecurity
    AND NOT EXISTS (
      SELECT 1 FROM pg_policies other
      WHERE other.schemaname = 'public' AND other.tablename = t.table_name
        AND other.cmd IN ('ALL', 'SELECT')
        AND (other.qual = 'true' OR other.roles && ARRAY['anon', 'public']::name[])
    ), false) AS passed
FROM targets t
LEFT JOIN pg_policies p ON p.schemaname = 'public'
  AND p.tablename = t.table_name AND p.policyname = t.policy_name
LEFT JOIN pg_class c ON c.oid = to_regclass('public.' || t.table_name)
ORDER BY t.table_name;