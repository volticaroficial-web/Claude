DROP VIEW IF EXISTS public.public_user_profiles;
DROP VIEW IF EXISTS public.shared_vehicles_public;

CREATE OR REPLACE FUNCTION public.get_public_user_profiles(_auth_ids uuid[])
RETURNS TABLE(auth_user_id uuid, name text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT u.auth_user_id, u.name
  FROM public.users u
  WHERE u.auth_user_id = ANY(_auth_ids);
$$;
REVOKE ALL ON FUNCTION public.get_public_user_profiles(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_user_profiles(uuid[]) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_shared_vehicle(_token text)
RETURNS TABLE(
  id integer,
  user_id integer,
  version_id integer,
  nickname text,
  color text,
  current_km integer,
  purchase_year integer,
  is_default boolean,
  brand_text text,
  model_text text,
  share_token text,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT v.id, v.user_id, v.version_id, v.nickname, v.color,
         v.current_km, v.purchase_year, v.is_default,
         v.brand_text, v.model_text, v.share_token,
         v.created_at, v.updated_at
  FROM public.user_vehicles v
  WHERE v.share_token = _token;
$$;
REVOKE ALL ON FUNCTION public.get_shared_vehicle(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shared_vehicle(text) TO anon, authenticated;