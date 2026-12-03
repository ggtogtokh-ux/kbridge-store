'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import Logo from '@/components/ui/Logo';

type Props = { open: boolean; onClose: () => void };

export default function LoginModal({ open, onClose }: Props) {
  const { signInWithGoogle } = useAuth();
  const { lang } = useI18n();
  const [sent, setSent] = useState(false);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) setSent(false);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [open, onClose]);

  if (!open) return null;

  const t = {
    mn: {
      title: 'Нэвтрэх',
      sub: 'Лайв үнэ, захиалгын түүх болон хадгалсан бараанд хандах',
      google: 'Google-ээр нэвтрэх',
      or: 'эсвэл',
      emailLabel: 'И-мэйл',
      emailPlaceholder: 'ta@example.com',
      send: 'Magic Link илгээх',
      sent: 'И-мэйл илгээлээ! Шуудан хайрцгаа шалгаарай.',
      terms: 'Нэвтрэснээр',
      termsLink: 'Үйлчилгээний нөхцөл',
      and: 'болон',
      privacyLink: 'Нууцлалын бодлого',
      agree: '-г зөвшөөрч байна.',
    },
    ko: {
      title: '로그인',
      sub: '라이브 특가, 주문 내역 및 저장한 상품을 확인하세요',
      google: 'Google로 로그인',
      or: '또는',
      emailLabel: '이메일',
      emailPlaceholder: 'you@example.com',
      send: '매직 링크 보내기',
      sent: '이메일을 보냈습니다! 받은 편지함을 확인하세요.',
      terms: '로그인하면',
      termsLink: '이용약관',
      and: '및',
      privacyLink: '개인정보처리방침',
      agree: '에 동의하게 됩니다.',
    },
    en: {
      title: 'Sign in',
      sub: 'Access live prices, order history and saved items',
      google: 'Continue with Google',
      or: 'or',
      emailLabel: 'Email',
      emailPlaceholder: 'you@example.com',
      send: 'Send magic link',
      sent: 'Email sent! Check your inbox.',
      terms: 'By signing in you agree to our',
      termsLink: 'Terms of service',
      and: 'and',
      privacyLink: 'Privacy policy',
      agree: '.',
    },
  }[lang];

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm"
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div className="bg-ivory w-full max-w-sm relative animate-[fade-up_.3s_ease_both]">
        {/* close */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-stone hover:text-ink transition-colors"
          aria-label="Хаах"
        >
          <X size={18} strokeWidth={1.25} />
        </button>

        <div className="px-8 pt-10 pb-8">
          {/* logo */}
          <div className="flex justify-center mb-8 text-ink">
            <Logo size={24} />
          </div>

          <h2 className="display text-[26px] text-center mb-2">{t.title}</h2>
          <p className="text-xs text-stone text-center mb-8 leading-relaxed" style={{ fontSize: lang === 'ko' ? 13 : undefined }}>
            {t.sub}
          </p>

          {/* Google button */}
          <button
            onClick={async () => { await signInWithGoogle(); onClose(); }}
            className="w-full flex items-center justify-center gap-3 border border-line hover:border-ink transition-colors px-6 text-stone hover:text-ink"
            style={{ height: 48, fontSize: lang === 'ko' ? 14 : 12 }}
          >
            <svg width="17" height="17" viewBox="0 0 48 48" className="shrink-0">
              <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.6-.4-3.9z" />
              <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.6 15.1 18.9 12 24 12c3.1 0 5.8 1.1 7.9 2.9l5.7-5.7C34.1 6.6 29.3 4 24 4 16.3 4 9.7 8.4 6.3 14.7z" />
              <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.4 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8H6.3C9.6 35.6 16.3 44 24 44z" />
              <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.1-4 5.5l6.2 5.2C40 36.1 44 30.6 44 24c0-1.3-.1-2.6-.4-3.9z" />
            </svg>
            {t.google}
          </button>

          {/* divider */}
          <div className="relative my-6">
            <div className="border-t border-line" />
            <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-ivory px-3 text-stone"
              style={{ fontSize: lang === 'ko' ? 12 : 10 }}>
              {t.or}
            </span>
          </div>

          {/* Magic link */}
          {sent ? (
            <div className="border border-line p-4 text-center">
              <p className="text-sm text-stone leading-relaxed" style={{ fontSize: lang === 'ko' ? 13 : undefined }}>
                {t.sent}
              </p>
            </div>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => { e.preventDefault(); setSent(true); }}
            >
              <div>
                <label className="eyebrow block mb-1.5" style={{ fontSize: lang === 'ko' ? 12 : undefined }}>
                  {t.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  placeholder={t.emailPlaceholder}
                  className="w-full border border-line focus:border-ink outline-none px-4 h-11 bg-transparent transition-colors"
                  style={{ fontSize: lang === 'ko' ? 14 : 13 }}
                />
              </div>
              <button type="submit" className="btn btn-ink w-full h-11"
                style={{ fontSize: lang === 'ko' ? 14 : undefined }}>
                {t.send}
              </button>
            </form>
          )}

          {/* Terms */}
          <p className="text-center mt-6 leading-relaxed text-stone"
            style={{ fontSize: lang === 'ko' ? 11 : 10 }}>
            {t.terms}{' '}
            <a href="#" className="underline underline-offset-4 hover:text-ink transition-colors">{t.termsLink}</a>
            {' '}{t.and}{' '}
            <a href="#" className="underline underline-offset-4 hover:text-ink transition-colors">{t.privacyLink}</a>
            {t.agree}
          </p>
        </div>
      </div>
    </div>
  );
}
