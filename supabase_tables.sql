-- 1. Дэлгүүр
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

-- 2. Бараа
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

-- 3. Захиалга
CREATE TABLE IF NOT EXISTS orders (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  product_id UUID,
  store_id UUID REFERENCES stores(id),
  live_id TEXT,
  quantity INTEGER DEFAULT 1,
  price INTEGER NOT NULL,
  status TEXT DEFAULT 'pending',
  customer_name TEXT,
  phone TEXT,
  address TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- RLS идэвхжүүлэх
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Stores policies
CREATE POLICY "stores_select" ON stores FOR SELECT USING (true);
CREATE POLICY "stores_insert" ON stores FOR INSERT WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "stores_update" ON stores FOR UPDATE USING (auth.uid() = owner_id);
CREATE POLICY "stores_delete" ON stores FOR DELETE USING (auth.uid() = owner_id);

-- Products policies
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

-- Orders policies
CREATE POLICY "orders_insert" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "orders_select_own" ON orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "orders_select_seller" ON orders FOR SELECT USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
CREATE POLICY "orders_update_seller" ON orders FOR UPDATE USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);

-- live_sessions дээр product_ids багана нэмэх (хэрэв байхгүй бол)
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS product_ids TEXT[] DEFAULT '{}';
