'use client';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="mn">
      <body style={{ fontFamily: 'system-ui, sans-serif', minHeight: '100vh', margin: 0, display: 'grid', placeItems: 'center', background: '#f6f3ee', color: '#161513', textAlign: 'center', padding: 24 }}>
        <div>
          <p style={{ fontSize: 20, fontWeight: 700 }}>Алдаа гарлаа · 오류가 발생했습니다 · Something went wrong</p>
          <button onClick={reset} style={{ marginTop: 20, height: 48, padding: '0 28px', borderRadius: 24, border: 0, background: '#161513', color: '#f6f3ee', fontSize: 15 }}>↻ Дахин оролдох</button>
        </div>
      </body>
    </html>
  );
}
