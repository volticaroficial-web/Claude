DROP TRIGGER IF EXISTS trg_reject_validated_brand_run ON public.obd_stimulus_runs;

CREATE OR REPLACE FUNCTION public.normalize_stimulus_run()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.vehicle_brand := lower(trim(NEW.vehicle_brand));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_stimulus_run ON public.obd_stimulus_runs;
CREATE TRIGGER trg_normalize_stimulus_run
  BEFORE INSERT ON public.obd_stimulus_runs
  FOR EACH ROW EXECUTE FUNCTION public.normalize_stimulus_run();