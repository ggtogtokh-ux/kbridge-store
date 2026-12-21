-- ════════════════════════════════════════════════════════════════
--  KBridge — Худалдагч болох өргөдөл
--  Supabase → SQL Editor → Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS seller_applications (
  id          UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id     UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email       TEXT,
  store_name  TEXT        NOT NULL,
  category    TEXT,
  phone       TEXT        NOT NULL,
  social      TEXT,
  description TEXT,
  status      TEXT        NOT NULL DEFAULT 'pending',   -- pending | approved | rejected
  reason      TEXT,
  created_at  TIMESTAMPTZ DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_seller_app_user ON seller_applications(user_id);

ALTER TABLE seller_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "apps_read" ON seller_applications;
CREATE POLICY "apps_read" ON seller_applications FOR SELECT USING (user_id = auth.uid() OR is_admin());
-- бичих/батлахыг сервер (service role) хийнэ

-- Админд шууд мэдэгдэл
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE seller_applications;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
