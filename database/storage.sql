-- ============================================================================
-- AppLapak Storage Configuration (Supabase Storage)
-- Bucket publik: app-media (Max 5 MB, JPEG/PNG/WebP/GIF)
-- ============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'app-media',
  'app-media',
  TRUE,
  5242880,
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

DROP POLICY IF EXISTS "Public read app-media" ON storage.objects;
CREATE POLICY "Public read app-media"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'app-media');

DROP POLICY IF EXISTS "Admin upload app-media" ON storage.objects;
CREATE POLICY "Admin upload app-media"
  ON storage.objects FOR INSERT
  WITH CHECK (
    bucket_id = 'app-media'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admin update app-media" ON storage.objects;
CREATE POLICY "Admin update app-media"
  ON storage.objects FOR UPDATE
  USING (
    bucket_id = 'app-media'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "Admin delete app-media" ON storage.objects;
CREATE POLICY "Admin delete app-media"
  ON storage.objects FOR DELETE
  USING (
    bucket_id = 'app-media'
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role = 'admin'
    )
  );
