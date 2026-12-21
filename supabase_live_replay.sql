-- ════════════════════════════════════════════════════════════════
--  KBridge — Лайвын бичлэг (дахин үзэх) хадгалах
--  Supabase → SQL Editor → Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS recording_uid  TEXT;     -- Cloudflare Stream video id
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS replay_visible BOOLEAN DEFAULT true;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS cover_image    TEXT;
NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
