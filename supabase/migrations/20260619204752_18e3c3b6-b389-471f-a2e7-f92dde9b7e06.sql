
CREATE TABLE public.push_campaigns (
  id BIGSERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT,
  image_url TEXT,
  target_filter JSONB NOT NULL DEFAULT '{"audience":"all"}'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','sending','sent','failed','cancelled')),
  scheduled_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  audience_count INT DEFAULT 0,
  sent_count INT DEFAULT 0,
  failed_count INT DEFAULT 0,
  click_count INT DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_campaigns TO authenticated;
GRANT ALL ON public.push_campaigns TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.push_campaigns_id_seq TO authenticated;
ALTER TABLE public.push_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage push campaigns" ON public.push_campaigns
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER push_campaigns_updated BEFORE UPDATE ON public.push_campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE INDEX idx_push_campaigns_status ON public.push_campaigns(status, scheduled_at);
CREATE INDEX idx_push_campaigns_created_at ON public.push_campaigns(created_at DESC);

CREATE TABLE public.push_campaign_deliveries (
  id BIGSERIAL PRIMARY KEY,
  campaign_id BIGINT NOT NULL REFERENCES public.push_campaigns(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  subscription_id UUID REFERENCES public.push_subscriptions(id) ON DELETE SET NULL,
  endpoint TEXT,
  platform TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','expired')),
  error TEXT,
  clicked_at TIMESTAMPTZ,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_campaign_deliveries TO authenticated;
GRANT ALL ON public.push_campaign_deliveries TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.push_campaign_deliveries_id_seq TO authenticated;
ALTER TABLE public.push_campaign_deliveries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins view push deliveries" ON public.push_campaign_deliveries
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE INDEX idx_push_deliveries_campaign ON public.push_campaign_deliveries(campaign_id);
CREATE INDEX idx_push_deliveries_user ON public.push_campaign_deliveries(user_id);

CREATE TABLE public.push_templates (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  url TEXT,
  image_url TEXT,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_templates TO authenticated;
GRANT ALL ON public.push_templates TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.push_templates_id_seq TO authenticated;
ALTER TABLE public.push_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins manage push templates" ON public.push_templates
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER push_templates_updated BEFORE UPDATE ON public.push_templates
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Function: resolve audience auth_user_ids from a filter JSON
-- Filter shape:
--   { "audience": "all" }
--   { "audience": "profile_type", "types": ["workshop","charging_station","garage"] }
--   { "audience": "city", "cities": ["Curitiba","São Paulo"] }
--   { "audience": "user", "auth_user_id": "uuid" }
CREATE OR REPLACE FUNCTION public.push_resolve_audience(_filter JSONB)
RETURNS TABLE(auth_user_id UUID)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_audience TEXT := COALESCE(_filter->>'audience', 'all');
  v_types JSONB := COALESCE(_filter->'types', '[]'::jsonb);
  v_cities JSONB := COALESCE(_filter->'cities', '[]'::jsonb);
  v_uid UUID;
BEGIN
  IF v_audience = 'all' THEN
    RETURN QUERY SELECT DISTINCT ps.user_id FROM public.push_subscriptions ps;
  ELSIF v_audience = 'user' THEN
    v_uid := NULLIF(_filter->>'auth_user_id','')::uuid;
    IF v_uid IS NOT NULL THEN
      RETURN QUERY SELECT v_uid;
    END IF;
  ELSIF v_audience = 'profile_type' THEN
    RETURN QUERY
      SELECT DISTINCT u.auth_user_id FROM public.users u
      JOIN public.workshops w ON w.owner_user_id = u.id
      WHERE v_types ? 'workshop' AND u.auth_user_id IS NOT NULL
      UNION
      SELECT DISTINCT u.auth_user_id FROM public.users u
      JOIN public.workshops w ON w.owner_user_id = u.id
      JOIN public.charging_stations cs ON cs.workshop_id = w.id
      WHERE v_types ? 'charging_station' AND u.auth_user_id IS NOT NULL
      UNION
      SELECT DISTINCT u.auth_user_id FROM public.users u
      JOIN public.user_vehicles v ON v.user_id = u.id
      WHERE v_types ? 'garage' AND u.auth_user_id IS NOT NULL;
  ELSIF v_audience = 'city' THEN
    RETURN QUERY
      SELECT DISTINCT u.auth_user_id FROM public.users u
      JOIN public.workshops w ON w.owner_user_id = u.id
      WHERE w.city = ANY(SELECT jsonb_array_elements_text(v_cities))
        AND u.auth_user_id IS NOT NULL
      UNION
      SELECT DISTINCT u.auth_user_id FROM public.users u
      JOIN public.workshops w ON w.owner_user_id = u.id
      JOIN public.charging_stations cs ON cs.workshop_id = w.id
      WHERE cs.city = ANY(SELECT jsonb_array_elements_text(v_cities))
        AND u.auth_user_id IS NOT NULL;
  END IF;
END;
$$;
GRANT EXECUTE ON FUNCTION public.push_resolve_audience(JSONB) TO authenticated;
