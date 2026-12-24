-- ════════════════════════════════════════════════════════════════
--  KBridge — Борлуулалт: дэлгүүр бүрийн шимтгэлийн хувь
--  Supabase → SQL Editor → бүтнээр нь Run (дахин ажиллуулахад аюулгүй)
-- ════════════════════════════════════════════════════════════════
CREATE TABLE IF NOT EXISTS public.store_rates (
  store_id       UUID PRIMARY KEY REFERENCES public.stores(id) ON DELETE CASCADE,
  commission_pct NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (commission_pct BETWEEN 0 AND 100),  -- KBridge-ийн шимтгэл
  qpay_pct       NUMERIC(5,2) NOT NULL DEFAULT 1 CHECK (qpay_pct BETWEEN 0 AND 100),        -- QPay-ийн шимтгэл
  updated_at     TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.store_rates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "rates_read"  ON public.store_rates;
DROP POLICY IF EXISTS "rates_admin" ON public.store_rates;
-- Худалдагч өөрийн хувийг ХАРНА, зөвхөн админ ӨӨРЧИЛНӨ
CREATE POLICY "rates_read"  ON public.store_rates FOR SELECT USING (is_admin() OR owns_store(store_id));
CREATE POLICY "rates_admin" ON public.store_rates FOR ALL USING (is_admin()) WITH CHECK (is_admin());

NOTIFY pgrst, 'reload schema';
SELECT 'ДУУСЛАА ✓' AS result;
