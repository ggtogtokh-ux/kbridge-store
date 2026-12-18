-- ════════════════════════════════════════════════
--  KBridge — Дэлгүүр дагах (Supabase SQL Editor-д нэг удаа ажиллуулна)
-- ════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS store_follows (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id   UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, store_id)
);
CREATE INDEX IF NOT EXISTS idx_store_follows_store ON store_follows(store_id);

ALTER TABLE store_follows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "follows_public_read" ON store_follows;
DROP POLICY IF EXISTS "follows_own_insert"  ON store_follows;
DROP POLICY IF EXISTS "follows_own_delete"  ON store_follows;
CREATE POLICY "follows_public_read" ON store_follows FOR SELECT USING (true);
CREATE POLICY "follows_own_insert"  ON store_follows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "follows_own_delete"  ON store_follows FOR DELETE USING (auth.uid() = user_id);

-- Live sessions → store (for host name / logo on the live screen)
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id) ON DELETE SET NULL;

NOTIFY pgrst, 'reload schema';
