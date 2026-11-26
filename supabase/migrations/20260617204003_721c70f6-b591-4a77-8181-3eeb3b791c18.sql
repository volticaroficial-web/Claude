-- Reconcilia oficinas com pagamento aprovado mas subscription_status != active
UPDATE public.workshops w
SET subscription_status = 'active',
    subscription_expires_at = COALESCE(w.subscription_expires_at, now() + interval '1 year'),
    mp_payment_id = COALESCE(w.mp_payment_id, p.mp_payment_id),
    updated_at = now()
FROM public.payments p
WHERE p.workshop_id = w.id
  AND p.status = 'approved'
  AND w.subscription_status <> 'active';