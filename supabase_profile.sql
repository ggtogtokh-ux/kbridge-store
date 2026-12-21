-- ════════════════════════════════════════════════════════════════
--  KBridge — Хэрэглэгчийн профайл: утас, хүргэлтийн хаяг хадгалах
--  Supabase → SQL Editor → Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS phone      TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS address    TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ;
NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
