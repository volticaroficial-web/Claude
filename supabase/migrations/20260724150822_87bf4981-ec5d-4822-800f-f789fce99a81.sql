DROP POLICY IF EXISTS "Auth upload workshops bucket" ON storage.objects;

CREATE POLICY "Auth upload workshops bucket"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'workshops'
  AND owner = auth.uid()
  AND (
    -- Uploads pré-cadastro: primeira pasta é o uid do usuário
    (storage.foldername(objects.name))[1] = auth.uid()::text
    OR
    -- Uploads pós-cadastro: primeira pasta é o id de uma oficina do usuário
    EXISTS (
      SELECT 1
      FROM public.workshops w
      JOIN public.users u ON u.id = w.owner_user_id
      WHERE u.auth_user_id = auth.uid()
        AND (storage.foldername(objects.name))[1] = w.id::text
    )
    OR
    -- Admins podem enviar em qualquer pasta do bucket
    public.has_role(auth.uid(), 'admin'::app_role)
  )
);