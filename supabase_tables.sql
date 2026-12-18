-- ════════════════════════════════════════════════
--  KBridge Store — Supabase setup (fixed version)
--  Run this in Supabase SQL Editor
-- ════════════════════════════════════════════════

-- ── 1. STORES ────────────────────────────────────
CREATE TABLE IF NOT EXISTS stores (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  owner_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_ko TEXT,
  category TEXT DEFAULT 'clothing',
  description TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── 2. PRODUCTS ───────────────────────────────────
CREATE TABLE IF NOT EXISTS products (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  store_id UUID REFERENCES stores(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_ko TEXT,
  price INTEGER NOT NULL,
  original_price INTEGER,
  stock INTEGER DEFAULT 0,
  img_url TEXT,
  description TEXT,
  free_shipping BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- ── 3. ORDERS (already exists — just add missing columns) ────────
-- orders table already has: id, buyer_id, product_id, quantity, price, status, created_at
ALTER TABLE orders ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS live_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS address TEXT;

-- ── 4. LIVE SESSIONS — add product_ids column ────
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS product_ids TEXT[] DEFAULT '{}';

-- ── 5. RLS ────────────────────────────────────────
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Stores
DROP POLICY IF EXISTS "stores_select" ON stores;
DROP POLICY IF EXISTS "stores_insert" ON stores;
DROP POLICY IF EXISTS "stores_update" ON stores;
DROP POLICY IF EXISTS "stores_delete" ON stores;

CREATE POLICY "stores_select" ON stores FOR SELECT USING (true);
CREATE POLICY "stores_insert" ON stores FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "stores_update" ON stores FOR UPDATE USING (auth.uid() = owner_id);
CREATE POLICY "stores_delete" ON stores FOR DELETE USING (auth.uid() = owner_id);

-- Products
DROP POLICY IF EXISTS "products_select" ON products;
DROP POLICY IF EXISTS "products_insert" ON products;
DROP POLICY IF EXISTS "products_update" ON products;
DROP POLICY IF EXISTS "products_delete" ON products;

CREATE POLICY "products_select" ON products FOR SELECT USING (true);
CREATE POLICY "products_insert" ON products FOR INSERT WITH CHECK (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
CREATE POLICY "products_update" ON products FOR UPDATE USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
CREATE POLICY "products_delete" ON products FOR DELETE USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);

-- Orders (uses buyer_id — existing column in orders table)
DROP POLICY IF EXISTS "orders_insert" ON orders;
DROP POLICY IF EXISTS "orders_select_own" ON orders;
DROP POLICY IF EXISTS "orders_select_seller" ON orders;
DROP POLICY IF EXISTS "orders_update_seller" ON orders;

CREATE POLICY "orders_insert" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "orders_select_own" ON orders FOR SELECT USING (auth.uid() = buyer_id);
CREATE POLICY "orders_select_seller" ON orders FOR SELECT USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
CREATE POLICY "orders_update_seller" ON orders FOR UPDATE USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
