-- ════════════════════════════════════════════════════════════════
--  KBridge — Шинэ хэрэглэгчийн бүртгэлийг найдвартай болгох
--  Profile / купон үүсгэхэд алдаа гарсан ч нэвтрэлтийг ХЭЗЭЭ Ч хаахгүй
-- ════════════════════════════════════════════════════════════════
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

-- Role хамгаалалт: шинэ бүртгэлийн INSERT-ийг хэзээ ч алдаа гаргахгүй
CREATE OR REPLACE FUNCTION protect_profile_role() RETURNS TRIGGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF auth.uid() IS NOT NULL AND auth.uid() = NEW.id AND NEW.role <> 'buyer' THEN
      NEW.role := 'buyer';               -- хэрэглэгч өөрөө өөрийгөө seller/admin болгож чадахгүй
    END IF;
  ELSIF NEW.role IS DISTINCT FROM OLD.role
        AND auth.uid() IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin') THEN
    RAISE EXCEPTION 'Only admins can change roles';
  END IF;
  RETURN NEW;
END $$;

-- Профайл үүсээгүй үлдсэн хэрэглэгчдийг нөхөх
INSERT INTO public.profiles (id, email, name, role)
SELECT u.id, COALESCE(u.email, u.id::text || '@no-email'),
       COALESCE(u.raw_user_meta_data->>'full_name', split_part(COALESCE(u.email, ''), '@', 1)), 'buyer'
FROM auth.users u
LEFT JOIN public.profiles p ON p.id = u.id
WHERE p.id IS NULL
ON CONFLICT DO NOTHING;

NOTIFY pgrst, 'reload schema';
