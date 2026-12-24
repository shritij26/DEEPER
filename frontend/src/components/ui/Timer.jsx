'use client';

export default function Timer({ remainingSec, totalSec = 25, size = 76 }) {
  const safeTotal = Math.max(1, totalSec);
  const safeRemaining = Math.max(0, Math.min(safeTotal, remainingSec));
  const progress = safeRemaining / safeTotal;
  const strokeWidth = 4;
  const radius = (size - strokeWidth * 2) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);
  const isUrgent = safeRemaining <= 6;
  const strokeColor = isUrgent ? '#fb7141' : '#f7c948';

  return (
    <div
      className="relative inline-flex items-center justify-center select-none"
      style={{ width: size, height: size }}
      aria-label={`${Math.ceil(safeRemaining)} seconds remaining`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="#0d121e"
          stroke="rgba(247,201,72,0.2)"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 120ms linear' }}
        />
      </svg>
      <span
        className={`absolute font-silk text-lg tabular-nums ${
          isUrgent ? 'text-[#fb7141]' : 'text-sunGold'
        }`}
      >
        {Math.ceil(safeRemaining)}
      </span>
    </div>
  );
}
