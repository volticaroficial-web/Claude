CREATE OR REPLACE FUNCTION public.notify_new_listing_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_title text;
  v_price text;
  v_link text;
BEGIN
  IF lower(coalesce(NEW.status,'')) NOT IN ('publish','published','active','available','disponivel') THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF lower(coalesce(OLD.status,'')) IN ('publish','published','active','available','disponivel') THEN
      RETURN NEW;
    END IF;
  END IF;

  v_title := COALESCE(NULLIF(NEW.title,''), 'Novo anúncio');
  v_price := CASE WHEN NEW.price IS NOT NULL AND NEW.price > 0
                  THEN ' — R$ ' || to_char(NEW.price, 'FM999G999G990')
                  ELSE '' END;
  v_link := COALESCE(NEW.permalink, '/classificados/' || NEW.wp_id::text);

  INSERT INTO public.push_campaigns (title, body, url, image_url, target_filter, status, scheduled_at)
  VALUES (
    '🚗 Novo classificado no VoltiCar',
    left(v_title, 90) || v_price,
    v_link,
    NULLIF(NEW.thumbnail, ''),
    jsonb_build_object('audience','all'),
    'scheduled',
    now()
  );

  RETURN NEW;
END;
$function$;