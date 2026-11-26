CREATE OR REPLACE FUNCTION public.recalc_quote_total_on_discount()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  NEW.total := GREATEST(COALESCE(NEW.subtotal,0) - COALESCE(NEW.discount,0), 0);
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS quotes_recalc_total ON public.quotes;
CREATE TRIGGER quotes_recalc_total
  BEFORE UPDATE OF discount, subtotal ON public.quotes
  FOR EACH ROW
  WHEN (OLD.discount IS DISTINCT FROM NEW.discount OR OLD.subtotal IS DISTINCT FROM NEW.subtotal)
  EXECUTE FUNCTION public.recalc_quote_total_on_discount();