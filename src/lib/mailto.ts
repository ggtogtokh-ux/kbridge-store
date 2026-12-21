/** Opens the visitor's own email app with a message to us, already filled in. */
export const CONTACT_EMAIL = 'info@k-bridge.app';

export function openMail(subject: string, lines: [string, string | null | undefined][], extra?: string) {
  const body = [
    ...lines.filter(([, v]) => v && String(v).trim()).map(([k, v]) => `${k}: ${v}`),
    ...(extra ? ['', extra] : []),
  ].join('\n');
  const href = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body.slice(0, 1800))}`;
  window.location.href = href;
}
