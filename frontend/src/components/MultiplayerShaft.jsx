'use client';

import { motion } from 'framer-motion';
import ExplorerBot from './ExplorerBot';
import { UNDERGROUND_LAYERS, getLayerForDepth } from '@/lib/undergroundTiers';

const RIVAL_COLORS = ['#4be1f2', '#a78bfa', '#4ade80', '#fb7141', '#f472b6'];

/**
 * Always-visible Live Vertical Descent Shaft for Multiplayer Arena.
 * Shows ALL players descending together in real time:
 *   - Current player (YOU): BIG ExplorerBot inside glowing golden elevator cage + bright label
 *   - Other players: smaller visible ExplorerBots moving downward alongside you with live depth & lock-in dot
 */
export default function MultiplayerShaft({
  players = [],
  currentUserId,
  maxDepthMeters = 500,
  submittedUserIds = [],
  liveOverrideDepth = null, // live rAF depth for current player during FALLING phase
  phase = 'INPUT',
}) {
  const safeMax = Math.max(100, Number(maxDepthMeters) || 500);
  const submittedSet = new Set(submittedUserIds || []);

  // Deterministic horizontal stagger so rivals at similar depths stay clearly visible
  const rivals = players.filter((p) => p.userId !== currentUserId);
  const me = players.find((p) => p.userId === currentUserId);

  const getTopPct = (meters) => {
    const clamped = Math.max(0, Math.min(safeMax, Number(meters) || 0));
    return 7 + (clamped / safeMax) * 82;
  };

  return (
    <aside
      aria-label="Live player descent shaft"
      className="hidden md:flex flex-col items-center pixel-panel py-4 px-2.5 w-[132px] lg:w-[152px] shrink-0 select-none self-stretch min-h-[430px] relative"
    >
      <div className="text-center mb-2">
        <p className="font-mono text-[9px] tracking-[0.2em] uppercase text-sunGold">
          Live Shaft
        </p>
        <p className="font-mono text-[9px] text-dusk">
          0m &rarr; -{safeMax}m
        </p>
      </div>

      {/* Main vertical shaft track */}
      <div className="relative flex-1 w-full bg-[#070b14]/85 border border-white/10 overflow-visible rounded-sm">
        {/* Layer horizontal strata guide lines */}
        {UNDERGROUND_LAYERS.filter((l) => l.depth <= safeMax).map((layer) => {
          const pct = getTopPct(layer.depth);
          return (
            <div
              key={layer.id}
              className="absolute inset-x-0 flex items-center"
              style={{ top: `${pct}%` }}
            >
              <div
                className="w-full border-t border-dashed opacity-40"
                style={{ borderColor: layer.color }}
              />
              <span
                className="absolute left-1 -top-3 font-mono text-[8px] uppercase opacity-75"
                style={{ color: layer.color }}
              >
                {layer.depth === 0 ? '0m' : `-${layer.depth}m`}
              </span>
            </div>
          );
        })}

        {/* Central steel elevator cables */}
        <div className="absolute inset-y-0 left-1/2 -translate-x-3 w-[1.5px] bg-slate-400/25" />
        <div className="absolute inset-y-0 left-1/2 translate-x-3 w-[1.5px] bg-slate-400/25" />

        {/* Other players (smaller ExplorerBots, always clearly visible & animated!) */}
        {rivals.map((p, idx) => {
          const depth = Number(p.depthMeters) || 0;
          const pct = getTopPct(depth);
          const color = RIVAL_COLORS[idx % RIVAL_COLORS.length];
          const locked = submittedSet.has(p.userId) && (phase === 'PREVIEW' || phase === 'INPUT');
          // Alternate left/right edges so they flank the center player cleanly
          const isLeft = idx % 2 === 0;
          const sideStyle = isLeft
            ? { left: idx >= 2 ? '6px' : '12px' }
            : { right: idx >= 2 ? '6px' : '12px' };

          return (
            <motion.div
              key={p.userId}
              animate={{ top: `${pct}%` }}
              transition={{ type: 'spring', stiffness: 70, damping: 16 }}
              className="absolute -translate-y-1/2 flex flex-col items-center z-10"
              style={sideStyle}
              title={`${p.displayName}: -${depth}m`}
            >
              <div className="relative">
                {/* Small rival ExplorerBot */}
                <div
                  className="p-0.5 rounded bg-[#0c1220]/90 border"
                  style={{
                    borderColor: color,
                    boxShadow: `0 0 10px ${color}55`,
                  }}
                >
                  <ExplorerBot size={26} accentColor={color} />
                </div>
                {locked && (
                  <span
                    className="absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 border border-[#070b14]"
                    title="Answer locked in"
                  />
                )}
              </div>
              <span
                className="mt-0.5 px-1 py-0 bg-[#080d17]/95 font-mono text-[8px] font-bold leading-tight whitespace-nowrap border"
                style={{ color, borderColor: `${color}55` }}
              >
                {(p.displayName || p.username || '?').slice(0, 5)} -{depth}m
              </span>
            </motion.div>
          );
        })}

        {/* Own character (YOU): BIG glowing ExplorerBot inside golden elevator cage! */}
        {me && (() => {
          const myDepth =
            typeof liveOverrideDepth === 'number' ? liveOverrideDepth : Number(me.depthMeters) || 0;
          const myPct = getTopPct(myDepth);
          const myLayer = getLayerForDepth(myDepth);
          const myLocked = submittedSet.has(me.userId) && (phase === 'PREVIEW' || phase === 'INPUT');

          return (
            <motion.div
              key={me.userId}
              animate={{ top: `${myPct}%` }}
              transition={
                phase === 'FALLING'
                  ? { duration: 0.08, ease: 'linear' }
                  : { type: 'spring', stiffness: 65, damping: 14 }
              }
              className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center z-20"
            >
              <div className="relative">
                <ExplorerBot
                  size={44}
                  inElevator
                  accentColor={myLayer.color}
                />
                {myLocked && (
                  <span
                    className="absolute -top-1.5 -right-1.5 px-1 bg-emerald-400 text-[#05140b] font-mono text-[7px] font-bold rounded"
                    title="Your answer is locked in"
                  >
                    ✓
                  </span>
                )}
              </div>
              <span
                className="mt-1 px-1.5 py-0.5 bg-[#10141f] font-silk text-[8px] tracking-[0.08em] text-sunGold border border-sunGold whitespace-nowrap shadow-[0_0_12px_rgba(247,201,72,0.4)]"
              >
                YOU &middot; {myDepth === 0 ? '0m' : `-${myDepth}m`}
              </span>
            </motion.div>
          );
        })()}
      </div>
    </aside>
  );
}

