
CREATE POLICY "Public read community images"
ON storage.objects FOR SELECT
USING (bucket_id = 'community');

CREATE POLICY "Auth users upload community images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'community' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Auth users delete own community images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'community' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Auth users update own community images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'community' AND auth.uid()::text = (storage.foldername(name))[1]);
