ALTER TABLE public.user_vehicles 
  ADD COLUMN IF NOT EXISTS fipe_brand_code text,
  ADD COLUMN IF NOT EXISTS fipe_model_code text,
  ADD COLUMN IF NOT EXISTS fipe_year_code text,
  ADD COLUMN IF NOT EXISTS fipe_code text;