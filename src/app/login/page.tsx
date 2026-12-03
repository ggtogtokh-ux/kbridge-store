'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import Logo from '@/components/ui/Logo';

export default function LoginPage() {
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) router.replace('/account');
  }, [user, loading, router]);

  return (
    <main className="min-h-screen flex items-center justify-center bg-ivory pt-[var(--nav-h)]">
      <div className="w-full max-w-sm px-6">
        {/* Logo */}
        <div className="flex justify-center mb-14 text-ink">
          <Logo size={32} />
        </div>

        <h1 className="display text-[32px] text-center mb-3">Нэвтрэх</h1>
        <p className="text-sm text-stone text-center mb-10">
          Лайв үнэ, захиалгын түүх болон дуртай бараануудаа хадгалах
        </p>

        {/* Google */}
        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-3 border border-line hover:border-ink transition-colors h-13 px-6 text-sm font-medium"
          style={{ height: 52 }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 15.1 18.9 12 24 12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.4 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8H6.3C9.6 35.6 16.3 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.2C40 36.1 44 30.6 44 24c0-1.3-.1-2.6-.4-3.9z" />
          </svg>
          Google-ээр нэвтрэх
        </button>

        <div className="relative my-8">
          <div className="border-t border-line" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ivory px-3 text-xs text-stone">эсвэл</span>
        </div>

        {/* Email (UI only — wired to Supabase Magic Link later) */}
        <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
          <div>
            <label className="eyebrow block mb-2">И-мэйл</label>
            <input
              type="email"
              placeholder="ta@example.com"
              className="w-full border border-line focus:border-ink outline-none px-4 h-12 text-sm bg-transparent transition-colors"
            />
          </div>
          <button type="submit" className="btn btn-ink w-full">
            Magic Link илгээх
          </button>
        </form>

        <p className="text-xs text-stone text-center mt-10 leading-relaxed">
          Нэвтрэснээр{' '}
          <a href="#" className="underline underline-offset-4">Үйлчилгээний нөхцөл</a>
          {' '}болон{' '}
          <a href="#" className="underline underline-offset-4">Нууцлалын бодлого</a>
          -г зөвшөөрч байна.
        </p>
      </div>
    </main>
  );
}
