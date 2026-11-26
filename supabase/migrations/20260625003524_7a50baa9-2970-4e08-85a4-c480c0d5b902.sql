-- Remover modelos não-elétricos/híbridos do catálogo (apenas EV e híbridos permitidos)
DELETE FROM public.vehicle_models WHERE type = 'flex';