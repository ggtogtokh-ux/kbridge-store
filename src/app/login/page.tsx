'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import OpenOutside from '@/components/ui/OpenOutside';
import Logo from '@/components/ui/Logo';
import { useT } from '@/lib/tx';
import { fmtPrice } from '@/lib/catalog';
import { WELCOME_COUPON_AMOUNT } from '@/lib/coupons';

function LoginContent() {
  const x = useT();
  const L = x.login;
  const { user, loading, signInWithGoogle } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawFrom = searchParams.get('from') ?? '/account';
  const from = rawFrom.startsWith('/') && !rawFrom.startsWith('//') ? rawFrom : '/account'; // only our own pages
  const [emailSent, setEmailSent] = useState(false);
  const [email, setEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [authError, setAuthError] = useState(searchParams.get('error') ?? '');

  useEffect(() => {
    if (!loading && user) router.replace(from);
  }, [user, loading, router, from]);

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    setSending(true);
    setAuthError('');
    const { supabase } = await import('@/lib/auth');
    if (supabase) {
      // go through /auth/callback so the one-time code is exchanged for a session on the server
      const { error } = await supabase.auth.signInWithOtp({
        email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(from)}` },
      });
      if (error) {
        console.error('[magic link]', error.message);
        setAuthError(error.message);
        setSending(false);
        return;
      }
    }
    setSending(false);
    setEmailSent(true);
  }

  return (
    <main className="min-h-[80vh] flex items-start sm:items-center justify-center bg-ivory pt-8 pb-14 sm:pt-0">
      <div className="w-full max-w-sm px-6">
        <div className="flex justify-center mb-8 sm:mb-14 text-ink">
          <Logo size={32} />
        </div>

        <h1 className="display text-[32px] text-center mb-3">{L.title}</h1>
        <p className="text-sm text-stone text-center mb-5">
          {L.sub}
        </p>
        {authError && (
          <div className="mb-5 rounded-xl border border-live/40 bg-live/5 px-4 py-3 text-[13px] text-live break-words">
            ⚠ {authError}
          </div>
        )}
        <div className="mb-8 rounded-xl bg-[#FEE500] text-ink px-4 py-3 text-center text-[13.5px] font-semibold">
          🎁 {x.coupon.loginPromo(fmtPrice(WELCOME_COUPON_AMOUNT))}
        </div>

        <OpenOutside />
        <button
          onClick={signInWithGoogle}
          className="w-full flex items-center justify-center gap-3 border border-line hover:border-ink transition-colors px-6 text-sm font-medium"
          style={{ height: 52 }}
        >
          <svg width="18" height="18" viewBox="0 0 48 48">
            <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
            <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 15.1 18.9 12 24 12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z" />
            <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.4 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8H6.3C9.6 35.6 16.3 44 24 44z" />
            <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.2C40 36.1 44 30.6 44 24c0-1.3-.1-2.6-.4-3.9z" />
          </svg>
          {L.google}
        </button>

        <div className="relative my-8">
          <div className="border-t border-line" />
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ivory px-3 text-xs text-stone">{L.or}</span>
        </div>

        {emailSent ? (
          <div className="border border-line p-6 text-center space-y-2">
            <p className="text-sm font-medium">{L.sentTitle}</p>
            <p className="text-xs text-stone">{L.sentSub(email)}</p>
          </div>
        ) : (
          <form className="space-y-4" onSubmit={handleMagicLink}>
            <div>
              <label className="eyebrow block mb-2">{L.email}</label>
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="ta@example.com"
                className="w-full border border-line focus:border-ink outline-none px-4 h-12 text-sm bg-transparent transition-colors"
              />
            </div>
            <button type="submit" disabled={sending || !email} className="btn btn-ink w-full disabled:opacity-50">
              {sending ? L.sending : L.send}
            </button>
          </form>
        )}

        <p className="text-xs text-stone text-center mt-10 leading-relaxed">
          {L.termsA}{' '}
          <a href="/terms" className="underline underline-offset-4 hover:text-ink">{L.terms}</a>
          {' '}{L.and}{' '}
          <a href="/privacy" className="underline underline-offset-4 hover:text-ink">{L.privacy}</a>
          {L.termsB}
        </p>
      </div>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
