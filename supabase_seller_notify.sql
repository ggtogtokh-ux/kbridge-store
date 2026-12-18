-- ════════════════════════════════════════════════════════════════
--  KBridge — Seller эрх, захиалгын мэдэгдэл, аюулгүй байдал, давхар лайв
--  Supabase → SQL Editor → бүтнээр нь paste → Run   (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════

-- ── 1. Аюулгүй байдал: хэрэглэгч өөрөө өөрийгөө admin/seller болгохыг хориглох ──
CREATE OR REPLACE FUNCTION protect_profile_role() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  -- auth.uid() IS NULL  → SQL Editor / service role: зөвшөөрнө
  IF auth.uid() IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.role := 'buyer';
    ELSIF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Only admins can change roles';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_role ON profiles;
CREATE TRIGGER trg_protect_profile_role BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_role();

-- ── 2. HWJUDO@gmail.com → seller ──
--  (Тухайн хүн сайтад дор хаяж нэг удаа нэвтэрсэн байх ёстой)
INSERT INTO profiles (id, email, role)
SELECT id, email, 'seller' FROM auth.users WHERE lower(email) = lower('HWJUDO@gmail.com')
ON CONFLICT (id) DO UPDATE SET role = 'seller';

-- ── 3. Захиалгын эрх: худалдагч зөвхөн ӨӨРИЙН дэлгүүрийн захиалгыг харна ──
DROP POLICY IF EXISTS "orders_select_all_admin" ON orders;
CREATE POLICY "orders_select_all_admin" ON orders FOR SELECT USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
DROP POLICY IF EXISTS "orders_update_all" ON orders;              -- хэн ч засаж чаддаг байсныг хаана
DROP POLICY IF EXISTS "orders_update_admin" ON orders;
CREATE POLICY "orders_update_admin" ON orders FOR UPDATE USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);
DROP POLICY IF EXISTS "orders_select_seller" ON orders;
CREATE POLICY "orders_select_seller" ON orders FOR SELECT USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);
DROP POLICY IF EXISTS "orders_update_seller" ON orders;
CREATE POLICY "orders_update_seller" ON orders FOR UPDATE USING (
  store_id IN (SELECT id FROM stores WHERE owner_id = auth.uid())
);

-- ── 4. Захиалгад дэлгүүрийг автоматаар холбох (мэдэгдэл зөв дэлгүүрт очно) ──
CREATE OR REPLACE FUNCTION orders_fill_store() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.store_id IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT store_id INTO NEW.store_id FROM products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_fill_store ON orders;
CREATE TRIGGER trg_orders_fill_store BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_fill_store();

-- Өмнөх захиалгуудад дэлгүүрийг нөхөж холбох
UPDATE orders o SET store_id = p.store_id
FROM products p
WHERE o.store_id IS NULL AND o.product_id = p.id;

-- ── 5. Шинэ захиалгыг шууд (realtime) мэдэгдэх ──
DO $$ BEGIN
  ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- ── 6. Давхар лайв: дамжуулагч онлайн эсэхийг шалгах ──
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';

-- ── Шалгах: role = seller гэж гарвал болсон ──
SELECT id, email, role FROM profiles WHERE lower(email) = lower('HWJUDO@gmail.com');

-- ── 7. Хэрэглэгчийн имэйлийг нийтэд ил харуулахгүй (өөрийнхөө + админ л харна) ──
DROP POLICY IF EXISTS "Public read" ON profiles;
DROP POLICY IF EXISTS "profiles_own_or_admin_read" ON profiles;
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
$$;
CREATE POLICY "profiles_own_or_admin_read" ON profiles FOR SELECT USING (
  auth.uid() = id OR is_admin()
);
