-- Anúncios importados do site principal não devem mais gerar push para todos.
DROP TRIGGER IF EXISTS trg_notify_new_listing_push ON public.external_listings;

-- Cancela campanhas ainda não enviadas geradas por esse gatilho.
UPDATE public.push_campaigns
SET status = 'canceled'
WHERE status IN ('scheduled', 'queued', 'pending')
  AND title = '🚗 Novo classificado no VoltiCar';