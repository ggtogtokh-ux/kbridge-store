-- ════════════════════════════════════════════════════════════════
--  KBridge — Хэмжээ/өнгө, хүргэлтийн төлбөр, буцаалт, дэлгүүрт шилжүүлсэн мөнгө
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
--  ⚠ Өмнө нь ажиллуулсан байх: supabase_2026_12_24_payment.sql, supabase_2026_12_24_sales.sql
-- ════════════════════════════════════════════════════════════════

-- 1. Баганууд
ALTER TABLE products ADD COLUMN IF NOT EXISTS sizes  TEXT[];
ALTER TABLE products ADD COLUMN IF NOT EXISTS colors TEXT[];
ALTER TABLE stores   ADD COLUMN IF NOT EXISTS shipping_fee INTEGER NOT NULL DEFAULT 0 CHECK (shipping_fee >= 0);
ALTER TABLE stores   ADD COLUMN IF NOT EXISTS free_over    INTEGER CHECK (free_over IS NULL OR free_over > 0);
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS size           TEXT;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS color          TEXT;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS shipping_fee   INTEGER NOT NULL DEFAULT 0;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS commission_pct NUMERIC(5,2);   -- төлөгдөх үеийн хувь (дараа нь өөрчлөгдөхгүй)
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS qpay_pct       NUMERIC(5,2);
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS delivered_at   TIMESTAMPTZ;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS return_status  TEXT CHECK (return_status IN ('requested','approved','rejected','refunded'));
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS return_reason  TEXT;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS return_note    TEXT;
ALTER TABLE orders   ADD COLUMN IF NOT EXISTS return_at      TIMESTAMPTZ;

-- 2. Сагсны тооцоо: үнэ, хөнгөлөлт, хүргэлт. Дэлгэцэд харуулах ба захиалах нь ИЖИЛ тооцоо ашиглана.
--    Хүргэлт: нэг дэлгүүрээс нэг удаа; "үнэгүй хүргэлттэй" бараа болон free_over-оос дээш дүнд 0.
CREATE OR REPLACE FUNCTION kb_calc(p_items JSONB, p_coupon UUID) RETURNS JSONB
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE res JSONB; cp coupons; goods BIGINT; best INT; disc BIGINT := 0; ship BIGINT;
BEGIN
  IF jsonb_typeof(p_items) IS DISTINCT FROM 'array' OR jsonb_array_length(p_items) = 0 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'KB:ITEMS';
  END IF;
  WITH it AS (
    SELECT (e.ord - 1)::INT AS i, e.v->>'product_id' AS pid, LEAST(GREATEST(COALESCE((e.v->>'qty')::INT, 1), 1), 999) AS qty,
           NULLIF(e.v->>'size', '') AS size, NULLIF(e.v->>'color', '') AS color
      FROM jsonb_array_elements(p_items) WITH ORDINALITY e(v, ord)
  ), j AS (
    SELECT it.*, p.id, p.name, p.price, p.stock, p.store_id, COALESCE(p.free_shipping, false) AS free_ship,
           COALESCE(s.shipping_fee, 0) AS fee, s.free_over,
           CASE WHEN p.id IS NULL OR s.is_active IS FALSE THEN 'GONE'
                WHEN (cardinality(p.sizes) > 0 AND (it.size IS NULL OR NOT it.size = ANY (p.sizes)))
                  OR (cardinality(p.colors) > 0 AND (it.color IS NULL OR NOT it.color = ANY (p.colors))) THEN 'OPTION'
                WHEN p.stock IS NOT NULL AND p.stock < sum(it.qty) OVER (PARTITION BY it.pid) THEN 'STOCK' END AS err
      FROM it LEFT JOIN products p ON p.id::text = it.pid LEFT JOIN stores s ON s.id = p.store_id
  ), st AS (
    SELECT store_id, min(i) FILTER (WHERE NOT free_ship) AS first_i,
           CASE WHEN bool_and(free_ship) OR sum(price::BIGINT * qty) >= COALESCE(max(free_over), 9e15) THEN 0 ELSE max(fee) END AS fee
      FROM j WHERE id IS NOT NULL GROUP BY store_id
  )
  SELECT jsonb_agg(jsonb_build_object('i', j.i, 'product_id', j.id, 'name', j.name, 'store_id', j.store_id, 'price', j.price, 'qty', j.qty,
           'size', j.size, 'color', j.color, 'stock', j.stock, 'error', j.err, 'goods', COALESCE(j.price::BIGINT * j.qty, 0), 'discount', 0,
           'shipping', CASE WHEN j.i = st.first_i THEN st.fee ELSE 0 END) ORDER BY j.i),
         COALESCE(sum(j.price::BIGINT * j.qty), 0), COALESCE(sum(CASE WHEN j.i = st.first_i THEN st.fee ELSE 0 END), 0)
    INTO res, goods, ship
    FROM j LEFT JOIN st ON st.store_id IS NOT DISTINCT FROM j.store_id AND j.id IS NOT NULL;

  IF p_coupon IS NOT NULL THEN
    SELECT * INTO cp FROM coupons WHERE id = p_coupon AND user_id = auth.uid() AND used_at IS NULL
       AND (expires_at IS NULL OR expires_at > now()) AND COALESCE(min_order, 0) <= goods;
    IF FOUND THEN  -- купон нэг захиалгад (хамгийн үнэтэй мөрөнд) хэрэглэгдэнэ
      SELECT (e->>'i')::INT, LEAST(cp.amount, (e->>'goods')::BIGINT) INTO best, disc
        FROM jsonb_array_elements(res) e ORDER BY (e->>'goods')::BIGINT DESC, (e->>'i')::INT LIMIT 1;
      res := jsonb_set(res, ARRAY[best::text, 'discount'], to_jsonb(disc));
    END IF;
  END IF;
  RETURN jsonb_build_object('lines', res, 'goods', goods, 'discount', disc, 'shipping', ship, 'total', goods - disc + ship);
END $$;
REVOKE EXECUTE ON FUNCTION kb_calc(JSONB, UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION quote_order(p_items JSONB, p_coupon UUID DEFAULT NULL) RETURNS JSONB
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$ SELECT kb_calc(p_items, p_coupon) $$;
GRANT EXECUTE ON FUNCTION quote_order(JSONB, UUID) TO anon, authenticated;

-- 3. Захиалах: бүх мөр нэг дор үүснэ, аль нэг нь болохгүй бол юу ч үүсэхгүй
CREATE OR REPLACE FUNCTION place_order(p_items JSONB, p_name TEXT, p_phone TEXT, p_address TEXT, p_coupon UUID, p_expected BIGINT) RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q JSONB; e JSONB; oid UUID; ids UUID[] := '{}'; bad JSONB; r orders;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'KB:LOGIN'; END IF;
  IF COALESCE(btrim(p_name), '') = '' OR COALESCE(btrim(p_phone), '') = '' OR COALESCE(btrim(p_address), '') = '' THEN RAISE EXCEPTION 'KB:FORM'; END IF;
  PERFORM expire_unpaid_orders();
  -- сүүлчийн барааг 2 хүн зэрэг авахаас хамгаалж түгжинэ
  PERFORM 1 FROM products WHERE id::text IN (SELECT v->>'product_id' FROM jsonb_array_elements(p_items) v) ORDER BY id FOR UPDATE;
  IF p_coupon IS NOT NULL THEN PERFORM 1 FROM coupons WHERE id = p_coupon AND user_id = auth.uid() FOR UPDATE; END IF;
  q := kb_calc(p_items, p_coupon);
  SELECT v INTO bad FROM jsonb_array_elements(q->'lines') v WHERE v->>'error' IS NOT NULL LIMIT 1;
  IF bad IS NOT NULL THEN RAISE EXCEPTION 'KB:%|%', bad->>'error', COALESCE(bad->>'name', ''); END IF;
  IF (q->>'total')::BIGINT IS DISTINCT FROM p_expected THEN RAISE EXCEPTION 'KB:PRICE|%', q->>'total'; END IF;

  PERFORM set_config('kb.checkout', 'on', true);
  FOR e IN SELECT v FROM jsonb_array_elements(q->'lines') v LOOP
    r := jsonb_populate_record(NULL::orders, jsonb_build_object('live_id', p_items->((e->>'i')::INT)->>'live_id'));
    INSERT INTO orders (buyer_id, buyer_email, product_id, product_name, store_id, live_id, quantity, unit_price, discount, shipping_fee, total,
                        coupon_id, size, color, status, customer_name, phone, address)
    VALUES (auth.uid(), (SELECT email FROM auth.users WHERE id = auth.uid()), (e->>'product_id')::UUID, e->>'name', (e->>'store_id')::UUID, r.live_id,
            (e->>'qty')::INT, (e->>'price')::INT, (e->>'discount')::INT, (e->>'shipping')::INT,
            (e->>'goods')::INT - (e->>'discount')::INT + (e->>'shipping')::INT,
            CASE WHEN (e->>'discount')::INT > 0 THEN p_coupon END, e->>'size', e->>'color', 'pending',
            left(btrim(p_name), 100), left(btrim(p_phone), 40), left(btrim(p_address), 400))
    RETURNING id INTO oid;
    ids := ids || oid;
    IF (e->>'discount')::INT > 0 THEN UPDATE coupons SET used_at = now(), order_id = oid WHERE id = p_coupon; END IF;
  END LOOP;
  PERFORM set_config('kb.checkout', 'off', true);
  RETURN jsonb_build_object('ids', to_jsonb(ids), 'total', q->'total');
END $$;
REVOKE EXECUTE ON FUNCTION place_order(JSONB, TEXT, TEXT, TEXT, UUID, BIGINT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION place_order(JSONB, TEXT, TEXT, TEXT, UUID, BIGINT) TO authenticated;

-- Шууд INSERT (хуучин арга) хийсэн ч үнэ, хүргэлтийг сервер тогтооно
CREATE OR REPLACE FUNCTION orders_secure_price() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE q JSONB;
BEGIN
  IF auth.uid() IS NULL OR is_admin() OR current_setting('kb.checkout', true) = 'on' THEN
    IF current_setting('kb.checkout', true) IS DISTINCT FROM 'on' THEN NEW.shipping_fee := COALESCE(NEW.shipping_fee, 0); END IF;
    RETURN NEW;
  END IF;
  IF NEW.product_id IS NULL THEN RAISE EXCEPTION 'Бараа сонгогдоогүй байна'; END IF;
  PERFORM expire_unpaid_orders();
  PERFORM 1 FROM products WHERE id = NEW.product_id FOR UPDATE;
  q := kb_calc(jsonb_build_array(jsonb_build_object('product_id', NEW.product_id, 'qty', NEW.quantity, 'size', NEW.size, 'color', NEW.color)), NULL)->'lines'->0;
  IF q->>'error' = 'STOCK' THEN RAISE EXCEPTION 'Үлдэгдэл хүрэлцэхгүй байна (үлдэгдэл: %)', q->>'stock'; END IF;
  IF q->>'error' IS NOT NULL THEN RAISE EXCEPTION 'KB:%|%', q->>'error', COALESCE(q->>'name', ''); END IF;
  NEW.quantity := (q->>'qty')::INT;       NEW.unit_price := (q->>'price')::INT;
  NEW.shipping_fee := (q->>'shipping')::INT; NEW.discount := 0;
  NEW.total := (q->>'goods')::INT + NEW.shipping_fee;
  NEW.store_id := (q->>'store_id')::UUID; NEW.status := 'pending';
  NEW.coupon_id := NULL; NEW.expired_at := NULL; NEW.return_status := NULL; NEW.commission_pct := NULL; NEW.qpay_pct := NULL;
  RETURN NEW;
END $$;

CREATE OR REPLACE FUNCTION redeem_coupon(p_coupon UUID, p_order UUID) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c coupons; o orders; d INTEGER;
BEGIN
  SELECT * INTO c FROM coupons WHERE id = p_coupon AND user_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR c.used_at IS NOT NULL OR (c.expires_at IS NOT NULL AND c.expires_at < now()) THEN RETURN FALSE; END IF;
  SELECT * INTO o FROM orders WHERE id = p_order AND buyer_id = auth.uid() FOR UPDATE;
  IF NOT FOUND OR COALESCE(o.payment_status, 'unpaid') = 'paid' OR o.status <> 'pending'
     OR o.coupon_id IS NOT NULL OR o.total - o.shipping_fee < c.min_order THEN RETURN FALSE; END IF;
  d := LEAST(c.amount, o.total - o.shipping_fee);
  PERFORM set_config('kb.coupon', 'on', true);
  UPDATE orders SET coupon_id = p_coupon, discount = d, total = o.total - d WHERE id = p_order;
  PERFORM set_config('kb.coupon', 'off', true);
  UPDATE coupons SET used_at = now(), order_id = p_order WHERE id = p_coupon;
  RETURN TRUE;
END $$;

-- 4. Худалдагч мөнгөтэй холбоотой талбарыг шууд өөрчилж чадахгүй
CREATE OR REPLACE FUNCTION orders_lock_amounts() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT is_admin() THEN
    IF current_setting('kb.coupon', true) IS DISTINCT FROM 'on' AND (
          NEW.unit_price IS DISTINCT FROM OLD.unit_price OR NEW.total IS DISTINCT FROM OLD.total
       OR NEW.discount IS DISTINCT FROM OLD.discount OR NEW.quantity IS DISTINCT FROM OLD.quantity
       OR NEW.shipping_fee IS DISTINCT FROM OLD.shipping_fee OR NEW.coupon_id IS DISTINCT FROM OLD.coupon_id
       OR NEW.commission_pct IS DISTINCT FROM OLD.commission_pct OR NEW.qpay_pct IS DISTINCT FROM OLD.qpay_pct
       OR NEW.product_id IS DISTINCT FROM OLD.product_id OR NEW.buyer_id IS DISTINCT FROM OLD.buyer_id
       OR NEW.store_id IS DISTINCT FROM OLD.store_id) THEN
      RAISE EXCEPTION 'Захиалгын дүнг өөрчлөх боломжгүй';
    END IF;
    IF current_setting('kb.return', true) IS DISTINCT FROM 'on' AND NEW.return_status IS DISTINCT FROM OLD.return_status THEN
      RAISE EXCEPTION 'Буцаалтын төлөвийг шууд өөрчлөх боломжгүй';
    END IF;
  END IF;
  IF NEW.payment_status = 'paid' AND OLD.payment_status IS DISTINCT FROM 'paid' AND NEW.commission_pct IS NULL THEN
    SELECT commission_pct, qpay_pct INTO NEW.commission_pct, NEW.qpay_pct FROM store_rates WHERE store_id = NEW.store_id;
  END IF;
  IF NEW.status = 'delivered' AND OLD.status IS DISTINCT FROM 'delivered' THEN NEW.delivered_at := now(); END IF;
  RETURN NEW;
END $$;

-- 5. Цуцлах / буцаах хүсэлт
CREATE OR REPLACE FUNCTION request_return(p_order UUID, p_reason TEXT) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM set_config('kb.return', 'on', true);
  UPDATE orders SET return_status = 'requested', return_reason = left(btrim(p_reason), 500), return_at = now()
   WHERE id = p_order AND buyer_id = auth.uid() AND payment_status = 'paid' AND return_status IS NULL
     AND COALESCE(btrim(p_reason), '') <> ''
     AND (status IN ('confirmed', 'shipping') OR (status = 'delivered' AND COALESCE(delivered_at, now()) > now() - INTERVAL '7 days'));
  PERFORM set_config('kb.return', 'off', true);
  RETURN FOUND;
END $$;
CREATE OR REPLACE FUNCTION resolve_return(p_order UUID, p_action TEXT, p_note TEXT DEFAULT NULL) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o orders;
BEGIN
  SELECT * INTO o FROM orders WHERE id = p_order FOR UPDATE;
  IF NOT FOUND OR auth.uid() IS NULL OR NOT (is_admin() OR owns_store(o.store_id)) THEN RETURN FALSE; END IF;
  PERFORM set_config('kb.return', 'on', true);
  IF p_action IN ('approved', 'rejected') AND o.return_status = 'requested' THEN
    UPDATE orders SET return_status = p_action, return_note = left(NULLIF(btrim(p_note), ''), 500) WHERE id = p_order;
  ELSIF p_action = 'refunded' AND is_admin() AND o.payment_status = 'paid'
        AND (o.return_status = 'approved' OR (o.status = 'cancelled' AND o.return_status IS DISTINCT FROM 'refunded')) THEN
    UPDATE orders SET return_status = 'refunded', status = 'cancelled' WHERE id = p_order;   -- үлдэгдэл автоматаар буцна
  ELSE
    PERFORM set_config('kb.return', 'off', true); RETURN FALSE;
  END IF;
  PERFORM set_config('kb.return', 'off', true);
  RETURN TRUE;
END $$;
REVOKE EXECUTE ON FUNCTION request_return(UUID, TEXT) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION resolve_return(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT  EXECUTE ON FUNCTION request_return(UUID, TEXT) TO authenticated;
GRANT  EXECUTE ON FUNCTION resolve_return(UUID, TEXT, TEXT) TO authenticated;

-- 6. Дэлгүүрт шилжүүлсэн мөнгөний бүртгэл (админ бичнэ, худалдагч өөрийнхөө бүртгэлийг харна)
CREATE TABLE IF NOT EXISTS public.store_payouts (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id   UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  amount     BIGINT NOT NULL CHECK (amount > 0),
  paid_on    DATE NOT NULL DEFAULT CURRENT_DATE,
  note       TEXT CHECK (note IS NULL OR char_length(note) <= 200),
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS store_payouts_store_idx ON public.store_payouts (store_id, paid_on DESC);
ALTER TABLE public.store_payouts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "payouts_read"  ON public.store_payouts;
DROP POLICY IF EXISTS "payouts_admin" ON public.store_payouts;
CREATE POLICY "payouts_read"  ON public.store_payouts FOR SELECT USING (is_admin() OR owns_store(store_id));
CREATE POLICY "payouts_admin" ON public.store_payouts FOR ALL USING (is_admin()) WITH CHECK (is_admin());

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
