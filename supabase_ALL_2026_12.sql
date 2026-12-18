-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12 шинэчлэл (БҮГД НЭГ ДОР). Supabase → SQL Editor → бүтнээр нь paste → Run
--  Дахин ажиллуулсан ч аюулгүй (IF NOT EXISTS / OR REPLACE)
-- ════════════════════════════════════════════════════════════════

-- ── 0. Live sessions баганууд ──
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS cf_input_id  TEXT;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS product_ids  TEXT[] DEFAULT '{}';
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS title_ko     TEXT;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS ended_at     TIMESTAMPTZ;
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS viewer_count INTEGER DEFAULT 0;

CREATE TABLE IF NOT EXISTS store_follows (
  user_id    UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id   UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (user_id, store_id)
);
CREATE INDEX IF NOT EXISTS idx_store_follows_store ON store_follows(store_id);

ALTER TABLE store_follows ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "follows_public_read" ON store_follows;
DROP POLICY IF EXISTS "follows_own_insert"  ON store_follows;
DROP POLICY IF EXISTS "follows_own_delete"  ON store_follows;
CREATE POLICY "follows_public_read" ON store_follows FOR SELECT USING (true);
CREATE POLICY "follows_own_insert"  ON store_follows FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "follows_own_delete"  ON store_follows FOR DELETE USING (auth.uid() = user_id);

-- Live sessions → store (for host name / logo on the live screen)
ALTER TABLE live_sessions ADD COLUMN IF NOT EXISTS store_id UUID REFERENCES stores(id) ON DELETE SET NULL;


-- ── 1. Дэлгүүрийн профайл ─────────────────────────────────────────
ALTER TABLE stores ADD COLUMN IF NOT EXISTS logo_url       TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS cover_url      TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS description_ko TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS description_en TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS phone          TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS instagram      TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS facebook       TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS address        TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS shipping_note  TEXT;
ALTER TABLE stores ADD COLUMN IF NOT EXISTS is_active      BOOLEAN DEFAULT true;

-- Худалдагч зөвхөн ӨӨРИЙН дэлгүүрээ засна (админ бүгдийг)
DROP POLICY IF EXISTS "stores_update" ON stores;
CREATE POLICY "stores_update" ON stores FOR UPDATE USING (
  auth.uid() = owner_id
  OR EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- ── 2. Купон ──────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS coupons (
  id         UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind       TEXT        NOT NULL DEFAULT 'welcome',     -- welcome | promo
  title      TEXT        NOT NULL DEFAULT 'Шинэ хэрэглэгчийн купон',
  amount     INTEGER     NOT NULL,                        -- хөнгөлөлтийн дүн
  min_order  INTEGER     NOT NULL DEFAULT 0,             -- хамгийн бага захиалгын дүн
  expires_at TIMESTAMPTZ,
  used_at    TIMESTAMPTZ,
  order_id   UUID,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_coupon_welcome ON coupons(user_id) WHERE kind = 'welcome';
CREATE INDEX IF NOT EXISTS idx_coupons_user ON coupons(user_id);

ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "coupons_own_read" ON coupons;
CREATE POLICY "coupons_own_read" ON coupons FOR SELECT USING (auth.uid() = user_id);
-- Insert / update зөвхөн доорх функцээр (security definer)

ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_id UUID REFERENCES coupons(id);
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount  INTEGER DEFAULT 0;

-- Шинэ хэрэглэгчийн купоны дүн / хугацаа — ЭНД өөрчилнө
CREATE OR REPLACE FUNCTION welcome_coupon_amount() RETURNS INTEGER LANGUAGE sql IMMUTABLE AS $$ SELECT 5000 $$;
CREATE OR REPLACE FUNCTION welcome_coupon_days()   RETURNS INTEGER LANGUAGE sql IMMUTABLE AS $$ SELECT 30 $$;

-- Бүртгүүлэхэд автоматаар купон олгох
CREATE OR REPLACE FUNCTION grant_welcome_coupon() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  BEGIN
    INSERT INTO public.coupons (user_id, kind, amount, expires_at)
    VALUES (NEW.id, 'welcome', public.welcome_coupon_amount(), now() + make_interval(days => public.welcome_coupon_days()))
    ON CONFLICT DO NOTHING;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'welcome coupon not granted: %', SQLERRM;  -- never block sign-up
  END;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created_coupon ON auth.users;
CREATE TRIGGER on_auth_user_created_coupon
  AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION grant_welcome_coupon();

-- Өмнө бүртгүүлсэн ч захиалга хийж байгаагүй хэрэглэгч нэвтрэхдээ авна
CREATE OR REPLACE FUNCTION claim_welcome_coupon() RETURNS SETOF coupons
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NULL THEN RETURN; END IF;
  IF NOT EXISTS (SELECT 1 FROM orders WHERE buyer_id = auth.uid()) THEN
    INSERT INTO coupons (user_id, kind, amount, expires_at)
    VALUES (auth.uid(), 'welcome', welcome_coupon_amount(), now() + make_interval(days => welcome_coupon_days()))
    ON CONFLICT DO NOTHING;
  END IF;
  RETURN QUERY SELECT * FROM coupons WHERE user_id = auth.uid() ORDER BY created_at DESC;
END $$;

-- Захиалгад купон ашиглах (нэг удаа, өөрийн купон, хугацаа дуусаагүй)
CREATE OR REPLACE FUNCTION redeem_coupon(p_coupon UUID, p_order UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c coupons;
BEGIN
  SELECT * INTO c FROM coupons WHERE id = p_coupon AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR c.used_at IS NOT NULL OR (c.expires_at IS NOT NULL AND c.expires_at < now()) THEN
    RETURN FALSE;
  END IF;
  UPDATE coupons SET used_at = now(), order_id = p_order WHERE id = p_coupon;
  UPDATE orders SET coupon_id = p_coupon WHERE id = p_order AND buyer_id = auth.uid();
  RETURN TRUE;
END $$;

GRANT EXECUTE ON FUNCTION claim_welcome_coupon() TO authenticated;
GRANT EXECUTE ON FUNCTION redeem_coupon(UUID, UUID) TO authenticated;


NOTIFY pgrst, 'reload schema';
