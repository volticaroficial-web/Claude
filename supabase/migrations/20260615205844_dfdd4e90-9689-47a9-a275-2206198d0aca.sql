-- Workshop appointments (agenda)
CREATE TABLE public.workshop_appointments (
  id BIGSERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  client_name TEXT NOT NULL,
  client_phone TEXT NOT NULL,
  vehicle_info TEXT,
  service_type TEXT,
  scheduled_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'agendado',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workshop_appointments_workshop_id_idx ON public.workshop_appointments(workshop_id);
CREATE INDEX workshop_appointments_scheduled_at_idx ON public.workshop_appointments(scheduled_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workshop_appointments TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.workshop_appointments_id_seq TO authenticated;
GRANT ALL ON public.workshop_appointments TO service_role;
GRANT ALL ON SEQUENCE public.workshop_appointments_id_seq TO service_role;

ALTER TABLE public.workshop_appointments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manage appointments" ON public.workshop_appointments
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_appointments.workshop_id AND (w.owner_user_id = current_app_user_id() OR has_role(auth.uid(), 'admin'::app_role))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_appointments.workshop_id AND (w.owner_user_id = current_app_user_id() OR has_role(auth.uid(), 'admin'::app_role))));

CREATE TRIGGER trg_workshop_appointments_updated BEFORE UPDATE ON public.workshop_appointments
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Workshop service records (faturamento do painel — distinto do service_records de veículos)
CREATE TABLE public.workshop_service_records (
  id BIGSERIAL PRIMARY KEY,
  workshop_id INTEGER NOT NULL REFERENCES public.workshops(id) ON DELETE CASCADE,
  client_name TEXT NOT NULL,
  vehicle_info TEXT,
  service_type TEXT,
  value NUMERIC(12,2) NOT NULL,
  notes TEXT,
  performed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX workshop_service_records_workshop_id_idx ON public.workshop_service_records(workshop_id);
CREATE INDEX workshop_service_records_performed_at_idx ON public.workshop_service_records(performed_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.workshop_service_records TO authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.workshop_service_records_id_seq TO authenticated;
GRANT ALL ON public.workshop_service_records TO service_role;
GRANT ALL ON SEQUENCE public.workshop_service_records_id_seq TO service_role;

ALTER TABLE public.workshop_service_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Owner manage workshop services" ON public.workshop_service_records
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_service_records.workshop_id AND (w.owner_user_id = current_app_user_id() OR has_role(auth.uid(), 'admin'::app_role))))
  WITH CHECK (EXISTS (SELECT 1 FROM public.workshops w WHERE w.id = workshop_service_records.workshop_id AND (w.owner_user_id = current_app_user_id() OR has_role(auth.uid(), 'admin'::app_role))));