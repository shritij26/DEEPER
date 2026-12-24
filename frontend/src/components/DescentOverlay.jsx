'use client';

import { motion } from 'framer-motion';
import ExplorerBot from './ExplorerBot';
import PixelRelic from './PixelRelic';
import { DROP_CHECKPOINTS, getLayerForDepth } from '@/lib/undergroundTiers';

/**
 * Krillion-exact Per-Question Freefall Descent Overlay!
 *
 * Shows:
 *   - The player's submitted answer badge tilted gently in the center, plunging downward
 *   - Glowing pixel ExplorerBot riding right alongside the answer with rising sparks/dust
 *   - Horizontal dashed checkpoint lines scrolling UP past your answer until you stop at
 *     the exact earned depth!
 *   - Left-edge zone banner ("— LAYER 03 · THE FORGOTTEN CITY —") scrolling past
 *     whenever cumulative depth crosses into a significantly deeper layer!
 */
export default function DescentOverlay({
  answerText = '',
  isSkipped = false,
  isValid = false,
  earnedMeters = 0,
  fromMeters = 0,
  toMeters = 0,
  progress = 0, // 0..1 driven smoothly by requestAnimationFrame
  accentColor = '#f7c948',
}) {
  const currentRoundDrop = earnedMeters * progress;
  const currentTotalDepth = fromMeters + (toMeters - fromMeters) * progress;
  const fromLayer = getLayerForDepth(fromMeters);
  const currentLayer = getLayerForDepth(currentTotalDepth);
  const crossedNewLayer = currentLayer.index > fromLayer.index;

  // Map a checkpoint meter mark to viewport Y (%) relative to currentRoundDrop
  // As currentRoundDrop increases, checkpoints scroll smoothly UP past the 50% center line!
  const pxPerMeter = 4.6; // spacing scale between checkpoint lines

  return (
    <div className="fixed inset-0 z-20 pointer-events-none select-none overflow-hidden flex items-center justify-center">
      {/* Subtle vertical motion parallax vignette */}
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(10,14,24,0.1) 0%, rgba(4,7,14,0.48) 100%)',
        }}
      />

      {/* Left-edge Layer Crossed Banner (just like "— THE MIDNIGHT ZONE —" in Krillion video!) */}
      {crossedNewLayer && (
        <motion.div
          key={currentLayer.id}
          initial={{ y: 120, opacity: 0 }}
          animate={{ y: -20, opacity: [0, 1, 1, 0.85] }}
          transition={{ duration: 1.6, ease: 'easeOut' }}
          className="absolute left-5 sm:left-10 top-[50%] -translate-y-1/2 flex items-center gap-2.5"
        >
          <span
            className="w-6 sm:w-10 h-[2px]"
            style={{ backgroundColor: currentLayer.color, boxShadow: `0 0 10px ${currentLayer.color}` }}
          />
          <PixelRelic type={currentLayer.icon} color={currentLayer.color} size={18} />
          <div className="font-mono text-left">
            <p className="text-[9px] tracking-[0.22em] uppercase text-white/75 leading-none">
              {currentLayer.code}
            </p>
            <p
              className="text-xs sm:text-sm font-bold tracking-[0.14em] uppercase mt-0.5"
              style={{ color: currentLayer.color, textShadow: `0 0 14px ${currentLayer.color}aa` }}
            >
              {currentLayer.name}
            </p>
          </div>
        </motion.div>
      )}

      {/* Horizontal Dashed Checkpoint Lines Scrolling UP past the falling answer */}
      {isValid &&
        !isSkipped &&
        DROP_CHECKPOINTS.map((cp) => {
          const deltaMeters = cp.meters - currentRoundDrop;
          const offsetPx = deltaMeters * pxPerMeter;
          if (offsetPx < -420 || offsetPx > 420) return null;
          const passed = currentRoundDrop >= cp.meters;

          return (
            <div
              key={cp.label}
              className="absolute left-[10%] right-[12%] flex items-center gap-3 transition-opacity duration-150"
              style={{
                top: `calc(50% + ${offsetPx}px)`,
                transform: 'translateY(-50%)',
                opacity: passed ? 0.88 : 0.45,
              }}
            >
              <div
                className="flex-1 border-t-[2px] border-dashed"
                style={{ borderColor: passed ? cp.color : 'rgba(203,213,225,0.35)' }}
              />
              <span
                className="font-mono text-[10px] sm:text-[11px] tracking-[0.16em] uppercase whitespace-nowrap px-2 py-0.5 bg-[#0a0e18]/80"
                style={{ color: passed ? cp.color : '#94a3b8' }}
              >
                {cp.label} &middot; {cp.meters}m
              </span>
            </div>
          );
        })}

      {/* Center Falling Answer Badge + Riding ExplorerBot + Trailing Sparks */}
      <div className="relative z-10 flex flex-col items-center">
        {/* Rising dust/spark trail ABOVE the falling answer */}
        <div className="relative h-20 w-36 flex justify-center overflow-hidden -mb-2">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <motion.span
              key={i}
              animate={{
                y: [16, -68],
                opacity: [0.95, 0],
                x: [(i % 2 === 0 ? -1 : 1) * (4 + i * 3), (i % 2 === 0 ? -1 : 1) * (10 + i * 5)],
              }}
              transition={{
                duration: 0.75 + (i % 3) * 0.18,
                repeat: Infinity,
                delay: i * 0.11,
                ease: 'easeOut',
              }}
              className="absolute bottom-0 w-2 h-2 rounded-full"
              style={{
                background: i % 2 === 0 ? accentColor : '#ffffff',
                boxShadow: `0 0 10px ${accentColor}`,
              }}
            />
          ))}
        </div>

        {/* Tilted answer badge plunging downward! */}
        <motion.div
          animate={{
            rotate: [-5, 2, -4, 0],
            scale: [1, 1.03, 1],
            y: [0, 5, -2, 0],
          }}
          transition={{ duration: 0.65, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex items-center gap-3 px-6 py-3.5 bg-[#0d121f]/95 border-2 shadow-[0_14px_40px_rgba(0,0,0,0.65)]"
          style={{
            borderColor: accentColor,
            boxShadow: `0 0 28px ${accentColor}55, 0 14px 40px rgba(0,0,0,0.65)`,
          }}
        >
          <span className="font-mono text-base sm:text-xl font-bold uppercase tracking-[0.12em] text-white">
            {isSkipped ? '— SKIPPED —' : `"${answerText}"`}
          </span>

          {/* Cute ExplorerBot riding just to the right of the answer */}
          <div className="shrink-0">
            <ExplorerBot size={36} accentColor={accentColor} />
          </div>
        </motion.div>

        {/* Live delta meter badge right below the falling answer */}
        <div
          className="mt-4 px-3.5 py-1 bg-[#0b101b]/88 border font-mono text-xs tracking-[0.18em] uppercase tabular-nums"
          style={{ borderColor: `${accentColor}66`, color: accentColor }}
        >
          ▼ -{Math.round(currentRoundDrop)}m {earnedMeters > 0 ? 'descending...' : '— no depth'}
        </div>
      </div>
    </div>
  );
}

