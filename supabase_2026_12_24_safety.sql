-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12-24: Чат, эрх, мессеж, хадгалсан бараа
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
--  ⚠️ Кодоо push хийхээс ӨМНӨ ажиллуулна
-- ════════════════════════════════════════════════════════════════

-- 1. Лайв чат: "Host" тэмдгийг зөвхөн тухайн лайвын дэлгүүр авна, хэт олон/урт мессежийг хаана
CREATE OR REPLACE FUNCTION chat_guard() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE s RECORD;
BEGIN
  SELECT store_id, status INTO s FROM live_sessions WHERE id::text = NEW.live_id;
  IF NOT FOUND OR s.status <> 'live' THEN RAISE EXCEPTION 'KB:CLOSED'; END IF;
  NEW.text := left(btrim(COALESCE(NEW.text, '')), 300);
  IF NEW.text = '' THEN RAISE EXCEPTION 'KB:EMPTY'; END IF;
  NEW.user_name := left(COALESCE(NULLIF(btrim(NEW.user_name), ''), '***'), 40);
  NEW.user_key := COALESCE(auth.uid()::text, 'anon_' || left(regexp_replace(COALESCE(NEW.user_key, ''), '^anon_|[^A-Za-z0-9_]', '', 'g'), 20));
  IF NEW.kind IS DISTINCT FROM 'host' OR auth.uid() IS NULL OR NOT (is_admin() OR COALESCE(owns_store(s.store_id), FALSE)) THEN
    NEW.kind := 'chat';
  END IF;
  NEW.created_at := now();
  IF (SELECT count(*) FROM live_chat_messages WHERE live_id = NEW.live_id AND user_key = NEW.user_key AND created_at > now() - INTERVAL '10 seconds') >= 8 THEN
    RAISE EXCEPTION 'KB:SLOW';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_chat_guard ON live_chat_messages;
CREATE TRIGGER trg_chat_guard BEFORE INSERT ON live_chat_messages FOR EACH ROW EXECUTE FUNCTION chat_guard();

CREATE OR REPLACE FUNCTION hide_chat(p_id UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN FALSE; END IF;
  UPDATE live_chat_messages m SET kind = 'hidden', text = ''
   WHERE m.id = p_id AND (is_admin() OR EXISTS (SELECT 1 FROM live_sessions s WHERE s.id::text = m.live_id AND owns_store(s.store_id)));
  RETURN FOUND;
END $$;
REVOKE EXECUTE ON FUNCTION hide_chat(UUID) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION hide_chat(UUID) TO authenticated;

DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE live_chat_messages; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER PUBLICATION supabase_realtime ADD TABLE live_sessions;      EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 2. Дэлгүүрийг зөвхөн зөвшөөрөгдсөн худалдагч (эсвэл админ) нээнэ
CREATE OR REPLACE FUNCTION is_seller() RETURNS BOOLEAN
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role IN ('seller', 'admin'))
$$;
DROP POLICY IF EXISTS "stores_insert" ON stores;
CREATE POLICY "stores_insert" ON stores FOR INSERT WITH CHECK (is_admin() OR (auth.uid() = owner_id AND is_seller()));

-- 3. Холбоо барих мессеж: зөвхөн админ уншина (өмнө нь санамсаргүй нэг дэлгүүрийн эзэн уншиж чаддаг байсан)
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY, name TEXT NOT NULL, email TEXT, message TEXT NOT NULL, created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE contact_messages ADD COLUMN IF NOT EXISTS done_at TIMESTAMPTZ;
ALTER TABLE contact_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "contact_insert" ON contact_messages;          -- сервер хадгална
DROP POLICY IF EXISTS "contact_select_admin" ON contact_messages;
DROP POLICY IF EXISTS "contact_admin" ON contact_messages;
CREATE POLICY "contact_admin" ON contact_messages FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- 4. Төлөөгүй захиалгаа худалдан авагч өөрөө цуцална (хожим төлбөр орвол захиалга автоматаар сэргэнэ)
CREATE OR REPLACE FUNCTION cancel_unpaid(p_orders UUID[]) RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  UPDATE orders SET status = 'cancelled', expired_at = now()
   WHERE id = ANY(p_orders) AND buyer_id = auth.uid() AND status = 'pending' AND COALESCE(payment_status, 'unpaid') <> 'paid';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION cancel_unpaid(UUID[]) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION cancel_unpaid(UUID[]) TO authenticated;

-- 5. Хадгалсан бараа (♥) бүртгэлтэй холбогдоно; дахин ирэх / үнэ буурахыг тэмдэглэнэ
CREATE TABLE IF NOT EXISTS public.wishlist (
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);
CREATE INDEX IF NOT EXISTS idx_wishlist_product ON wishlist(product_id);
ALTER TABLE wishlist ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "wishlist_own" ON wishlist;
CREATE POLICY "wishlist_own" ON wishlist FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

ALTER TABLE products ADD COLUMN IF NOT EXISTS back_at    TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS drop_at    TIMESTAMPTZ;
ALTER TABLE products ADD COLUMN IF NOT EXISTS drop_from  INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS alerted_at TIMESTAMPTZ;
CREATE OR REPLACE FUNCTION products_mark_news() RETURNS TRIGGER
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF COALESCE(OLD.stock, 0) <= 0 AND COALESCE(NEW.stock, 0) > 0 THEN NEW.back_at := now(); END IF;
  IF NEW.price <= OLD.price * 0.95 THEN NEW.drop_at := now(); NEW.drop_from := OLD.price; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_products_mark_news ON products;
CREATE TRIGGER trg_products_mark_news BEFORE UPDATE OF stock, price ON products FOR EACH ROW EXECUTE FUNCTION products_mark_news();

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
