interface MeterBarProps {
  db: number; // -60 to 0+ dBFS
  orientation?: 'vertical' | 'horizontal';
  heightClass?: string;
  widthClass?: string;
  showValue?: boolean;
  label?: string;
  invertedGainReduction?: boolean;
}

export function MeterBar({
  db,
  orientation = 'vertical',
  heightClass = 'h-16',
  widthClass = 'w-2',
  showValue = false,
  label,
  invertedGainReduction = false,
}: MeterBarProps) {
  // Normalize -60..0 dB to 0..100%
  const pct = invertedGainReduction
    ? Math.min(100, Math.max(0, (Math.abs(db) / 20) * 100))
    : Math.min(100, Math.max(0, ((db + 60) / 60) * 100));

  const barColor = invertedGainReduction
    ? 'bg-[#F59E0B]'
    : db > -1.5
      ? 'bg-[#EF4444]'
      : db > -10
        ? 'bg-[#F59E0B]'
        : 'bg-[#10B981]';

  if (orientation === 'horizontal') {
    return (
      <div className="flex items-center gap-2">
        {label && <span className="text-[11px] font-mono text-[#8B95A5] shrink-0">{label}</span>}
        <div className="relative h-2 flex-1 overflow-hidden rounded-xs bg-[#0A0B0E] border border-[#262B36]">
          <div
            className={`h-full transition-[width] duration-75 ${barColor}`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {showValue && (
          <span className="w-14 text-right text-[11px] font-mono text-[#C8D0DC] tabular-nums">
            {invertedGainReduction ? `-${Math.abs(db).toFixed(1)}` : db <= -59 ? '-∞' : db.toFixed(1)} dB
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <div
        className={`relative overflow-hidden rounded-xs bg-[#0A0B0E] border border-[#262B36] ${heightClass} ${widthClass}`}
      >
        <div
          className={`absolute left-0 right-0 transition-[height] duration-75 ${barColor} ${
            invertedGainReduction ? 'top-0' : 'bottom-0'
          }`}
          style={{ height: `${pct}%` }}
        />
      </div>
      {showValue && (
        <span className="text-[10px] font-mono text-[#8B95A5] tabular-nums">
          {db <= -59 ? '-∞' : Math.round(db)}
        </span>
      )}
    </div>
  );
}
