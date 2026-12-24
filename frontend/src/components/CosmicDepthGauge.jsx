'use client';

import { motion } from 'framer-motion';
import { DEPTH_ZONES, getZoneForDepth } from '@/lib/spaceTiers';
import SpaceProbe from './SpaceProbe';

/**
 * Vertical Cosmic Depth Gauge (space counterpart to Krillion's submarine ocean gauge).
 * Glides the probe deeper from 0 ly -> 7,000 ly as points accumulate.
 */
export default function CosmicDepthGauge({ depthLy = 0, maxDepthLy = 7000, compact = false }) {
  const safeDepth = Math.max(0, Math.min(maxDepthLy, depthLy));
  const pct = (safeDepth / maxDepthLy) * 100;
  const activeZone = getZoneForDepth(safeDepth);

  return (
    <div
      className={`panel-surface rounded-2xl flex flex-col items-center gap-3 ${
        compact ? 'px-3 py-4 w-20' : 'px-4 py-5 w-28'
      }`}
    >
      <div className="text-center">
        <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-mutedSpace">Depth</p>
        <p className="font-mono text-sm font-semibold tabular-nums" style={{ color: activeZone.color }}>
          {safeDepth.toLocaleString()}
          <span className="text-[10px] text-dusk ml-0.5">ly</span>
        </p>
      </div>

      {/* Track */}
      <div className="relative h-64 w-2 rounded-full bg-white/[0.06] overflow-visible my-2">
        {/* Colored descent trail */}
        <motion.div
          className="w-full rounded-full"
          initial={{ height: 0 }}
          animate={{ height: `${Math.max(4, pct)}%` }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
          style={{
            background: 'linear-gradient(180deg, #60a5fa 0%, #a78bfa 45%, #22d3ee 82%, #fde047 100%)',
            boxShadow: `0 0 14px ${activeZone.color}66`,
          }}
        />

        {/* Sector tick marks */}
        {DEPTH_ZONES.map((z) => {
          const topPct = (z.depth / maxDepthLy) * 100;
          const reached = safeDepth >= z.depth;
          return (
            <div
              key={z.name}
              className="absolute left-3.5 -translate-y-1/2 flex items-center gap-1.5 whitespace-nowrap"
              style={{ top: `${topPct}%` }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full shrink-0 transition"
                style={{
                  backgroundColor: reached ? z.color : 'rgba(148,163,184,0.28)',
                  boxShadow: reached ? `0 0 8px ${z.color}` : 'none',
                }}
              />
              {!compact && (
                <span className={`font-mono text-[8px] ${reached ? 'text-starlight' : 'text-mutedSpace/70'}`}>
                  {z.depth === 0 ? '0' : `${z.depth / 1000}k`}
                </span>
              )}
            </div>
          );
        })}

        {/* Moving Space Probe */}
        <motion.div
          className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          initial={{ top: '0%' }}
          animate={{ top: `${pct}%` }}
          transition={{ type: 'spring', stiffness: 80, damping: 16 }}
        >
          <SpaceProbe size={compact ? 34 : 42} accentColor={activeZone.color} diving={pct > 2} />
        </motion.div>
      </div>

      <p className="font-display text-[10px] text-center leading-tight text-starlight">
        {activeZone.name}
      </p>
    </div>
  );
}

