'use client';

import { motion } from 'framer-motion';
import { getSpaceTier, pointsToLightYears } from '@/lib/spaceTiers';

/**
 * Animated SVG Descent Curve — visualizes the 7-round trajectory descending into deep space.
 * Inspired by Krillion's dive curve, reimagined as an orbital descent telemetry graph.
 */
export default function DescentCurve({ rounds = [] }) {
  if (!rounds.length) return null;

  const width = 640;
  const height = 220;
  const padX = 44;
  const padTop = 28;
  const padBottom = 38;
  const chartW = width - padX * 2;
  const chartH = height - padTop - padBottom;
  const maxRoundLy = 1000;

  const points = rounds.map((r, i) => {
    const ly = pointsToLightYears(r.pointsEarned || 0);
    const tier = getSpaceTier(r.rarityScore, r.isValid, r.isSkipped);
    const x = padX + (rounds.length === 1 ? chartW / 2 : (i / (rounds.length - 1)) * chartW);
    // Deeper = lower on Y axis (visually diving deeper into space!)
    const y = padTop + (ly / maxRoundLy) * chartH;
    return { x, y, ly, tier, roundNumber: r.roundNumber, answer: r.rawAnswer || 'Skip' };
  });

  const linePath = points
    .map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`))
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${padTop} L ${points[0].x} ${padTop} Z`;

  return (
    <div className="panel-surface rounded-2xl p-5 sm:p-6 space-y-3">
      <div className="flex items-center justify-between gap-4">
        <p className="font-mono text-[11px] tracking-[0.2em] uppercase text-pulsar">
          Descent Trajectory
        </p>
        <p className="font-mono text-[11px] text-dusk">Deeper = Rarer Signal</p>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {/* Horizontal depth gridlines */}
        {[0, 250, 500, 750, 1000].map((val) => {
          const y = padTop + (val / maxRoundLy) * chartH;
          return (
            <g key={val}>
              <line
                x1={padX}
                y1={y}
                x2={width - padX}
                y2={y}
                stroke="rgba(167,139,250,0.12)"
                strokeDasharray="4 6"
              />
              <text
                x={padX - 10}
                y={y + 3}
                textAnchor="end"
                className="fill-[#6b6884] font-mono text-[10px]"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Shaded descent region */}
        <motion.path
          d={areaPath}
          fill="url(#descentFill)"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.7 }}
        />

        {/* Animated trajectory path */}
        <motion.path
          d={linePath}
          fill="none"
          stroke="url(#descentStroke)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.0, ease: 'easeInOut' }}
        />

        {/* Round nodes */}
        {points.map((p, i) => (
          <motion.g
            key={p.roundNumber}
            initial={{ scale: 0, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.15 + i * 0.1, type: 'spring', stiffness: 200 }}
          >
            <circle cx={p.x} cy={p.y} r="9" fill={p.tier.color} fillOpacity="0.22" />
            <circle cx={p.x} cy={p.y} r="4.8" fill={p.tier.color} stroke="#04040a" strokeWidth="1.5" />
            <text
              x={p.x}
              y={height - 12}
              textAnchor="middle"
              className="fill-[#a3a0b8] font-mono text-[10px]"
            >
              R{p.roundNumber}
            </text>
            <text
              x={p.x}
              y={p.y > height - 56 ? p.y - 12 : p.y + 18}
              textAnchor="middle"
              fill={p.tier.color}
              className="font-mono text-[9px] font-medium"
            >
              {p.ly}ly
            </text>
          </motion.g>
        ))}

        <defs>
          <linearGradient id="descentStroke" x1="0" y1="0" x2="1" y2="0">
            <stop stopColor="#60a5fa" />
            <stop offset="0.5" stopColor="#a78bfa" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
          <linearGradient id="descentFill" x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="rgba(124,58,237,0.04)" />
            <stop offset="1" stopColor="rgba(34,211,238,0.2)" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

