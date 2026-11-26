ALTER POLICY "Public read classified cache" ON public.classified_cache TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
ALTER POLICY "Public can read ev specs cache" ON public.ev_specs_cache TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));
REVOKE SELECT ON public.classified_cache, public.ev_specs_cache FROM anon;
GRANT SELECT ON public.classified_cache, public.ev_specs_cache TO authenticated;
GRANT ALL ON public.classified_cache, public.ev_specs_cache TO service_role;
ALTER POLICY "hypotheses public read" ON public.obd_pid_label_hypotheses TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "aggregates readable by authenticated" ON public.obd_pid_aggregates TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);
ALTER POLICY "obd_dtc_catalog read" ON public.obd_dtc_catalog TO authenticated USING ((SELECT auth.uid()) IS NOT NULL);