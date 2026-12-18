-- ════════════════════════════════════════════════
--  KBridge — Live stream fix (Supabase SQL Editor-д нэг удаа ажиллуулна)
-- ════════════════════════════════════════════════
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS cf_input_id  TEXT;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS product_ids  TEXT[] DEFAULT '{}';
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS title_ko     TEXT;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS ended_at     TIMESTAMPTZ;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS viewer_count INTEGER DEFAULT 0;

NOTIFY pgrst, 'reload schema';
