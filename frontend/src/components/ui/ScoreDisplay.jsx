import { getLayerTier, pointsToDivePoints, pointsToMeters } from '@/lib/undergroundTiers';
import PixelRelic from '@/components/PixelRelic';

export function getTierMeta(rarity = 0, isValid = true, isSkipped = false) {
  const layer = getLayerTier(rarity, isValid, isSkipped);
  return { ...layer, label: layer.shortName };
}

export default function ScoreDisplay({
  rarity = 0,
  points = 0,
  isValid = true,
  isSkipped = false,
  compact = false,
}) {
  const layer = getLayerTier(rarity, isValid, isSkipped);
  const pts = pointsToDivePoints(points);
  const m = pointsToMeters(points);

  if (compact) {
    return (
      <div className="flex items-center gap-2">
        <PixelRelic type={layer.icon} color={layer.color} size={16} />
        <span className="font-mono text-[10px] font-bold uppercase" style={{ color: layer.color }}>
          {layer.shortName}
        </span>
        <span className="font-mono text-xs text-white tabular-nums">-{m}m</span>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <span
          className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.12em] px-2.5 py-1 border"
          style={{ color: layer.color, backgroundColor: layer.bg, borderColor: layer.border }}
        >
          <PixelRelic type={layer.icon} color={layer.color} size={15} />
          {layer.name}
        </span>
        <span className="font-mono text-sm text-white tabular-nums">
          +{pts} PTS <span className="text-sunGold text-xs">(-{m}m)</span>
        </span>
      </div>
      <div className="h-2 w-full bg-[#0d121d] border border-white/10 overflow-hidden">
        <div
          className="h-full transition-all duration-700"
          style={{
            width: `${isValid && !isSkipped ? Math.max(6, Math.min(100, Number(rarity) || 0)) : 0}%`,
            backgroundColor: layer.color,
          }}
        />
      </div>
      <p className="font-mono text-[11px] text-dusk">{layer.tagline}</p>
    </div>
  );
}
