
CREATE POLICY "Auth upload workshops bucket"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'workshops');

CREATE POLICY "Auth read workshops bucket"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'workshops');

CREATE POLICY "Auth update own workshops files"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'workshops' AND owner = auth.uid())
WITH CHECK (bucket_id = 'workshops' AND owner = auth.uid());

CREATE POLICY "Auth delete own workshops files"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'workshops' AND owner = auth.uid());
