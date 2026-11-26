CREATE OR REPLACE FUNCTION public.notify_new_recall()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.user_notifications (user_id, type, title, body, link)
  SELECT DISTINCT
    u.auth_user_id,
    'recall',
    '⚠️ Novo recall para seu veículo',
    format('%s %s: %s', NEW.manufacturer, NEW.model, COALESCE(NEW.reason, 'Acesse para detalhes.')),
    '/garagem/veiculo/' || v.id::text
  FROM public.user_vehicles v
  JOIN public.users u ON u.id = v.user_id
  LEFT JOIN public.vehicle_versions ver ON ver.id = v.version_id
  LEFT JOIN public.vehicle_models mo ON mo.id = ver.model_id
  LEFT JOIN public.vehicle_brands br ON br.id = mo.brand_id
  WHERE u.auth_user_id IS NOT NULL
    AND (
      -- fluxo antigo: match por texto direto
      (v.brand_text ILIKE NEW.manufacturer AND v.model_text ILIKE NEW.model)
      OR
      -- novo fluxo: match via catálogo (versão -> modelo -> marca)
      (br.name ILIKE NEW.manufacturer AND mo.name ILIKE NEW.model)
    )
    AND (NEW.year_start IS NULL
         OR COALESCE(v.purchase_year, ver.year) IS NULL
         OR COALESCE(v.purchase_year, ver.year) >= NEW.year_start)
    AND (NEW.year_end IS NULL
         OR COALESCE(v.purchase_year, ver.year) IS NULL
         OR COALESCE(v.purchase_year, ver.year) <= NEW.year_end);
  RETURN NEW;
END $function$;