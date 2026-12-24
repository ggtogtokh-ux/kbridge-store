-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12-24: Төлбөр, үлдэгдэл, купоны найдвартай байдал
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════

ALTER TABLE orders ADD COLUMN IF NOT EXISTS expired_at TIMESTAMPTZ;   -- төлөөгүй тул автоматаар цуцлагдсан огноо

-- 1. Захиалга цуцлагдвал үлдэгдэл буцна, төлөөгүй бол купон ч буцна. Буцааж сэргээвэл дахин хасна.
CREATE OR REPLACE FUNCTION orders_restock() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.status = 'cancelled' AND OLD.status IS DISTINCT FROM 'cancelled' THEN
    UPDATE products SET stock = COALESCE(stock, 0) + COALESCE(NEW.quantity, 1) WHERE id = NEW.product_id;
    IF NEW.coupon_id IS NOT NULL AND COALESCE(NEW.payment_status, 'unpaid') <> 'paid' THEN
      UPDATE coupons SET used_at = NULL, order_id = NULL WHERE id = NEW.coupon_id AND order_id = NEW.id;
    END IF;
  ELSIF OLD.status = 'cancelled' AND NEW.status IS DISTINCT FROM 'cancelled' THEN
    UPDATE products SET stock = GREATEST(0, COALESCE(stock, 0) - COALESCE(NEW.quantity, 1)) WHERE id = NEW.product_id;
    IF NEW.coupon_id IS NOT NULL THEN
      UPDATE coupons SET used_at = now(), order_id = NEW.id WHERE id = NEW.coupon_id AND used_at IS NULL;
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_restock ON orders;
CREATE TRIGGER trg_orders_restock AFTER UPDATE OF status ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_restock();

-- 2. 24 цагийн дотор төлөөгүй захиалгыг цуцална (зөвхөн энэ шинэчлэлээс хойших захиалга).
--    Худалдагч "Баталгаажсан" болгосон захиалгад хүрэхгүй.
CREATE OR REPLACE FUNCTION expire_unpaid_orders() RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n INTEGER;
BEGIN
  UPDATE orders SET status = 'cancelled', expired_at = now()
   WHERE status = 'pending' AND COALESCE(payment_status, 'unpaid') <> 'paid'
     AND created_at < now() - INTERVAL '24 hours' AND created_at >= TIMESTAMPTZ '2026-12-24 00:00:00+08';
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $$;
REVOKE EXECUTE ON FUNCTION expire_unpaid_orders() FROM PUBLIC, anon, authenticated;

-- 3. Захиалгын үнэ, дүн, үлдэгдлийг серверт тогтооно (сүүлчийн барааг 2 хүн зэрэг авахаас хамгаална)
CREATE OR REPLACE FUNCTION orders_secure_price() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p RECORD;
BEGIN
  IF auth.uid() IS NULL OR is_admin() THEN RETURN NEW; END IF;
  IF NEW.product_id IS NULL THEN RAISE EXCEPTION 'Бараа сонгогдоогүй байна'; END IF;
  PERFORM expire_unpaid_orders();

  SELECT price, stock, store_id INTO p FROM products WHERE id = NEW.product_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Бараа олдсонгүй'; END IF;
  IF COALESCE(NEW.quantity, 0) < 1 THEN NEW.quantity := 1; END IF;
  IF p.stock IS NOT NULL AND p.stock < NEW.quantity THEN
    RAISE EXCEPTION 'Үлдэгдэл хүрэлцэхгүй байна (үлдэгдэл: %)', p.stock;
  END IF;

  NEW.unit_price := p.price;
  NEW.discount   := 0;
  NEW.total      := p.price * NEW.quantity;
  NEW.store_id   := p.store_id;
  NEW.status     := 'pending';
  NEW.coupon_id  := NULL;
  NEW.expired_at := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_secure_price ON orders;
CREATE TRIGGER trg_orders_secure_price BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_secure_price();

CREATE OR REPLACE FUNCTION orders_lock_amounts() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_admin() AND current_setting('kb.coupon', true) IS DISTINCT FROM 'on' THEN
    IF NEW.unit_price IS DISTINCT FROM OLD.unit_price OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW.discount IS DISTINCT FROM OLD.discount OR NEW.quantity IS DISTINCT FROM OLD.quantity
       OR NEW.product_id IS DISTINCT FROM OLD.product_id OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.store_id IS DISTINCT FROM OLD.store_id THEN
      RAISE EXCEPTION 'Захиалгын дүнг өөрчлөх боломжгүй';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_lock_amounts ON orders;
CREATE TRIGGER trg_orders_lock_amounts BEFORE UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_lock_amounts();

-- 4. Купон: хөнгөлөлтийг сервер талд нэг удаа хасна
CREATE OR REPLACE FUNCTION redeem_coupon(p_coupon UUID, p_order UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c coupons; o orders; d INTEGER;
BEGIN
  SELECT * INTO c FROM coupons WHERE id = p_coupon AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR c.used_at IS NOT NULL OR (c.expires_at IS NOT NULL AND c.expires_at < now()) THEN RETURN FALSE; END IF;
  SELECT * INTO o FROM orders WHERE id = p_order AND buyer_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR COALESCE(o.payment_status, 'unpaid') = 'paid' OR o.status <> 'pending'
     OR o.coupon_id IS NOT NULL OR o.total < c.min_order THEN RETURN FALSE; END IF;
  d := LEAST(c.amount, o.total);
  PERFORM set_config('kb.coupon', 'on', true);
  UPDATE orders SET coupon_id = p_coupon, discount = d, total = o.total - d WHERE id = p_order;
  PERFORM set_config('kb.coupon', 'off', true);
  UPDATE coupons SET used_at = now(), order_id = p_order WHERE id = p_coupon;
  RETURN TRUE;
END $$;
GRANT EXECUTE ON FUNCTION redeem_coupon(UUID, UUID) TO authenticated;

-- 5. 10 минут тутам автоматаар шалгана (pg_cron байхгүй бол шинэ захиалга орох бүрт шалгана)
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_cron;
  PERFORM cron.schedule('kb-expire-unpaid', '*/10 * * * *', 'SELECT public.expire_unpaid_orders()');
EXCEPTION WHEN OTHERS THEN RAISE NOTICE 'pg_cron: %', SQLERRM;
END $$;

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
