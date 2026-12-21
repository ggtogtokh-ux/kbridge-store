-- ════════════════════════════════════════════════════════════════
--  KBridge — Захиалгын хүснэгтийг нийтэд ХААХ (одоо нэвтрээгүй хүн ч бүх
--  захиалга, утас, хаягийг уншиж чадаж байна!)
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════
CREATE OR REPLACE FUNCTION is_admin() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
$$;
CREATE OR REPLACE FUNCTION owns_store(sid UUID) RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM stores WHERE id = sid AND owner_id = auth.uid())
$$;

-- Хуучин бүх (нийтэд нээлттэй) policy-г устгана
DO $$ DECLARE r record; BEGIN
  FOR r IN SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = 'orders' LOOP
    EXECUTE format('DROP POLICY %I ON public.orders', r.policyname);
  END LOOP;
END $$;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

-- Худалдан авагч: өөрийнхөө захиалга | Худалдагч: өөрийн дэлгүүрийнх | Админ: бүгд
CREATE POLICY "orders_read"   ON orders FOR SELECT USING (
  buyer_id = auth.uid() OR owns_store(store_id) OR is_admin()
);
-- Захиалгыг зөвхөн нэвтэрсэн хэрэглэгч өөрийн нэрээр үүсгэнэ
CREATE POLICY "orders_insert" ON orders FOR INSERT WITH CHECK (
  auth.uid() IS NOT NULL AND (buyer_id = auth.uid() OR is_admin())
);
-- Төлөв өөрчлөх: тухайн дэлгүүр эсвэл админ
CREATE POLICY "orders_update" ON orders FOR UPDATE USING (owns_store(store_id) OR is_admin());
CREATE POLICY "orders_delete" ON orders FOR DELETE USING (is_admin());

-- QPay-д шаардлагатай баганууд (supabase_qpay_fix.sql-ийг ажиллуулаагүй бол)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at        TIMESTAMPTZ;
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS order_ids UUID[];
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS paid_at   TIMESTAMPTZ;

NOTIFY pgrst, 'reload schema';
