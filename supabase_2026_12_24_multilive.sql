-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12-24: Олон сувгийн лайв (Facebook, Instagram, TikTok, YouTube)
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
--  ⚠️ Кодоо push хийхээс ӨМНӨ ажиллуулна
-- ════════════════════════════════════════════════════════════════

-- 1. Дэлгүүр бүрийн сувгууд. Stream key нь нууц үг адил тул браузераас огт уншигдахгүй: зөвхөн сервер хүрнэ
CREATE TABLE IF NOT EXISTS public.live_channels (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id   UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  platform   TEXT NOT NULL CHECK (platform IN ('facebook', 'instagram', 'tiktok', 'youtube', 'other')),
  name       TEXT,
  server_url TEXT NOT NULL,
  stream_key TEXT NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_live_channels_store ON live_channels(store_id);
ALTER TABLE live_channels ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON live_channels FROM anon, authenticated;

-- 2. Дэлгүүр бүрийн байнгын "оролт": апп / OBS-ээ нэг л удаа тохируулна
CREATE TABLE IF NOT EXISTS public.store_encoders (
  store_id      UUID PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  input_uid     TEXT NOT NULL,
  server_url    TEXT NOT NULL,
  stream_key    TEXT NOT NULL,
  playback_host TEXT NOT NULL,
  created_at    TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE store_encoders ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON store_encoders FROM anon, authenticated;

-- 3. Лайвын эх үүсвэр, дохио
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS source    TEXT;          -- 'encoder' = апп / OBS
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS signal_at TIMESTAMPTZ;   -- видео анх орж ирсэн
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS lost_at   TIMESTAMPTZ;   -- видео тасарсан

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
