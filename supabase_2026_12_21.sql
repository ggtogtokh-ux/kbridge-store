-- ════════════════════════════════════════════════════════════════
--  KBridge — 2026-12-21 шинэчлэл
--  Лайвын хуваарь + сануулга, push мэдэгдэл, хүргэлтийн дугаар, барааны үнэлгээ
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════

-- 1. Лайвын хуваарь (худалдагч урьдчилан зарлана)
CREATE TABLE IF NOT EXISTS public.live_schedules (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  store_id   UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  title      TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
  starts_at  TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS live_schedules_starts_idx ON public.live_schedules (starts_at);
ALTER TABLE public.live_schedules ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "sched_read"  ON public.live_schedules;
DROP POLICY IF EXISTS "sched_write" ON public.live_schedules;
CREATE POLICY "sched_read"  ON public.live_schedules FOR SELECT USING (true);
CREATE POLICY "sched_write" ON public.live_schedules FOR ALL
  USING (is_admin() OR owns_store(store_id)) WITH CHECK (is_admin() OR owns_store(store_id));

-- 2. "Сануулах" — хэрэглэгч зарласан лайвд бүртгүүлнэ
CREATE TABLE IF NOT EXISTS public.live_reminders (
  schedule_id UUID NOT NULL REFERENCES public.live_schedules(id) ON DELETE CASCADE,
  user_id     UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT now(),
  PRIMARY KEY (schedule_id, user_id)
);
ALTER TABLE public.live_reminders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rem_own" ON public.live_reminders;
CREATE POLICY "rem_own" ON public.live_reminders FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Хэдэн хүн сануулга авсныг хүн бүр харж болно (нэр харагдахгүй)
CREATE OR REPLACE FUNCTION reminder_counts(ids UUID[]) RETURNS TABLE(schedule_id UUID, n BIGINT)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT schedule_id, count(*) FROM live_reminders WHERE schedule_id = ANY(ids) GROUP BY schedule_id
$$;
GRANT EXECUTE ON FUNCTION reminder_counts(UUID[]) TO anon, authenticated;

-- 3. Утас / компьютерт push мэдэгдэл илгээх бүртгэл
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint   TEXT PRIMARY KEY,
  user_id    UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh     TEXT NOT NULL,
  auth       TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "push_own" ON public.push_subscriptions;
CREATE POLICY "push_own" ON public.push_subscriptions FOR ALL
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- 4. Хүргэлт: хүргэлтийн компани, дугаар, илгээсэн огноо
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS carrier         TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS tracking_number TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipped_at      TIMESTAMPTZ;

-- 5. Барааны үнэлгээ — зөвхөн тухайн барааг худалдаж авсан хүн бичнэ
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id   UUID UNIQUE REFERENCES public.orders(id) ON DELETE SET NULL,
  user_id    UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name  TEXT,
  rating     INT  NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body       TEXT CHECK (body IS NULL OR char_length(body) <= 1000),
  photo_url  TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS product_reviews_product_idx ON public.product_reviews (product_id, created_at DESC);
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rev_read"   ON public.product_reviews;
DROP POLICY IF EXISTS "rev_insert" ON public.product_reviews;
DROP POLICY IF EXISTS "rev_delete" ON public.product_reviews;
CREATE POLICY "rev_read" ON public.product_reviews FOR SELECT USING (true);
CREATE POLICY "rev_insert" ON public.product_reviews FOR INSERT WITH CHECK (
  user_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.orders o
    WHERE o.id = order_id AND o.buyer_id = auth.uid()
      AND o.product_id::text = product_reviews.product_id::text
      AND (o.payment_status = 'paid' OR o.status IN ('shipping', 'delivered'))
  )
);
CREATE POLICY "rev_delete" ON public.product_reviews FOR DELETE USING (user_id = auth.uid() OR is_admin());
