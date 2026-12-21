-- ════════════════════════════════════════════════════════════════
--  KBridge — QPay засвар (аюулгүй байдал + олон бараатай сагс + төлбөрийн төлөв)
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════

-- Хүснэгт (өмнө үүсгээгүй бол)
CREATE TABLE IF NOT EXISTS qpay_invoices (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_no   TEXT UNIQUE NOT NULL,
  invoice_id  TEXT NOT NULL,
  order_id    UUID REFERENCES orders(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES auth.users(id),
  amount      NUMERIC NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending',
  created_at  TIMESTAMPTZ DEFAULT now(),
  paid_at     TIMESTAMPTZ
);
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS order_ids UUID[];
ALTER TABLE qpay_invoices ADD COLUMN IF NOT EXISTS paid_at   TIMESTAMPTZ;

-- 🔒 Хэн ч invoice-ийг "paid" болгож чаддаг байсан policy-г хаана.
--    (Сервер service role-оор бичдэг тул эдгээр хэрэггүй)
ALTER TABLE qpay_invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service insert" ON qpay_invoices;
DROP POLICY IF EXISTS "service update" ON qpay_invoices;
DROP POLICY IF EXISTS "owner read"     ON qpay_invoices;
CREATE POLICY "owner read" ON qpay_invoices FOR SELECT USING (user_id = auth.uid());

-- Захиалгын төлбөрийн төлөв (status-ийн CHECK-ийг эвдэхгүйн тулд тусдаа багана)
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS paid_at        TIMESTAMPTZ;

-- Худалдан авагч өөрийн захиалгын төлбөрийн төлөвийг өөрөө өөрчилж чадахгүй
CREATE OR REPLACE FUNCTION protect_order_payment() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN                 -- service role (auth.uid() NULL) зөвшөөрнө
    IF TG_OP = 'INSERT' THEN
      NEW.payment_status := 'unpaid';
      NEW.paid_at := NULL;
    ELSIF (NEW.payment_status IS DISTINCT FROM OLD.payment_status OR NEW.paid_at IS DISTINCT FROM OLD.paid_at)
          AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
      RAISE EXCEPTION 'payment status is set by the payment system';
    END IF;
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_protect_order_payment ON orders;
CREATE TRIGGER trg_protect_order_payment BEFORE INSERT OR UPDATE ON orders
  FOR EACH ROW EXECUTE FUNCTION protect_order_payment();

NOTIFY pgrst, 'reload schema';
