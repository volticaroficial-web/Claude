CREATE OR REPLACE FUNCTION public.guard_review_moderation() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF auth.role() = 'service_role' OR public.has_role(auth.uid(), 'admin') THEN RETURN NEW; END IF;
  IF TG_TABLE_NAME = 'reviews' THEN
    IF TG_OP = 'INSERT' THEN NEW.pending := true;
    ELSIF NEW.pending IS DISTINCT FROM OLD.pending OR NEW.rating IS DISTINCT FROM OLD.rating OR NEW.workshop_id IS DISTINCT FROM OLD.workshop_id THEN
      RAISE EXCEPTION 'Only admins can moderate reviews';
    END IF;
  ELSE
    IF TG_OP = 'INSERT' THEN NEW.status := 'pending';
    ELSIF NEW.status IS DISTINCT FROM OLD.status OR NEW.rating IS DISTINCT FROM OLD.rating OR NEW.station_id IS DISTINCT FROM OLD.station_id THEN
      RAISE EXCEPTION 'Only admins can moderate reviews';
    END IF;
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER guard_workshop_review_moderation BEFORE INSERT OR UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.guard_review_moderation();
CREATE TRIGGER guard_station_review_moderation BEFORE INSERT OR UPDATE ON public.charging_station_reviews FOR EACH ROW EXECUTE FUNCTION public.guard_review_moderation();
CREATE OR REPLACE FUNCTION public.sync_approved_review_rating() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE affected integer; previous integer;
BEGIN
  IF TG_TABLE_NAME = 'reviews' THEN
    IF TG_OP <> 'DELETE' THEN affected := NEW.workshop_id; END IF;
    IF TG_OP <> 'INSERT' THEN previous := OLD.workshop_id; END IF;
    PERFORM id FROM public.workshops WHERE id IN (affected, previous) ORDER BY id FOR UPDATE;
    UPDATE public.workshops w SET avg_rating = COALESCE((SELECT avg(r.rating) FROM public.reviews r WHERE r.workshop_id=w.id AND r.pending=false),0), review_count = (SELECT count(*) FROM public.reviews r WHERE r.workshop_id=w.id AND r.pending=false) WHERE w.id IN (affected,previous);
  ELSE
    IF TG_OP <> 'DELETE' THEN affected := NEW.station_id; END IF;
    IF TG_OP <> 'INSERT' THEN previous := OLD.station_id; END IF;
    PERFORM id FROM public.charging_stations WHERE id IN (affected, previous) ORDER BY id FOR UPDATE;
    UPDATE public.charging_stations s SET rating_avg = (SELECT avg(r.rating) FROM public.charging_station_reviews r WHERE r.station_id=s.id AND r.status='approved'), rating_count = (SELECT count(*) FROM public.charging_station_reviews r WHERE r.station_id=s.id AND r.status='approved') WHERE s.id IN (affected,previous);
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.sync_approved_review_rating() FROM PUBLIC;
CREATE TRIGGER sync_workshop_review_rating AFTER INSERT OR UPDATE OR DELETE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.sync_approved_review_rating();
CREATE TRIGGER sync_station_review_rating AFTER INSERT OR UPDATE OR DELETE ON public.charging_station_reviews FOR EACH ROW EXECUTE FUNCTION public.sync_approved_review_rating();
DROP POLICY "Public read cs reviews" ON public.charging_station_reviews;
CREATE POLICY "Public read approved cs reviews" ON public.charging_station_reviews FOR SELECT TO anon, authenticated USING (status = 'approved');
CREATE POLICY "Authors read own cs reviews" ON public.charging_station_reviews FOR SELECT TO authenticated USING (user_id = public.current_app_user_id());