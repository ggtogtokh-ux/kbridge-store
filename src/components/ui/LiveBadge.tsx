export default function LiveBadge({ size = 'md', label = 'Live' }: { size?: 'sm' | 'md'; label?: string }) {
  const s = size === 'sm' ? 'text-[9px] px-2 py-[3px] gap-1.5' : 'text-[10px] px-2.5 py-1 gap-2';
  return (
    <span className={`inline-flex items-center ${s} bg-live text-white keep-track tracking-[0.2em] uppercase font-medium`}>
      <span className="live-dot w-1.5 h-1.5 rounded-full bg-white" />
      {label}
    </span>
  );
}
