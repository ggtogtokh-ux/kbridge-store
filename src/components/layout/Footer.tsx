'use client';

import Link from 'next/link';
import { Mail } from 'lucide-react';
import { InstagramIcon, FacebookIcon, FACEBOOK_URL, INSTAGRAM_URL } from '@/components/ui/SocialIcons';
import { useI18n } from '@/lib/i18n';
import { useT } from '@/lib/tx';
import Logo from '@/components/ui/Logo';

/**
 * Compact, clean footer. Shopping / live / cart / profile live in the top & bottom
 * navigation, so the footer only holds help, company and legal links + contact.
 */
export default function Footer() {
  const { d } = useI18n();
  const f = d.footer;
  const x = useT();

  const groups: { title: string; links: [string, string][] }[] = [
    { title: f.help, links: [[f.orderStatus, '/track'], [f.shippingReturns, '/shipping'], [f.contact, '/contact']] },
    { title: 'KBridge', links: [[f.brands, '/brands'], [x.apply.become, '/seller/apply'], [f.terms, '/terms'], [f.privacy, '/privacy']] },
  ];

  return (
    <footer className="bg-paper border-t border-line">
      <div className="max-w-[1200px] mx-auto px-5 md:px-8 py-10 md:py-14">
        <div className="grid gap-8 md:grid-cols-[1.3fr_1fr_1fr]">
          {/* brand + contact */}
          <div>
            <Logo size={22} />
            <p className="text-[13px] text-stone mt-3 leading-relaxed max-w-xs">{f.tagline}</p>
            <div className="flex flex-wrap items-center gap-2 mt-4">
              <a href="mailto:info@k-bridge.app" className="h-9 pl-2.5 pr-3 rounded-full bg-sand text-[12.5px] flex items-center gap-1.5 hover:bg-line transition-colors">
                <Mail size={14} /> info@k-bridge.app
              </a>
              <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" aria-label="Instagram" title="Instagram"
                className="w-9 h-9 rounded-full bg-sand flex items-center justify-center text-[#E1306C] hover:bg-line transition-colors">
                <InstagramIcon size={17} />
              </a>
              <a href={FACEBOOK_URL} target="_blank" rel="noopener noreferrer" aria-label="Facebook" title="Facebook"
                className="w-9 h-9 rounded-full bg-sand flex items-center justify-center text-[#1877F2] hover:bg-line transition-colors">
                <FacebookIcon size={18} />
              </a>
            </div>
          </div>

          {/* links: two tidy columns side by side, also on phones */}
          <div className="grid grid-cols-2 gap-6 md:contents">
            {groups.map((g) => (
              <div key={g.title}>
                <p className="text-[11px] font-semibold tracking-[0.15em] uppercase text-stone mb-3">{g.title}</p>
                <ul className="space-y-2.5">
                  {g.links.map(([label, href]) => (
                    <li key={href}>
                      <Link href={href} className="text-[13.5px] text-ink/80 hover:text-ink transition-colors">{label}</Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-line flex flex-col sm:flex-row gap-1 sm:justify-between text-[11.5px] text-mute">
          <span>© {new Date().getFullYear()} KBridge.Store</span>
          <span>Mongolia · Korea</span>
        </div>
      </div>
    </footer>
  );
}
