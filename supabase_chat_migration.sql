-- ════════════════════════════════════════════════
--  KBridge Store — Live Chat migration
--  Supabase SQL Editor-д ажиллуулна уу
-- ════════════════════════════════════════════════

-- Live chat messages table
CREATE TABLE IF NOT EXISTS live_chat_messages (
  id         UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  live_id    TEXT        NOT NULL,
  user_name  TEXT        NOT NULL,
  user_key   TEXT        NOT NULL,
  text       TEXT        NOT NULL,
  kind       TEXT        DEFAULT 'chat',
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_live_chat_live_id ON live_chat_messages(live_id);

ALTER TABLE live_chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "chat_public_read"   ON live_chat_messages;
DROP POLICY IF EXISTS "chat_public_insert" ON live_chat_messages;
CREATE POLICY "chat_public_read"   ON live_chat_messages FOR SELECT USING (true);
CREATE POLICY "chat_public_insert" ON live_chat_messages FOR INSERT WITH CHECK (true);

-- Add to Realtime publication so postgres_changes works
ALTER PUBLICATION supabase_realtime ADD TABLE live_chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE live_sessions;

-- Extra columns on live_sessions
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS pinned_message      JSONB;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS pinned_product_index INTEGER DEFAULT 0;

-- Allow anonymous users to read live_sessions (needed for postgres_changes subscription)
DROP POLICY IF EXISTS "live_sessions_public_read" ON live_sessions;
CREATE POLICY "live_sessions_public_read" ON live_sessions FOR SELECT USING (true);

NOTIFY pgrst, 'reload schema';
