
CREATE TABLE public.pending_donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_ref text NOT NULL UNIQUE,
  display_name text NOT NULL,
  message text,
  anonymous boolean NOT NULL DEFAULT false,
  goal_id uuid REFERENCES public.funding_goals(id) ON DELETE SET NULL,
  contact text,
  amount numeric(12,2) NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  mp_payment_id text,
  processed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.pending_donations TO service_role;
ALTER TABLE public.pending_donations ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.get_donation_status(_ref text)
RETURNS TABLE(status text, display_name text, amount numeric, anonymous boolean, mp_payment_id text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT status, display_name, amount, anonymous, mp_payment_id
  FROM public.pending_donations
  WHERE external_ref = _ref
  LIMIT 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_donation_status(text) TO anon, authenticated;
