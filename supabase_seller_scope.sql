-- ════════════════════════════════════════════════════════════════
--  KBridge — Худалдагч ЗӨВХӨН өөрийн дэлгүүр / бараа / лайвыг удирдана
--  (Хуучин бүх policy-г цэвэрлээд зөв policy-г дахин үүсгэнэ)
-- ════════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
$$;
CREATE OR REPLACE FUNCTION owns_store(sid UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM stores WHERE id = sid AND owner_id = auth.uid())
$$;

-- ── live_sessions ──
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'live_sessions' LOOP
    EXECUTE format('DROP POLICY %I ON public.live_sessions', r.policyname);
  END LOOP;
END $$;
ALTER TABLE live_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "live_read_all"     ON live_sessions FOR SELECT USING (true);
CREATE POLICY "live_insert_owner" ON live_sessions FOR INSERT WITH CHECK (is_admin() OR owns_store(store_id));
CREATE POLICY "live_update_owner" ON live_sessions FOR UPDATE USING (is_admin() OR owns_store(store_id));
CREATE POLICY "live_delete_owner" ON live_sessions FOR DELETE USING (is_admin() OR owns_store(store_id));

-- ── products ──
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'products' LOOP
    EXECUTE format('DROP POLICY %I ON public.products', r.policyname);
  END LOOP;
END $$;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_read_all"     ON products FOR SELECT USING (true);
CREATE POLICY "products_insert_owner" ON products FOR INSERT WITH CHECK (is_admin() OR owns_store(store_id));
CREATE POLICY "products_update_owner" ON products FOR UPDATE USING (is_admin() OR owns_store(store_id));
CREATE POLICY "products_delete_owner" ON products FOR DELETE USING (is_admin() OR owns_store(store_id));

-- ── stores: бүгд харна, зөвхөн эзэн (эсвэл админ) засна/устгана ──
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'stores' LOOP
    EXECUTE format('DROP POLICY %I ON public.stores', r.policyname);
  END LOOP;
END $$;
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stores_read_all"     ON stores FOR SELECT USING (true);
CREATE POLICY "stores_insert_own"   ON stores FOR INSERT WITH CHECK (auth.uid() = owner_id OR is_admin());
CREATE POLICY "stores_update_own"   ON stores FOR UPDATE USING (auth.uid() = owner_id OR is_admin());
CREATE POLICY "stores_delete_own"   ON stores FOR DELETE USING (auth.uid() = owner_id OR is_admin());

-- Захиалга хийхэд барааны үлдэгдэл хасах (худалдан авагч products-ийг засах эрхгүй болсон тул)
CREATE OR REPLACE FUNCTION orders_decrease_stock() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.product_id IS NOT NULL THEN
    UPDATE products SET stock = GREATEST(0, stock - COALESCE(NEW.quantity, 1)) WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_decrease_stock ON orders;
CREATE TRIGGER trg_orders_decrease_stock AFTER INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_decrease_stock();

NOTIFY pgrst, 'reload schema';
