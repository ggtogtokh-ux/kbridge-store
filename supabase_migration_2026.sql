-- ════════════════════════════════════════════════
--  KBridge Store — 2026 migration
--  Run this in Supabase SQL Editor
-- ════════════════════════════════════════════════

-- ── Products — missing columns ───────────────────
ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery_urls TEXT[];
ALTER TABLE products ADD COLUMN IF NOT EXISTS category TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS name_ko TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS free_shipping BOOLEAN DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS store_id UUID;
-- Rename img_url if old schema used image_url:
-- ALTER TABLE products RENAME COLUMN image_url TO img_url;
ALTER TABLE products ADD COLUMN IF NOT EXISTS img_url TEXT;

-- ── Orders — missing columns ─────────────────────
ALTER TABLE orders ADD COLUMN IF NOT EXISTS buyer_id UUID;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS buyer_email TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS product_name TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS store_id UUID;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS live_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS unit_price INTEGER;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS quantity INTEGER DEFAULT 1;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';

-- ── Live sessions ─────────────────────────────────
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS product_ids TEXT[] DEFAULT '{}';
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS title_ko TEXT;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS viewer_count INTEGER DEFAULT 0;

-- ── Contact messages ─────────────────────────────
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "contact_insert" ON contact_messages;
CREATE POLICY "contact_insert" ON contact_messages FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "contact_select_admin" ON contact_messages;
CREATE POLICY "contact_select_admin" ON contact_messages FOR SELECT USING (
  auth.uid() IN (SELECT owner_id FROM stores LIMIT 1)
);

-- ── Newsletter subscribers ───────────────────────
CREATE TABLE IF NOT EXISTS newsletter_subscribers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE newsletter_subscribers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "newsletter_insert" ON newsletter_subscribers;
CREATE POLICY "newsletter_insert" ON newsletter_subscribers FOR INSERT WITH CHECK (true);

-- ── Schema cache refresh ─────────────────────────
NOTIFY pgrst, 'reload schema';

-- ── Admin orders access ─────────────────────────
DROP POLICY IF EXISTS "orders_select_all_admin" ON orders;
CREATE POLICY "orders_select_all_admin" ON orders FOR SELECT USING (
  auth.uid() IN (SELECT owner_id FROM stores)
);
DROP POLICY IF EXISTS "orders_update_all" ON orders;
CREATE POLICY "orders_update_all" ON orders FOR UPDATE USING (true);

-- ════════════════════════════════════════════════
--  STORAGE: Create bucket manually in Supabase UI
--  Bucket name: product-images
--  Public: true
-- ════════════════════════════════════════════════
