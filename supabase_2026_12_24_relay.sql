-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12-24: Вебээс хийсэн лайвыг Facebook, YouTube зэрэг рүү шууд дамжуулах
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
--  Өмнө нь supabase_2026_12_24_multilive.sql ажилласан байх ёстой
-- ════════════════════════════════════════════════════════════════
ALTER TABLE public.store_encoders ADD COLUMN IF NOT EXISTS relay JSONB; -- яг одоо ажиллаж буй дамжуулалт

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
