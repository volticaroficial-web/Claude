REVOKE EXECUTE ON FUNCTION public.notify_payment_approved() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_vehicle_report_ready() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_new_recall() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_service_record_added() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_vehicle_added() FROM PUBLIC, anon, authenticated;