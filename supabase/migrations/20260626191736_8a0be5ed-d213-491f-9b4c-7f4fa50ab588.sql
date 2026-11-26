GRANT SELECT ON public.funding_goals TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.funding_goals TO authenticated;
GRANT ALL ON public.funding_goals TO service_role;

GRANT SELECT, INSERT ON public.supporters TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.supporters TO authenticated;
GRANT ALL ON public.supporters TO service_role;

GRANT ALL ON public.pending_donations TO service_role;

GRANT SELECT ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.payments_id_seq TO service_role;