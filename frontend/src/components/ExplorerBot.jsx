'use client';

import { motion } from 'framer-motion';

/**
 * Cute pixel Explorer Bot (inspired by the reference bot at the Outpost & inside the elevator cage).
 * Supports:
 *   - mode="walk": gently bobbing on the grassy Outpost ridge
 *   - mode="elevator": riding inside a glowing pixel mine elevator cage!
 */
export default function ExplorerBot({
  size = 56,
  inElevator = false,
  accentColor = '#4be1f2',
  className = '',
}) {
  return (
    <div className={`relative inline-flex flex-col items-center select-none ${className}`}>
      {inElevator && (
        <div
          className="relative p-2 border-2 border-[#f7c948] bg-[#141722]/85"
          style={{
            boxShadow: `0 0 22px ${accentColor}55, inset 0 0 12px rgba(247,201,72,0.2)`,
          }}
        >
          {/* Cage bars */}
          <div className="pointer-events-none absolute inset-0 border-x-2 border-[#8c7338]/70 mx-2" />
          {/* Top lantern */}
          <div className="absolute -top-2 left-1/2 -translate-x-1/2 w-3 h-2 bg-[#fde047] shadow-[0_0_10px_#fde047]" />
          <BotSvg size={size} accentColor={accentColor} />
        </div>
      )}

      {!inElevator && (
        <motion.div
          animate={{ y: [0, -3, 0] }}
          transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
        >
          <BotSvg size={size} accentColor={accentColor} />
        </motion.div>
      )}
    </div>
  );
}

function BotSvg({ size = 56, accentColor = '#4be1f2' }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      style={{ imageRendering: 'pixelated' }}
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      {/* Helmet antenna light */}
      <rect x="11" y="1" width="2" height="2" fill="#f7c948" />
      <motion.rect
        x="10"
        y="0"
        width="4"
        height="2"
        fill="#fde047"
        animate={{ opacity: [0.55, 1, 0.55] }}
        transition={{ duration: 1.5, repeat: Infinity }}
      />
      {/* Head casing */}
      <rect x="6" y="3" width="12" height="9" fill="#d9e4ec" />
      <rect x="5" y="4" width="14" height="7" fill="#b8cad6" />
      <rect x="6" y="3" width="12" height="2" fill="#f7c948" />
      {/* Visor screen */}
      <rect x="7" y="6" width="10" height="4" fill="#0d1724" />
      {/* Glowing blinking eyes */}
      <motion.g
        animate={{ scaleY: [1, 1, 0.15, 1, 1] }}
        transition={{ duration: 3.4, repeat: Infinity, times: [0, 0.86, 0.9, 0.94, 1] }}
        style={{ transformOrigin: '12px 8px' }}
      >
        <rect x="8" y="7" width="3" height="2" fill={accentColor} />
        <rect x="13" y="7" width="3" height="2" fill={accentColor} />
      </motion.g>
      {/* Side ear sensors */}
      <rect x="4" y="6" width="1" height="4" fill="#f7c948" />
      <rect x="19" y="6" width="1" height="4" fill="#f7c948" />
      {/* Backpack */}
      <rect x="4" y="13" width="3" height="5" fill="#d97706" />
      {/* Body suit */}
      <rect x="7" y="12" width="10" height="7" fill="#dce7ef" />
      <rect x="7" y="16" width="10" height="2" fill="#334155" />
      {/* Chest core gauge */}
      <rect x="10" y="13" width="4" height="2" fill={accentColor} />
      {/* Arms */}
      <rect x="5" y="13" width="2" height="4" fill="#9fb4c4" />
      <rect x="17" y="13" width="2" height="4" fill="#9fb4c4" />
      {/* Boots */}
      <rect x="7" y="19" width="4" height="3" fill="#1e293b" />
      <rect x="13" y="19" width="4" height="3" fill="#1e293b" />
      <rect x="7" y="21" width="4" height="1" fill="#f59e0b" />
      <rect x="13" y="21" width="4" height="1" fill="#f59e0b" />
    </svg>
  );
}

