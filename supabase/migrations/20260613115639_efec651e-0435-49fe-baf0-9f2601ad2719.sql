
GRANT SELECT ON public.charging_stations TO anon, authenticated;
GRANT INSERT, UPDATE ON public.charging_stations TO authenticated;
GRANT ALL ON public.charging_stations TO service_role;

GRANT SELECT, INSERT ON public.charging_station_reviews TO anon, authenticated;
GRANT ALL ON public.charging_station_reviews TO service_role;

GRANT SELECT ON public.workshops TO anon, authenticated;
GRANT ALL ON public.workshops TO service_role;

GRANT SELECT ON public.workshop_images TO anon, authenticated;
GRANT ALL ON public.workshop_images TO service_role;

GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT INSERT ON public.reviews TO authenticated;
GRANT ALL ON public.reviews TO service_role;

GRANT SELECT ON public.vehicle_brands TO anon, authenticated;
GRANT SELECT ON public.vehicle_models TO anon, authenticated;
GRANT SELECT ON public.vehicle_versions TO anon, authenticated;
GRANT SELECT ON public.vehicle_recalls TO anon, authenticated;
GRANT SELECT ON public.services TO anon, authenticated;
GRANT SELECT ON public.maintenance_templates TO anon, authenticated;

GRANT ALL ON public.vehicle_brands, public.vehicle_models, public.vehicle_versions, public.vehicle_recalls, public.services, public.maintenance_templates TO service_role;
