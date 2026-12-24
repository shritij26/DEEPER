'use client';

import { motion, AnimatePresence } from 'framer-motion';
import SurfaceOutpostArt from './SurfaceOutpostArt';
import ToxicDepthsArt from './ToxicDepthsArt';
import ExplorerBot from './ExplorerBot';
import PixelRelic from './PixelRelic';
import { UNDERGROUND_LAYERS, getLayerForDepth } from '@/lib/undergroundTiers';

const LAYER_PARTICLES = [
  { left: '8%', size: 4, dur: '11s', delay: '0s' },
  { left: '18%', size: 3, dur: '14s', delay: '2.2s' },
  { left: '29%', size: 5, dur: '10s', delay: '4.4s' },
  { left: '41%', size: 3, dur: '13s', delay: '1.1s' },
  { left: '53%', size: 4, dur: '12s', delay: '3.5s' },
  { left: '64%', size: 5, dur: '15s', delay: '0.6s' },
  { left: '74%', size: 3, dur: '9.5s', delay: '5.1s' },
  { left: '84%', size: 4, dur: '13.5s', delay: '2.9s' },
  { left: '92%', size: 3, dur: '11.5s', delay: '1.7s' },
];

/**
 * Full-bleed Underground Expedition camera backdrop.
 *
 * Key behavior matching Krillion's screen recording:
 *   - Once the player descends underground, the camera STAYS at that exact depth layer
 *     for the next prompt (NEVER resets back to Surface!).
 *   - Only transitions to a deeper layer background when `depthMeters` crosses into a
 *     significantly deeper layer (`Surface -> Shallows -> Crystal -> Forgotten -> Toxic -> Magma -> Void -> Core`).
 *   - Layers slide UPWARD (`y: 100% -> 0%`) as you sink downward so the motion feels like
 *     falling continuously down one seamless mine shaft!
 */
export default function UndergroundScene({
  depthMeters = 0,
  showRuler = true,
  botMode = 'surface', // 'surface' | 'elevator' | 'hidden'
  descending = false,
  isLanding = false,
  dimOverlay = 0.22,
  showSurfaceSign = false,
}) {
  const safeMeters = Math.max(0, Math.min(700, Number(depthMeters) || 0));
  const activeLayer = isLanding ? UNDERGROUND_LAYERS[0] : getLayerForDepth(safeMeters);
  const progress = safeMeters / 700;

  return (
    <div
      className="fixed inset-0 -z-10 overflow-hidden pointer-events-none select-none bg-[#0a0d16]"
      aria-hidden="true"
    >
      {/* ==================== CONTINUOUS VERTICAL STRATA STACK ==================== */}
      {UNDERGROUND_LAYERS.map((layer) => {
        const isActive = layer.id === activeLayer.id;
        const isAbove = layer.index < activeLayer.index;
        const isBelow = layer.index > activeLayer.index;

        return (
          <motion.div
            key={layer.id}
            initial={false}
            animate={{
              opacity: isActive ? 1 : 0,
              y: isActive ? '0%' : isAbove ? '-36%' : isBelow ? '36%' : '0%',
              scale: isActive ? (descending ? 1.09 : 1.02) : 1.08,
            }}
            transition={{
              y: { duration: 1.05, ease: [0.22, 1, 0.36, 1] },
              opacity: { duration: 0.78, ease: 'easeInOut' },
              scale: { duration: 0.9, ease: 'easeOut' },
            }}
            className="absolute inset-0 will-change-transform"
          >
            {layer.id === 'OUTPOST' ? (
              <SurfaceOutpostArt
                showBot={botMode === 'surface'}
                showSign={showSurfaceSign}
                compact={!isLanding}
              />
            ) : layer.id === 'TOXIC' ? (
              <ToxicDepthsArt />
            ) : (
              <div
                className="w-full h-full relative"
                style={{
                  background: `linear-gradient(180deg, ${layer.topGrad} 0%, ${layer.midGrad} 55%, ${layer.botGrad} 100%)`,
                }}
              >
                <img
                  src={layer.image}
                  alt=""
                  loading="eager"
                  decoding="async"
                  className={`w-full h-full object-cover object-center pixel-art-img ${
                    isActive && !descending ? 'anim-kenburns' : ''
                  }`}
                />
              </div>
            )}
          </motion.div>
        );
      })}

      {/* Readability vignette for underground layers only (keeps Surface Outpost bright!) */}
      {activeLayer.index >= 1 && (
        <div
          className="absolute inset-0 transition-all duration-700"
          style={{
            background: `radial-gradient(circle at 50% 44%, rgba(6,9,18,${Math.max(
              0.16,
              dimOverlay
            )}) 0%, rgba(5,8,15,0.48) 76%, rgba(3,5,10,0.72) 100%)`,
          }}
        />
      )}

      {/* ==================== UNDERGROUND LAYER-SPECIFIC FX & PARTICLES ==================== */}
      {activeLayer.index >= 1 && (
        <div className="absolute inset-0 overflow-hidden">
          <div
            className="anim-aura absolute inset-0"
            style={{
              background:
                activeLayer.id === 'MAGMA'
                  ? 'linear-gradient(0deg, rgba(251,113,65,0.34) 0%, transparent 48%)'
                  : activeLayer.id === 'CORE'
                    ? 'radial-gradient(circle at 50% 48%, rgba(253,224,71,0.28) 0%, transparent 60%)'
                    : `radial-gradient(circle at 50% 50%, ${activeLayer.glowColor} 0%, transparent 68%)`,
            }}
          />

          {activeLayer.id === 'SHALLOWS' && (
            <>
              <div
                className="anim-lantern absolute left-[24%] top-[24%] w-40 h-40 rounded-full blur-2xl"
                style={{ background: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 70%)' }}
              />
              <div
                className="anim-lantern absolute right-[24%] top-[24%] w-40 h-40 rounded-full blur-2xl"
                style={{
                  background: 'radial-gradient(circle, rgba(253,224,71,0.38) 0%, transparent 70%)',
                  animationDelay: '-1s',
                }}
              />
            </>
          )}

          {activeLayer.id === 'VOID' && (
            <div className="absolute inset-0 flex items-center justify-center opacity-50">
              <div className="anim-spin-slow w-72 h-72 sm:w-96 sm:h-96 rounded-full border-2 border-dashed border-purple-300/65 shadow-[0_0_80px_rgba(192,132,252,0.4)]" />
            </div>
          )}

          {activeLayer.id === 'CORE' && (
            <div className="absolute inset-0 flex items-center justify-center opacity-45">
              <div className="anim-spin-slow w-72 h-72 sm:w-96 sm:h-96 rounded-full border-4 border-dotted border-amber-300/70 shadow-[0_0_90px_rgba(253,224,71,0.45)]" />
            </div>
          )}

          {LAYER_PARTICLES.map((p, i) => {
            const cls =
              activeLayer.particleKind === 'ember'
                ? 'anim-ember'
                : activeLayer.particleKind === 'spore'
                  ? 'anim-spore'
                  : activeLayer.particleKind === 'sparkle'
                    ? 'anim-sparkle'
                    : 'anim-dust';
            const style =
              activeLayer.particleKind === 'sparkle'
                ? {
                    left: p.left,
                    top: `${14 + ((i * 19) % 68)}%`,
                    width: `${p.size + 1}px`,
                    height: `${p.size + 1}px`,
                    animationDuration: `${2.1 + (i % 4) * 0.7}s`,
                    animationDelay: p.delay,
                  }
                : {
                    left: p.left,
                    bottom: '-10px',
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    animationDuration: descending ? '1.3s' : p.dur,
                    animationDelay: p.delay,
                  };
            return (
              <span
                key={`${activeLayer.id}-${i}`}
                className={`${cls} absolute ${
                  activeLayer.particleKind === 'spore' || activeLayer.particleKind === 'orb'
                    ? 'rounded-full'
                    : ''
                }`}
                style={{
                  ...style,
                  background: activeLayer.particle,
                  boxShadow: `0 0 12px ${activeLayer.particle}`,
                }}
              />
            );
          })}
        </div>
      )}

      {/* ==================== DESCENT VERTICAL SPEED STREAKS ==================== */}
      <AnimatePresence>
        {descending && (
          <motion.div
            key="speedlines"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 overflow-hidden"
          >
            {['7%', '18%', '31%', '44%', '57%', '70%', '82%', '93%'].map((left, i) => (
              <span
                key={left}
                className="anim-shaft-streak absolute top-0 w-[2.5px] h-32"
                style={{
                  left,
                  background: `linear-gradient(180deg, transparent, ${activeLayer.color}, transparent)`,
                  animationDelay: `${i * 0.06}s`,
                }}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ==================== RIGHT-SIDE ELEVATOR SHAFT + RIDING EXPLORER BOT ==================== */}
      {botMode === 'elevator' && (
        <div className="hidden lg:flex flex-col items-center absolute right-[10.5%] top-0 bottom-0 z-10 w-20">
          <div className="absolute inset-y-0 left-7 w-[2px] bg-slate-300/45" />
          <div className="absolute inset-y-0 right-7 w-[2px] bg-slate-300/45" />
          <motion.div
            className="relative"
            animate={{ top: `${Math.min(68, 12 + progress * 54)}%` }}
            transition={{ type: 'spring', stiffness: 65, damping: 15 }}
          >
            <ExplorerBot size={42} inElevator accentColor={activeLayer.color} />
          </motion.div>
        </div>
      )}

      {/* ==================== RIGHT-EDGE LAYER DEPTH RULER ==================== */}
      {showRuler && (
        <div className="hidden sm:flex flex-col justify-between items-end absolute right-0 top-16 bottom-16 w-24 pr-2.5 border-r-2 border-amber-300/25 z-10">
          {UNDERGROUND_LAYERS.map((l) => {
            const reached = safeMeters >= l.depth;
            const current = activeLayer.id === l.id;
            return (
              <div
                key={l.id}
                className="flex items-center gap-1.5 font-mono text-[10px] transition-all"
                style={{
                  color: current ? l.color : reached ? '#f1f5f9' : 'rgba(203,213,225,0.58)',
                  textShadow: '0 1px 4px rgba(0,0,0,0.85)',
                }}
              >
                {current && <PixelRelic type={l.icon} color={l.color} size={13} />}
                <span className={current ? 'font-bold' : ''}>
                  {l.depth === 0 ? '0m' : `-${l.depth}m`}
                </span>
                <span
                  className="w-2.5 h-[2px]"
                  style={{
                    backgroundColor: current ? l.color : 'currentColor',
                    boxShadow: current ? `0 0 8px ${l.color}` : 'none',
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
