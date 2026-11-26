DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
INSERT INTO public.users (auth_user_id, name, email, email_verified)
SELECT a.id, COALESCE(a.raw_user_meta_data->>'name', a.raw_user_meta_data->>'full_name', split_part(a.email,'@',1)), a.email, a.email_confirmed_at IS NOT NULL
FROM auth.users a WHERE a.email IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.users u WHERE u.auth_user_id = a.id)
ON CONFLICT (email) DO UPDATE SET auth_user_id = EXCLUDED.auth_user_id;