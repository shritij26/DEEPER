'use client';

import { motion } from 'framer-motion';

/**
 * Compatibility wrapper so any page still importing CosmicBackground renders the OceanScene.
 */
export default function CosmicBackground({ depth = 0, warping = false }) {
  const d = Math.max(0, Math.min(1, Number(depth) || 0));
  return (
    <div
      className="fixed inset-0 -z-10 pointer-events-none transition-colors duration-1000"
      style={{
        background:
          d < 0.35
            ? 'linear-gradient(180deg, #cbe6ef 0%, #cbe6ef 26%, #1c5375 26%, #0d304c 68%, #051424 100%)'
            : d < 0.7
              ? 'linear-gradient(180deg, #16486a 0%, #0b263f 50%, #04101f 100%)'
              : 'linear-gradient(180deg, #091d32 0%, #040d1a 55%, #010409 100%)',
      }}
      aria-hidden="true"
    >
      {warping && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 0.45 }}
          className="absolute inset-0 bg-cyan-300/10"
        />
      )}
    </div>
  );
}
