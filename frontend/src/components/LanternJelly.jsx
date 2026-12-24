'use client';

import { motion } from 'framer-motion';

/**
 * Original glowing pixel Lantern Jellyfish buddy — replaces Krillion's red shrimp mascot.
 */
export default function LanternJelly({ size = 44, color = '#ff5d82', className = '' }) {
  return (
    <motion.div
      animate={{ y: [0, -12, 0], rotate: [-5, 5, -5] }}
      transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      className={`inline-flex items-center justify-center pointer-events-none select-none ${className}`}
      style={{ filter: `drop-shadow(0 0 12px ${color}aa)` }}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        style={{ imageRendering: 'pixelated' }}
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Bell dome */}
        <rect x="7" y="4" width="10" height="2" fill={color} />
        <rect x="5" y="6" width="14" height="5" fill={color} />
        <rect x="6" y="7" width="3" height="2" fill="#fff" fillOpacity="0.65" />
        <rect x="13" y="8" width="2" height="2" fill="#fff" fillOpacity="0.35" />
        {/* Lower glowing rim */}
        <rect x="4" y="10" width="16" height="2" fill="#4be1f2" />
        {/* Eyes */}
        <rect x="8" y="8" width="2" height="2" fill="#091526" />
        <rect x="14" y="8" width="2" height="2" fill="#091526" />
        {/* Waving pixel tentacles */}
        <motion.g
          animate={{ y: [0, 1.5, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <rect x="6" y="12" width="2" height="5" fill={color} fillOpacity="0.85" />
          <rect x="5" y="17" width="2" height="3" fill="#4be1f2" fillOpacity="0.8" />
          <rect x="11" y="12" width="2" height="6" fill={color} fillOpacity="0.85" />
          <rect x="12" y="18" width="2" height="3" fill="#f7d560" fillOpacity="0.85" />
          <rect x="16" y="12" width="2" height="5" fill={color} fillOpacity="0.85" />
          <rect x="17" y="17" width="2" height="3" fill="#4be1f2" fillOpacity="0.8" />
        </motion.g>
      </svg>
    </motion.div>
  );
}

