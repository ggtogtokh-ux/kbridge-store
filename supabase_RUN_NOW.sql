-- ════════════════════════════════════════════════════════════════
--  KBridge — ОДОО АЖИЛЛУУЛАХ SQL (нэг дор, дахин ажиллуулахад аюулгүй)
--  Supabase → SQL Editor → New query → бүгдийг paste → Run
-- ════════════════════════════════════════════════════════════════

-- ── 0. Туслах функцууд ──
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
$$;
CREATE OR REPLACE FUNCTION owns_store(sid UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM stores WHERE id = sid AND owner_id = auth.uid())
$$;

-- ── 1. Шинэ хэрэглэгчийн бүртгэл: профайл үүсгэхэд алдаа гарсан ч нэвтрэлтийг хаахгүй ──
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    INSERT INTO public.profiles (id, email, name, avatar, role)
    VALUES (
      NEW.id,
      COALESCE(NEW.email, NEW.id::text || '@no-email'),
      COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(COALESCE(NEW.email, ''), '@', 1)),
      NEW.raw_user_meta_data->>'avatar_url',
      CASE WHEN NEW.email = 'gg.togtokh@gmail.com' THEN 'admin' ELSE 'buyer' END
    )
    ON CONFLICT (id) DO UPDATE SET
      email  = EXCLUDED.email,
      name   = COALESCE(EXCLUDED.name, profiles.name),
      avatar = COALESCE(EXCLUDED.avatar, profiles.avatar);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'profile not created for %: %', NEW.email, SQLERRM;
  END;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Role-ыг зөвхөн админ өөрчилнө (хэрэглэгч өөрийгөө admin/seller болгож чадахгүй)
CREATE OR REPLACE FUNCTION protect_profile_role() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL AND auth.uid() = NEW.id AND NEW.role <> 'buyer' THEN
      NEW.role := 'buyer';
    END IF;
  ELSIF NEW.role IS DISTINCT FROM OLD.role
        AND auth.uid() IS NOT NULL
        AND NOT is_admin() THEN
    RAISE EXCEPTION 'Only admins can change roles';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_profile_role ON profiles;
CREATE TRIGGER trg_protect_profile_role BEFORE INSERT OR UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION protect_profile_role();

-- Профайлгүй үлдсэн хэрэглэгчдийг нөхөх
INSERT INTO public.profiles (id, email, name, role)
SELECT u.id, COALESCE(u.email, u.id::text || '@no-email'),
       COALESCE(u.raw_user_meta_data->>'full_name', split_part(COALESCE(u.email, ''), '@', 1)), 'buyer'
FROM auth.users u LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT DO NOTHING;

-- ── 2. 🔒 PROFILES: имэйлийг нийтэд хаах (өөрийнхөө + админ) ──
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='profiles' LOOP
    EXECUTE format('DROP POLICY %I ON public.profiles', r.policyname);
  END LOOP;
END $$;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "profiles_read"   ON profiles FOR SELECT USING (auth.uid() = id OR is_admin());
CREATE POLICY "profiles_insert" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update" ON profiles FOR UPDATE USING (auth.uid() = id OR is_admin());

-- ── 3. 🔒 ORDERS: захиалгыг нийтэд хаах ──
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at        TIMESTAMPTZ;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='orders' LOOP
    EXECUTE format('DROP POLICY %I ON public.orders', r.policyname);
  END LOOP;
END $$;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "orders_read"   ON orders FOR SELECT USING (buyer_id = auth.uid() OR owns_store(store_id) OR is_admin());
CREATE POLICY "orders_insert" ON orders FOR INSERT WITH CHECK (auth.uid() IS NOT NULL AND (buyer_id = auth.uid() OR is_admin()));
CREATE POLICY "orders_update" ON orders FOR UPDATE USING (owns_store(store_id) OR is_admin());
CREATE POLICY "orders_delete" ON orders FOR DELETE USING (is_admin());

-- Захиалгад дэлгүүрийг автоматаар холбох + үлдэгдэл хасах
CREATE OR REPLACE FUNCTION orders_fill_store() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.store_id IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT store_id INTO NEW.store_id FROM products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_fill_store ON orders;
CREATE TRIGGER trg_orders_fill_store BEFORE INSERT ON orders FOR EACH ROW EXECUTE FUNCTION orders_fill_store();
UPDATE orders o SET store_id = p.store_id FROM products p WHERE o.store_id IS NULL AND o.product_id = p.id;

CREATE OR REPLACE FUNCTION orders_decrease_stock() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.product_id IS NOT NULL THEN
    UPDATE products SET stock = GREATEST(0, stock - COALESCE(NEW.quantity, 1)) WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_decrease_stock ON orders;
CREATE TRIGGER trg_orders_decrease_stock AFTER INSERT ON orders FOR EACH ROW EXECUTE FUNCTION orders_decrease_stock();

-- Төлбөрийн төлөвийг зөвхөн төлбөрийн систем (сервер) өөрчилнө
CREATE OR REPLACE FUNCTION protect_order_payment() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.payment_status := 'unpaid'; NEW.paid_at := NULL;
    ELSIF (NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.paid_at IS DISTINCT FROM OLD.paid_at)
          AND NOT is_admin() THEN
      RAISE EXCEPTION 'payment status is set by the payment system';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_order_payment ON orders;
CREATE TRIGGER trg_protect_order_payment BEFORE INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION protect_order_payment();

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE orders;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ── 4. QPay ──
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS order_ids UUID[];
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS paid_at   TIMESTAMPTZ;
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename='qpay_invoices' LOOP
    EXECUTE format('DROP POLICY %I ON public.qpay_invoices', r.policyname);
  END LOOP;
END $$;
ALTER TABLE qpay_invoices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "qpay_owner_read" ON qpay_invoices FOR SELECT USING (user_id = auth.uid() OR is_admin());

-- ── 5. Худалдагч зөвхөн өөрийн дэлгүүр / бараа / лайвыг удирдана ──
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT tablename, policyname FROM pg_policies
           WHERE schemaname='public' AND tablename IN ('live_sessions','products','stores') LOOP
    EXECUTE format('DROP POLICY %I ON public.%I', r.policyname, r.tablename);
  END LOOP;
END $$;
ALTER TABLE live_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "live_read"   ON live_sessions FOR SELECT USING (true);
CREATE POLICY "live_insert" ON live_sessions FOR INSERT WITH CHECK (is_admin() OR owns_store(store_id));
CREATE POLICY "live_update" ON live_sessions FOR UPDATE USING (is_admin() OR owns_store(store_id));
CREATE POLICY "live_delete" ON live_sessions FOR DELETE USING (is_admin() OR owns_store(store_id));

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "products_read"   ON products FOR SELECT USING (true);
CREATE POLICY "products_insert" ON products FOR INSERT WITH CHECK (is_admin() OR owns_store(store_id));
CREATE POLICY "products_update" ON products FOR UPDATE USING (is_admin() OR owns_store(store_id));
CREATE POLICY "products_delete" ON products FOR DELETE USING (is_admin() OR owns_store(store_id));

ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stores_read"   ON stores FOR SELECT USING (true);
CREATE POLICY "stores_insert" ON stores FOR INSERT WITH CHECK (auth.uid() = owner_id OR is_admin());
CREATE POLICY "stores_update" ON stores FOR UPDATE USING (auth.uid() = owner_id OR is_admin());
CREATE POLICY "stores_delete" ON stores FOR DELETE USING (auth.uid() = owner_id OR is_admin());

ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
