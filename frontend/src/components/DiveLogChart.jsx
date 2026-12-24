'use client';

import { motion } from 'framer-motion';
import PixelRelic from './PixelRelic';
import { BEARING_BRACKETS, getLayerTier, pointsToDivePoints } from '@/lib/undergroundTiers';

/**
 * Results visualization for Underground Expedition:
 *   1. Smooth cyan/gold Bell Curve with amber "YOU" marker & percentile
 *   2. Vertical Shaft Drop Log plumb-line chart with pixel relics
 *   3. "THE BEARING" underground layer table
 */
export default function DiveLogChart({ divePoints = 0, rounds = [], percentile = 62 }) {
  const bellW = 540;
  const bellH = 120;
  const maxPts = 700;
  const mu = 330;
  const sigma = 120;
  const gauss = (x) => Math.exp(-0.5 * ((x - mu) / sigma) ** 2);

  const curvePts = [];
  for (let p = 0; p <= maxPts; p += 10) {
    const x = (p / maxPts) * bellW;
    const y = bellH - 12 - gauss(p) * (bellH - 26);
    curvePts.push(`${p === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  const bellPath = curvePts.join(' ');
  const userClamped = Math.max(0, Math.min(maxPts, divePoints));
  const userX = (userClamped / maxPts) * bellW;
  const userY = bellH - 12 - gauss(userClamped) * (bellH - 26);

  const logW = 560;
  const logH = 220;
  const padX = 46;
  const padTop = 22;
  const padBot = 36;
  const chartW = logW - padX * 2;
  const chartH = logH - padTop - padBot;

  return (
    <div className="space-y-8">
      {/* Bell Curve */}
      <div className="space-y-2 text-center">
        <svg viewBox={`0 0 ${bellW} ${bellH + 22}`} className="w-full max-w-lg mx-auto overflow-visible">
          <line
            x1="0"
            y1={bellH - 12}
            x2={bellW}
            y2={bellH - 12}
            stroke="rgba(247,201,72,0.38)"
            strokeWidth="1.5"
          />
          <motion.path
            d={bellPath}
            fill="none"
            stroke="#4be1f2"
            strokeWidth="3"
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.9, ease: 'easeInOut' }}
          />
          <motion.line
            x1={userX}
            y1={bellH - 12}
            x2={userX}
            y2={userY}
            stroke="#f7c948"
            strokeWidth="2.5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.6 }}
          />
          <motion.circle
            cx={userX}
            cy={userY}
            r="5"
            fill="#f7c948"
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.65, type: 'spring' }}
          />
          <text
            x={userX}
            y={bellH + 14}
            textAnchor="middle"
            className="fill-[#f7c948] font-mono text-[11px] font-bold"
          >
            YOU
          </text>
          {[0, 100, 200, 300, 400, 500, 600, 700].map((v) => (
            <text
              key={v}
              x={(v / maxPts) * bellW}
              y={bellH + 2}
              textAnchor="middle"
              className="fill-[#8ea3b8] font-mono text-[9px]"
            >
              {v}
            </text>
          ))}
        </svg>
        <p className="font-mono text-xs tracking-[0.18em] uppercase text-sunGold pt-1">
          Deeper than {percentile}% of today&apos;s explorers
        </p>
      </div>

      {/* Vertical Plumb-Line Shaft Log */}
      <div className="pixel-panel p-5 sm:p-7 space-y-3">
        <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.18em] uppercase">
          <span className="text-starlight">Descent Log &middot; Deeper = Rarer</span>
          <span className="text-sunGold">0m &rarr; -100m</span>
        </div>

        <svg viewBox={`0 0 ${logW} ${logH}`} className="w-full h-auto overflow-visible">
          {[0, 25, 50, 75, 100].map((m) => {
            const y = padTop + (m / 100) * chartH;
            return (
              <g key={m}>
                <line
                  x1={padX}
                  y1={y}
                  x2={logW - padX}
                  y2={y}
                  stroke="rgba(180,198,220,0.14)"
                  strokeDasharray="3 6"
                />
                <text
                  x={padX - 10}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#7c8fa6] font-mono text-[10px]"
                >
                  {m === 0 ? '0m' : `-${m}m`}
                </text>
              </g>
            );
          })}

          {rounds.map((r, i) => {
            const layer = getLayerTier(r.rarityScore, r.isValid, r.isSkipped);
            const roundPts = pointsToDivePoints(r.pointsEarned || 0);
            const x = padX + (rounds.length === 1 ? chartW / 2 : (i / (rounds.length - 1)) * chartW);
            const y = padTop + (Math.min(100, roundPts) / 100) * chartH;

            return (
              <g key={r.roundNumber}>
                <motion.line
                  x1={x}
                  y1={padTop}
                  x2={x}
                  y2={y}
                  stroke={layer.color}
                  strokeOpacity="0.7"
                  strokeWidth="2"
                  initial={{ y2: padTop }}
                  animate={{ y2: y }}
                  transition={{ duration: 0.65, delay: 0.12 * i, ease: 'easeOut' }}
                />
                <motion.circle
                  cx={x}
                  cy={y}
                  r="11"
                  fill={layer.color}
                  fillOpacity="0.2"
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.25 + 0.12 * i }}
                />
                <motion.foreignObject
                  x={x - 10}
                  y={y - 10}
                  width="20"
                  height="20"
                  initial={{ opacity: 0, scale: 0.4 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ delay: 0.28 + 0.12 * i, type: 'spring' }}
                >
                  <div className="flex items-center justify-center w-5 h-5">
                    <PixelRelic type={layer.icon} color={layer.color} size={18} />
                  </div>
                </motion.foreignObject>
                <text
                  x={x}
                  y={logH - 12}
                  textAnchor="middle"
                  className="fill-[#b5c4d6] font-mono text-[10px]"
                >
                  {r.roundNumber}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* THE BEARING layer brackets */}
      <div className="pixel-panel p-5 sm:p-7 space-y-3">
        <p className="font-mono text-[11px] tracking-[0.22em] uppercase text-starlight">
          The Descent &middot; Layer Progression
        </p>
        <div className="divide-y divide-white/[0.06]">
          {BEARING_BRACKETS.map((b) => {
            const active = divePoints >= b.min && divePoints <= b.max;
            return (
              <div
                key={b.range}
                className={`py-3 px-3 flex items-center gap-4 transition ${
                  active ? 'bg-sunGold/[0.1] rounded' : 'opacity-65'
                }`}
              >
                <PixelRelic type={b.icon} color={b.color} size={22} />
                <span className="font-mono text-xs w-24 shrink-0" style={{ color: b.color }}>
                  {b.range}
                </span>
                <p className={`text-xs sm:text-sm ${active ? 'text-white font-semibold' : 'text-starlight'}`}>
                  {b.text}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
