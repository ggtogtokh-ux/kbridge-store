-- ════════════════════════════════════════════════════════════════
--  KBridge — Захиалгын үнэ / үлдэгдэл / купоныг СЕРВЕР талд баталгаажуулах
--  (Худалдан авагч үнийг өөрчилж 1₮-өөр захиалах боломжийг хаана)
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════

-- 1. Захиалга үүсэх үед үнэ, дүн, дэлгүүрийг БАРААНЫ хүснэгтээс тооцно
CREATE OR REPLACE FUNCTION orders_secure_price() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p RECORD;
BEGIN
  IF auth.uid() IS NULL OR is_admin() THEN RETURN NEW; END IF;      -- сервер / админ
  IF NEW.product_id IS NULL THEN RAISE EXCEPTION 'Бараа сонгогдоогүй байна'; END IF;

  SELECT price, stock, store_id INTO p FROM products WHERE id = NEW.product_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Бараа олдсонгүй'; END IF;

  IF COALESCE(NEW.quantity, 0) < 1 THEN NEW.quantity := 1; END IF;
  IF p.stock IS NOT NULL AND p.stock < NEW.quantity THEN
    RAISE EXCEPTION 'Үлдэгдэл хүрэлцэхгүй байна (үлдэгдэл: %)', p.stock;
  END IF;

  NEW.unit_price := p.price;
  NEW.discount   := 0;                 -- хөнгөлөлтийг зөвхөн redeem_coupon хийнэ
  NEW.total      := p.price * NEW.quantity;
  NEW.store_id   := p.store_id;
  NEW.status     := 'pending';
  NEW.coupon_id  := NULL;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_orders_secure_price ON orders;
CREATE TRIGGER trg_orders_secure_price BEFORE INSERT ON orders
  FOR EACH ROW EXECUTE FUNCTION orders_secure_price();

-- 2. Худалдан авагч захиалгын үнэ/дүнг дараа нь өөрчилж чадахгүй (худалдагч зөвхөн төлөв өөрчилнө)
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

-- 3. Купон: хөнгөлөлтийг сервер талд тооцож захиалгын дүнгээс хасна (нэг удаа)
CREATE OR REPLACE FUNCTION redeem_coupon(p_coupon UUID, p_order UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c coupons; o orders; d INTEGER;
BEGIN
  SELECT * INTO c FROM coupons WHERE id = p_coupon AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR c.used_at IS NOT NULL OR (c.expires_at IS NOT NULL AND c.expires_at < now()) THEN
    RETURN FALSE;
  END IF;
  SELECT * INTO o FROM orders WHERE id = p_order AND buyer_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR COALESCE(o.payment_status, 'unpaid') = 'paid' OR o.total < c.min_order THEN
    RETURN FALSE;
  END IF;
  d := LEAST(c.amount, o.total);
  PERFORM set_config('kb.coupon', 'on', true);
  UPDATE orders SET coupon_id = p_coupon, discount = d, total = o.total - d WHERE id = p_order;
  PERFORM set_config('kb.coupon', 'off', true);
  UPDATE coupons SET used_at = now(), order_id = p_order WHERE id = p_coupon;
  RETURN TRUE;
END $$;
GRANT EXECUTE ON FUNCTION redeem_coupon(UUID, UUID) TO authenticated;

-- 4. Зургийн сан: нэвтэрсэн хэрэглэгч (худалдагч) зураг оруулж, бүгд харж болно
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='kb_images_read') THEN
    CREATE POLICY "kb_images_read" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='storage' AND tablename='objects' AND policyname='kb_images_upload') THEN
    CREATE POLICY "kb_images_upload" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'product-images');
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
